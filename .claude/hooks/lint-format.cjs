// Lint puis formatage du fichier que l'agent vient de modifier (Lab 8.1, ADR-0009).
// Hook PostToolUse : lit l'appel d'outil sur stdin, lance `oxlint --fix` puis `oxfmt` sur ce seul fichier.
// Sortie : 0 = rien à signaler ; 2 = erreur de lint restante, stderr renvoyé à Claude pour qu'il corrige ;
// 1 = outillage introuvable, message montré à l'utilisateur sans bloquer.
// Écrit pour tourner sous n'importe quel Node (le PATH d'un poste peut être en Node 14) : oxlint et oxfmt,
// eux, exigent Node 20 ou plus, que ce script va chercher (Node courant, sinon fnm).
const { spawnSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const LINTABLE = ['.ts', '.tsx', '.js', '.mjs', '.cjs']
const FORMATTABLE = [...LINTABLE, '.json']
const TIMEOUT_MS = 25000 // sous le timeout de 30 s de settings.json

const fail = (code, message) => {
  process.stderr.write(`lint-format : ${message}\n`)
  process.exit(code)
}

// Un Node capable de lancer oxlint/oxfmt : préfixe de commande, ou null.
const findNode = () => {
  if (Number(process.versions.node.split('.')[0]) >= 20) return [process.execPath]
  const candidates = ['fnm']
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    // Installation WinGet de fnm, absente du PATH des shells de Claude (CLAUDE.local.md).
    const packages = path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Packages')
    try {
      for (const dir of fs.readdirSync(packages)) {
        if (dir.startsWith('Schniz.fnm_')) candidates.push(path.join(packages, dir, 'fnm.exe'))
      }
    } catch {
      // pas de dossier WinGet : seul le fnm du PATH reste candidat
    }
  }
  for (const fnm of candidates) {
    const probe = spawnSync(fnm, ['exec', '--using=22', 'node', '--version'], { encoding: 'utf8' })
    if (probe.status === 0) return [fnm, 'exec', '--using=22', 'node']
  }
  return null
}

let raw = ''
process.stdin.on('data', (c) => (raw += c))
process.stdin.on('end', () => {
  let input
  try {
    input = JSON.parse(raw)
  } catch {
    fail(1, 'appel illisible, fichier non vérifié.')
  }
  const toolInput = input && typeof input.tool_input === 'object' && input.tool_input ? input.tool_input : {}
  const file = String(toolInput.file_path || toolInput.notebook_path || '')
  const ext = path.extname(file).toLowerCase()
  if (!file || !FORMATTABLE.includes(ext)) process.exit(0)

  const root = path.resolve(String(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd()))
  const relative = path.relative(root, path.resolve(root, file)).split(path.sep).join('/')
  // Hors du dépôt ou dans node_modules : pas notre code.
  if (relative.startsWith('..') || path.isAbsolute(relative) || relative.split('/').includes('node_modules')) {
    process.exit(0)
  }
  if (!fs.existsSync(path.join(root, relative))) process.exit(0)

  const node = findNode()
  if (!node) fail(1, 'Node 20+ introuvable (ni dans le PATH, ni via fnm) : lint et formatage non lancés.')
  const run = (tool, args) => {
    const [cmd, ...prefix] = node
    const bin = path.join(root, 'node_modules', tool, 'bin', tool)
    return spawnSync(cmd, [...prefix, bin, ...args], { cwd: root, encoding: 'utf8', timeout: TIMEOUT_MS })
  }
  const before = fs.readFileSync(path.join(root, relative), 'utf8')

  // 1. Lint avec corrections sûres seulement (ni --fix-suggestions ni --fix-dangerously).
  let lintReport = ''
  if (LINTABLE.includes(ext)) {
    const lint = run('oxlint', ['--fix', relative])
    if (lint.status !== 0) lintReport = `${lint.stdout || ''}${lint.stderr || ''}`.trim() || 'oxlint a échoué.'
  }

  // 2. Formatage en dernier, pour qu'aucun correctif de lint ne laisse le fichier mal formaté.
  // Les fichiers exclus par .oxfmtrc.json (seed.ts, fixtures…) sont ignorés sans erreur.
  const format = run('oxfmt', ['--no-error-on-unmatched-pattern', relative])
  if (format.status !== 0) {
    process.stderr.write(`lint-format : oxfmt a échoué sur ${relative}\n${format.stderr || format.stdout || ''}\n`)
  }

  const changed = fs.readFileSync(path.join(root, relative), 'utf8') !== before
  const note = changed
    ? `${relative} a été corrigé par le hook (oxlint --fix, oxfmt) : relis-le avant un nouvel Edit.`
    : ''

  if (lintReport) fail(2, `erreurs de lint restantes dans ${relative}, à corriger :\n${lintReport}\n${note}`)
  if (changed) {
    process.stdout.write(
      JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: note } }),
    )
  }
  process.exit(0)
})
