// Read the same bundled defaults as React, including modules that import images.
import { createServer } from 'vite'
import { writeFile } from 'node:fs/promises'
const vite = await createServer({ configFile:false, server:{ middlewareMode:true, hmr:false, watch:null }, optimizeDeps:{noDiscovery:true} })
try {
  const { compose } = await vite.ssrLoadModule('/src/Content.js')
  const { blog, services, seo } = compose([])
  const select = ({ref,slug,title,description,shortDescription,image}) =>
    ({ref,slug,title,description,shortDescription,image})
  await writeFile('dist/.seo.json', JSON.stringify({blog:blog.map(select),services:services.map(select),seo}))
} finally {
  await vite.close()
}
