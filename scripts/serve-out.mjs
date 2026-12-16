// Servidor estático mínimo para la exportación `out/` (pruebas E2E y revisión local).
// Resuelve `ruta/` → `ruta/index.html`, redirige `ruta` → `ruta/` si es una carpeta y responde 404 con `404.html`.
// Uso: node scripts/serve-out.mjs [puerto]  (por defecto 3100). `OUT_DIR` sirve otra carpeta en vez de `out/`.
import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'

const ROOT = path.resolve(process.env.OUT_DIR ?? 'out')
const PORT = Number(process.argv[2] ?? process.env.PORT ?? 3100)

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
}

function fileAt(p) {
  try {
    return statSync(p)
  } catch {
    return null
  }
}

function send(res, status, file, method) {
  const type = TYPES[path.extname(file)] ?? 'application/octet-stream'
  const headers = { 'Content-Type': type, 'Cache-Control': 'no-cache' }
  // El service worker debe poder controlar todo el sitio.
  if (file.endsWith(`${path.sep}sw.js`)) headers['Service-Worker-Allowed'] = '/'
  res.writeHead(status, headers)
  if (method === 'HEAD') return res.end()
  createReadStream(file).pipe(res)
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost')
  let pathname
  try {
    pathname = decodeURIComponent(url.pathname)
  } catch {
    pathname = '/'
  }
  const target = path.join(ROOT, pathname)
  // Nada fuera de out/.
  if (target !== ROOT && !target.startsWith(ROOT + path.sep)) {
    res.writeHead(400).end()
    return
  }
  const stat = fileAt(target)
  if (stat?.isFile()) return send(res, 200, target, req.method)
  if (stat?.isDirectory()) {
    if (!pathname.endsWith('/')) {
      res.writeHead(308, { Location: `${pathname}/${url.search}` }).end()
      return
    }
    const index = path.join(target, 'index.html')
    if (fileAt(index)?.isFile()) return send(res, 200, index, req.method)
  }
  const notFound = path.join(ROOT, '404.html')
  if (fileAt(notFound)?.isFile()) return send(res, 404, notFound, req.method)
  res.writeHead(404).end()
}).listen(PORT, () => {
  console.log(`Sirviendo ${ROOT} en http://localhost:${PORT}`)
})
