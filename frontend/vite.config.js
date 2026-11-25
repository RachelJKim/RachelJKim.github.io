import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

// The home scene editor's "Save to site" (/?edit) POSTs the layout here and it is written
// to src/data/homeLayout.json, which the site reads as its defaults — so edits made in
// the editor become part of the code and ship with the next commit + push.
// Dev server only (`apply: 'serve'`), and only from this machine: the dev server also
// listens on the LAN/Tailscale (host: true below), and nobody else should be able to
// write into the project.
const HOME_LAYOUT_FILE = fileURLToPath(new URL('./src/data/homeLayout.json', import.meta.url))
const LOCAL = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

function homeLayoutSaver() {
  return {
    name: 'home-layout-saver',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__home-layout', (req, res) => {
        const send = (code, msg) => { res.statusCode = code; res.end(msg) }
        if (req.method !== 'POST') return send(405, 'POST only')
        if (!LOCAL.has(req.socket.remoteAddress)) return send(403, 'local only')
        let body = ''
        req.on('data', (chunk) => {
          body += chunk
          if (body.length > 1e6) req.destroy() // a layout is a few KB
        })
        req.on('end', async () => {
          try {
            const layout = JSON.parse(body)
            if (!layout || typeof layout !== 'object' || Array.isArray(layout)) return send(400, 'expected an object')
            await writeFile(HOME_LAYOUT_FILE, JSON.stringify(layout, null, 2) + '\n')
            send(200, 'saved')
          } catch {
            send(400, 'bad layout')
          }
        })
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), homeLayoutSaver()],
  server: {
    host: true, // bind all interfaces (localhost + LAN + Tailscale) so a phone can reach it
    allowedHosts: ['.ts.net'], // allow Tailscale MagicDNS hostnames (*.ts.net)
  },
})
