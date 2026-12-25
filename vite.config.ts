import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

/** Writes dist/sw.js with the exact list of built files, so the whole app opens without internet. */
function serviceWorker(): Plugin {
  let out = 'dist'
  return { name: 'showroom-sw', apply: 'build', configResolved(c) { out = c.build.outDir }, closeBundle() {
    const files = readdirSync(out, { recursive: true, withFileTypes: true }).filter(f => f.isFile() && !/^(sw\.js|_headers|_redirects)$/.test(f.name)).map(f => relative(out, join(f.parentPath, f.name)).replaceAll('\\', '/')).sort()
    const h = createHash('sha256')
    for (const f of files) h.update(f).update(readFileSync(join(out, f)))
    writeFileSync(join(out, 'sw.js'), readFileSync('scripts/sw-template.js', 'utf8').replace('__VERSION__', h.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(files.map(f => '/' + f))))
  } }
}
export default defineConfig({ plugins: [react(), tailwindcss(), serviceWorker()], build: { target: 'es2022' } })
