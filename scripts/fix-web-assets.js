// Cloudflare Pages no sube carpetas llamadas "node_modules", pero Expo deja ahí
// las fuentes y otros archivos (dist/assets/node_modules/...). Las movemos a
// dist/assets/vendor/ y actualizamos las referencias en los archivos exportados.
// Los archivos JS modificados se renombran con un hash de su nuevo contenido para
// que los navegadores no sigan usando una copia vieja guardada en caché.
const crypto = require('crypto')
const fs = require('fs')
const path = require('path')

const dist = path.join(__dirname, '..', 'dist')
const from = path.join(dist, 'assets', 'node_modules')
const to = path.join(dist, 'assets', 'vendor')

if (fs.existsSync(from)) {
  fs.rmSync(to, { recursive: true, force: true })
  fs.renameSync(from, to)
}

function files(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) files(file, out)
    else out.push(file)
  }
  return out
}

const all = files(dist)
const renames = []
for (const file of all.filter((f) => /\.(js|html|css|json|map)$/.test(f))) {
  const text = fs.readFileSync(file, 'utf8')
  if (!text.includes('/assets/node_modules/')) continue
  const fixed = text.split('/assets/node_modules/').join('/assets/vendor/')
  fs.writeFileSync(file, fixed)
  if (file.endsWith('.js')) {
    const hash = crypto.createHash('md5').update(fixed).digest('hex').slice(0, 8)
    const renamed = file.replace(/\.js$/, `-${hash}.js`)
    fs.renameSync(file, renamed)
    renames.push([path.basename(file), path.basename(renamed)])
  }
}

for (const file of files(dist).filter((f) => /\.(html|js|json)$/.test(f))) {
  let text = fs.readFileSync(file, 'utf8')
  let changed = false
  for (const [oldName, newName] of renames) {
    if (text.includes(oldName)) {
      text = text.split(oldName).join(newName)
      changed = true
    }
  }
  if (changed) fs.writeFileSync(file, text)
}
console.log('Assets movidos a dist/assets/vendor;', renames.length, 'archivo(s) JS renombrado(s)')
