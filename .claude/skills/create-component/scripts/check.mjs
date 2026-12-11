#!/usr/bin/env node
// Vérifie un composant créé avec le skill create-component.
// Usage : node .claude/skills/create-component/scripts/check.mjs <NomEnPascalCase>
// Sortie 0 si tout passe, 1 sinon (avec la liste des écarts).
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'

const name = process.argv[2]
if (!name || !/^[A-Z][A-Za-z0-9]*$/.test(name)) {
  console.error('Usage : check.mjs <NomEnPascalCase>   (ex. BadgeUrgence)')
  process.exit(1)
}

const dir = join('src', 'ui', 'components')
const kebab = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
const files = {
  tsx: join(dir, `${name}.tsx`),
  css: join(dir, `${name}.css`),
  test: join(dir, `${name}.test.tsx`),
}
const errors = []

// 1. Fichiers présents
const sources = {}
for (const [key, path] of Object.entries(files)) {
  if (existsSync(path)) sources[key] = readFileSync(path, 'utf8')
  else errors.push(`Fichier manquant : ${path}`)
}

// 2. Structure des gabarits
const expectIn = (key, pattern, message) => {
  if (sources[key] !== undefined && !pattern.test(sources[key])) errors.push(`${files[key]} : ${message}`)
}
expectIn('tsx', new RegExp(`import '\\./${name}\\.css'`), `n'importe pas './${name}.css'`)
expectIn('tsx', new RegExp(`export function ${name}\\b`), `n'exporte pas la fonction nommée ${name}`)
expectIn('tsx', new RegExp(`className="${kebab}"`), `la classe racine n'est pas "${kebab}"`)
expectIn('css', new RegExp(`\\.${kebab}\\b`), `ne définit pas la classe .${kebab}`)
expectIn(
  'test',
  new RegExp(`import \\{ ${name} \\} from '\\./${name}'`),
  `n'importe pas { ${name} } depuis './${name}'`,
)
expectIn('test', /renderToStaticMarkup/, "n'utilise pas renderToStaticMarkup")

// 3. Aucun marqueur de gabarit restant
for (const [key, src] of Object.entries(sources)) {
  const left = src.match(/__(NOM|classe|DESCRIPTION)__/g)
  if (left) errors.push(`${files[key]} : marqueur de gabarit non remplacé (${[...new Set(left)].join(', ')})`)
}

// 4. Aucune couleur en dur : seul src/ui/tokens.css en contient.
const NAMED =
  'aliceblue|antiquewhite|aqua|aquamarine|azure|beige|bisque|black|blanchedalmond|blue|blueviolet|brown|burlywood|cadetblue|chartreuse|chocolate|coral|cornflowerblue|cornsilk|crimson|cyan|darkblue|darkcyan|darkgoldenrod|darkgray|darkgreen|darkgrey|darkkhaki|darkmagenta|darkolivegreen|darkorange|darkorchid|darkred|darksalmon|darkseagreen|darkslateblue|darkslategray|darkslategrey|darkturquoise|darkviolet|deeppink|deepskyblue|dimgray|dimgrey|dodgerblue|firebrick|floralwhite|forestgreen|fuchsia|gainsboro|ghostwhite|gold|goldenrod|gray|green|greenyellow|grey|honeydew|hotpink|indianred|indigo|ivory|khaki|lavender|lavenderblush|lawngreen|lemonchiffon|lightblue|lightcoral|lightcyan|lightgoldenrodyellow|lightgray|lightgreen|lightgrey|lightpink|lightsalmon|lightseagreen|lightskyblue|lightslategray|lightslategrey|lightsteelblue|lightyellow|lime|limegreen|linen|magenta|maroon|mediumaquamarine|mediumblue|mediumorchid|mediumpurple|mediumseagreen|mediumslateblue|mediumspringgreen|mediumturquoise|mediumvioletred|midnightblue|mintcream|mistyrose|moccasin|navajowhite|navy|oldlace|olive|olivedrab|orange|orangered|orchid|palegoldenrod|palegreen|paleturquoise|palevioletred|papayawhip|peachpuff|peru|pink|plum|powderblue|purple|rebeccapurple|red|rosybrown|royalblue|saddlebrown|salmon|sandybrown|seagreen|seashell|sienna|silver|skyblue|slateblue|slategray|slategrey|snow|springgreen|steelblue|tan|teal|thistle|tomato|turquoise|violet|wheat|white|whitesmoke|yellow|yellowgreen'
const COLOR_PROPS =
  '(?:color|background(?:-color)?|backgroundColor|border(?:-[a-z]+)*|border[A-Z][A-Za-z]*|outline(?:-color)?|outlineColor|fill|stroke|box-shadow|boxShadow|text-shadow|textShadow|caret-color|accent-color|text-decoration(?:-color)?)'
const COLOR_RULES = [
  { label: 'couleur hexadécimale', re: /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g },
  { label: 'fonction de couleur', re: /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/g },
  {
    label: 'couleur nommée',
    // CSS « fill: red », JSX fill="red", objet style { color: 'red' }
    re: new RegExp(`\\b${COLOR_PROPS}\\s*[:=]\\s*\\{?\\s*['"]?[^;'"}\\n]*?\\b(?:${NAMED})\\b`, 'g'),
  },
]
for (const [key, src] of Object.entries(sources)) {
  if (key === 'test') continue // un test peut citer une valeur sans la styler
  src.split('\n').forEach((line, i) => {
    for (const { label, re } of COLOR_RULES) {
      for (const m of line.matchAll(re)) {
        errors.push(
          `${files[key]}:${i + 1} : ${label} en dur « ${m[0].trim()} » — utilise un jeton var(--…) de tokens.css`,
        )
      }
    }
  })
}

if (errors.length > 0) {
  console.error(`✗ ${name} : ${errors.length} écart(s)`)
  for (const e of errors) console.error(`  - ${e}`)
  process.exit(1)
}
console.log(`✓ ${name} : 3 fichiers présents, structure des gabarits respectée, aucune couleur en dur.`)
