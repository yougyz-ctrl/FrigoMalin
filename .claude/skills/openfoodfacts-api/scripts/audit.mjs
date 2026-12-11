#!/usr/bin/env node
// Audit obligatoire du client Open Food Facts et de ses tests (skill openfoodfacts-api, §6).
// Usage, depuis la racine du dépôt : node .claude/skills/openfoodfacts-api/scripts/audit.mjs
// Sortie 0 si les 9 règles passent, 1 sinon (avec la liste des écarts).
// Contrôle statique : il prouve la présence des garde-fous, les tests Vitest prouvent leur effet.
import { existsSync, readdirSync, readFileSync, statSync } from 'fs'
import { join, relative } from 'path'

const SKILL_FIXTURES = join('.claude', 'skills', 'openfoodfacts-api', 'fixtures')
const FIXTURES = ['produit-trouve.json', 'produit-sans-nom-fr.json', 'produit-inconnu.json', 'code-invalide.json']
const errors = []
const fail = (rule, message) => errors.push(`[${rule}] ${message}`)

const walk = (dir) =>
  !existsSync(dir)
    ? []
    : readdirSync(dir).flatMap((name) => {
        const path = join(dir, name)
        return statSync(path).isDirectory() ? walk(path) : [path]
      })
const read = (path) => readFileSync(path, 'utf8')
const isTest = (path) => /\.test\.tsx?$/.test(path)
const code = (path) => /\.(ts|tsx|js|mjs|html)$/.test(path)

const srcFiles = walk('src').filter(code)
const dataFiles = walk(join('src', 'data')).filter(code)

// Client : le seul fichier non test de src/data qui appelle fetch( (contrôle de CLAUDE.md).
const clients = dataFiles.filter((p) => !isTest(p) && read(p).includes('fetch('))
if (clients.length !== 1) {
  fail(
    'client',
    `un seul fichier de src/data doit appeler fetch(, trouvé ${clients.length} : ${clients.join(', ') || 'aucun'}`,
  )
}
const strayFetch = srcFiles.filter(
  (p) => !isTest(p) && !p.startsWith(join('src', 'data')) && read(p).includes('fetch('),
)
for (const p of strayFetch) fail('client', `${p} appelle fetch( hors de src/data`)
const clientPath = clients[0]
const client = clientPath ? read(clientPath) : ''

// Tests du client : fichiers de test de src/data qui lisent les fixtures.
const testFiles = dataFiles.filter((p) => isTest(p) && /fixtures\//.test(read(p)))
const tests = testFiles.map(read).join('\n')
if (testFiles.length === 0) fail('tests', 'aucun test de src/data ne lit src/data/fixtures/')

// 1. HTTPS : aucune URL http:// dans src, et chaque URL Open Food Facts du client est en https.
for (const p of srcFiles.filter((f) => !isTest(f))) {
  read(p)
    .split('\n')
    .forEach((line, i) => {
      if (/http:\/\/(?!localhost|127\.0\.0\.1)/.test(line)) fail('https', `${p}:${i + 1} : URL en http://`)
    })
}
if (clientPath && !/https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\//.test(client)) {
  fail('https', `${clientPath} : l'URL https://world.openfoodfacts.org/api/v2/product/ est absente`)
}
if (clientPath && !/https:\/\/images\.openfoodfacts\.org\/images\/products\//.test(client)) {
  fail(
    'https',
    `${clientPath} : le préfixe d'image https://images.openfoodfacts.org/images/products/ n'est pas vérifié`,
  )
}

// 2. Délai maximal : abandon après 5 s (ADR-0006 §1), et un test le couvre.
if (clientPath && !/AbortController|AbortSignal\.timeout/.test(client))
  fail('délai', `${clientPath} : ni AbortController ni AbortSignal.timeout`)
if (clientPath && !/\b5_?000\b/.test(client)) fail('délai', `${clientPath} : délai de 5000 ms introuvable`)
if (!/AbortError|TimeoutError|abort|délai|timeout/i.test(tests)) fail('délai', 'aucun test du délai dépassé')

// 3. res.ok : le statut HTTP est contrôlé avant d'utiliser le corps.
if (clientPath && !/\.ok\b/.test(client)) fail('res.ok', `${clientPath} : res.ok n'est jamais contrôlé`)
if (clientPath && !/\b404\b/.test(client))
  fail('res.ok', `${clientPath} : le 404 (produit inconnu, corps JSON valide) n'est pas distingué des autres erreurs`)
if (!/status:\s*5\d\d/.test(tests)) fail('res.ok', "aucun test d'une réponse HTTP 5xx")

// 4. Produit inconnu : status 0 en 404 et en 200, jamais de lecture de product sans status === 1.
if (clientPath && !/status\s*===\s*1|status\s*!==\s*1/.test(client))
  fail('inconnu', `${clientPath} : la condition status === 1 est absente`)
for (const f of ['produit-inconnu.json', 'code-invalide.json', 'produit-sans-nom-fr.json']) {
  if (!tests.includes(f)) fail('inconnu', `aucun test n'utilise la fixture ${f}`)
}

// 5. Hors ligne : rejet réseau testé côté client, réseau coupé testé de bout en bout.
if (!/TypeError|Failed to fetch|NetworkError|hors ligne/i.test(tests))
  fail('hors ligne', 'aucun test du rejet réseau (fetch qui rejette une TypeError)')
const e2e = walk('e2e')
  .filter((p) => /\.e2e\.ts$/.test(p))
  .map(read)
  .join('\n')
if (!/setOffline\(true\)|route\.abort\(/.test(e2e))
  fail('hors ligne', 'aucun test Playwright avec setOffline(true) ou route.abort()')

// 6. Aucun innerHTML : le nom du produit vient d'un tiers, il n'est jamais interprété comme du HTML.
const HTML_SINKS =
  /\b(innerHTML|outerHTML|insertAdjacentHTML|dangerouslySetInnerHTML|document\.write|createContextualFragment)\b/
for (const p of srcFiles) {
  read(p)
    .split('\n')
    .forEach((line, i) => {
      if (HTML_SINKS.test(line)) fail('innerHTML', `${p}:${i + 1} : ${line.match(HTML_SINKS)[0]}`)
    })
}

// 7. Jamais le réseau dans Vitest : un setup remplace fetch par une fonction qui lève, et le client reçoit un faux fetch.
const viteConfig = existsSync('vite.config.ts') ? read('vite.config.ts') : ''
const setup = viteConfig.match(/setupFiles:\s*\[?\s*['"]([^'"]+)['"]/)
if (!setup) fail('réseau', 'vite.config.ts : test.setupFiles absent (setup qui bloque fetch)')
else {
  const setupPath = setup[1].replace(/^\.\//, '')
  const setupSrc = existsSync(setupPath) ? read(setupPath) : ''
  if (!/fetch/.test(setupSrc) || !/throw|reject/.test(setupSrc))
    fail('réseau', `${setupPath} : ne remplace pas fetch par une fonction qui lève`)
}
if (testFiles.length > 0 && !/new Response\(/.test(tests))
  fail('réseau', 'les tests du client ne construisent aucune Response simulée')

// 8. Exemples réels : les fixtures de src/data et de e2e sont celles du skill, à l'octet près.
for (const dir of [join('src', 'data', 'fixtures'), join('e2e', 'fixtures')]) {
  for (const f of FIXTURES) {
    const copy = join(dir, f)
    if (!existsSync(copy)) fail('fixtures', `${copy} manquant`)
    else if (read(copy) !== read(join(SKILL_FIXTURES, f)))
      fail('fixtures', `${copy} diffère de ${relative('.', join(SKILL_FIXTURES, f))}`)
  }
}

if (errors.length > 0) {
  console.error(`✗ Audit Open Food Facts : ${errors.length} écart(s)`)
  for (const e of errors) console.error(`  - ${e}`)
  process.exit(1)
}
console.log(
  `✓ Audit Open Food Facts : ${clientPath}, 9 règles respectées (client, https, délai, res.ok, inconnu, hors ligne, innerHTML, réseau, fixtures).`,
)
