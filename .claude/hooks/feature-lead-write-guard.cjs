// Garde-fou du feature-lead : il n'écrit que dans docs/reports/ (Lab Sprint 6).
// Hook PreToolUse : lit l'appel d'outil sur stdin, sort en 2 (refus) si le chemin est ailleurs.
// Fail-closed : toute erreur imprévue refuse l'écriture (seul le code 2 bloque, un plantage en 1 la laisserait passer).
const refuse = (message) => {
  process.stderr.write(`feature-lead : ${message}\n`)
  process.exit(2)
}
process.on('uncaughtException', () => refuse('erreur du garde-fou, écriture refusée.'))
process.stdin.on('error', () => refuse('entrée illisible, écriture refusée.'))

let raw = ''
process.stdin.on('data', (c) => (raw += c))
process.stdin.on('end', () => {
  let input
  try {
    input = JSON.parse(raw)
  } catch {
    refuse('appel illisible, écriture refusée.')
  }
  if (input === null || typeof input !== 'object') refuse('appel illisible, écriture refusée.')
  // Un appel venu d'un sous-agent (designer, dev-typescript…) porte agent_id : il obéit à ses propres règles.
  if (input.agent_id && input.agent_type !== 'feature-lead') process.exit(0)
  const toolInput = input.tool_input && typeof input.tool_input === 'object' ? input.tool_input : {}
  const target = String(toolInput.file_path || toolInput.notebook_path || '')
  const root = String(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd())
  const norm = (p) => p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
  const file = norm(target)
  const inReports = file.startsWith(norm(root) + '/docs/reports/') || file.startsWith('docs/reports/')
  if (!target || file.includes('..') || !inReports || !file.endsWith('.md')) {
    refuse(
      `écriture refusée sur « ${target} ». Le lead n'écrit que des rapports .md dans docs/reports/ ; le code se délègue à dev-typescript.`,
    )
  }
  process.exit(0)
})
