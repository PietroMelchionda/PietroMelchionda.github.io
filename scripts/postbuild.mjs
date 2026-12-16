import { copyFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/*
  GitHub Pages has no SPA fallback: copy index.html to 404.html so direct links
  like /work/<slug> load the app, and add .nojekyll so every file is served.
*/
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')
copyFileSync(path.join(dist, 'index.html'), path.join(dist, '404.html'))
writeFileSync(path.join(dist, '.nojekyll'), '')
console.log('postbuild: wrote dist/404.html and dist/.nojekyll')
