import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { basename } from 'node:path'
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'

// Keep original fingerprinted URLs available for images saved in the CMS.
// Prefer the WebP only when it saves bytes, preserving dimensions and alpha.
function webpImages() {
  return {
    name: 'optimedia-webp',
    apply: 'build',
    enforce: 'pre',
    async load(id) {
      if (!id.endsWith('.png') || !id.includes('/src/')) return null
      const source = await readFile(id)
      if (source.length < 8192) return null
      const name = basename(id)
      const emit = (name, source) => this.emitFile({ type: 'asset', name, source })
      let ref = emit(name, source)
      const webp = await sharp(source).webp({ quality: 86, effort: 4 }).toBuffer()
      if (webp.length < source.length) ref = emit(name.replace(/\.png$/, '.webp'), webp)
      return 'export default import.meta.ROLLUP_FILE_URL_' + ref
    },
  }
}

export default defineConfig({
  plugins: [webpImages(), react(), tailwindcss()],
})
