import {readFile, readdir} from 'node:fs/promises'
import {metadata, publicPages} from './src/seo.js'

const preview='https://snow-otter-596488.hostingersite.com'
export function siteOrigin(value) {
  try {
    const u=new URL(value)
    if (u.protocol==='https:' && !u.username && !u.password && u.pathname==='/' && !u.search && !u.hash)
      return u.origin
  } catch {}
  return preview
}
const escape = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
function business(origin) {
  return JSON.stringify({
    '@context':'https://schema.org','@type':'LocalBusiness','@id':origin+'/#business',
    name:'OptiMedia Solutions',url:origin+'/',image:origin+'/optimedia_logo.jpeg',
    telephone:'+919024040691',email:'optimediasolutions90@gmail.com',
    address:{'@type':'PostalAddress',streetAddress:'2nd Floor, AS and Associates, New Road, near Vishwakrma Mandir, Ganpti Market, Naya Bass',
      addressLocality:'Churu',addressRegion:'Rajasthan',postalCode:'331001',addressCountry:'IN'}
  }).replaceAll('<','\\u003c')
}

export function seoRoutes(app,dist,database,env) {
  const origin=siteOrigin(env.SITE_URL)
  const host=new URL(origin).hostname
  const live=req=>!host.endsWith('.hostingersite.com') && host!=='localhost' && req.hostname?.toLowerCase()===host
  let defaults,html,heroAsset
  // Resolve the fingerprint once per deployment, without making HTML depend on asset availability.
  async function heroPreload() {
    heroAsset ??= readdir(dist+'assets').then(files =>
      files.find(name=>/^HeroImg-[\w-]+\.webp$/.test(name)) ||
      files.find(name=>/^HeroImg-[\w-]+\.png$/.test(name))
    ).catch(()=>null)
    const file=await heroAsset
    return file ? '<link rel="preload" as="image" fetchpriority="high" href="/assets/'+file+'">' : ''
  }
  async function content() {
    defaults ??= JSON.parse(await readFile(dist+'.seo.json','utf8'))
    const site={}
    for (const kind of Object.keys(defaults)) site[kind]=new Map(defaults[kind].map(x=>[x.ref,x]))
    const db=await database()
    const [rows]=await db.execute("SELECT kind,ref,payload,revision FROM om_workspace WHERE kind IN ('seo','blog','services') ORDER BY updated_at DESC")
    for (const {kind,ref,payload,revision} of rows) {
      const data=JSON.parse(payload)
      if (data.removed) site[kind].delete(ref)
      else site[kind].set(ref,{...site[kind].get(ref),...data,ref,revision})
    }
    return Object.fromEntries(Object.entries(site).map(([k,m])=>[k,[...m.values()]]))
  }
  app.get('/robots.txt',(req,res)=>res.type('text/plain').send(
    'User-agent: *\nAllow: /\nDisallow: /api/\n'+(live(req)?'Sitemap: '+origin+'/sitemap.xml\n':'')))
  app.get('/sitemap.xml',async(req,res)=>{
    if (!live(req)) return res.status(404).set('X-Robots-Tag','noindex').end()
    try {
      const urls=[...publicPages(await content()).keys()].map(p=>'<url><loc>'+escape(origin+p)+'</loc></url>')
      res.type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.join('')+'</urlset>')
    } catch { res.status(503).set('Retry-After','60').end() }
  })
  app.get('/{*path}',async(req,res)=>{
    const path=req.path.replace(/\/+$/,'') || '/'
    const query=req.originalUrl.slice(req.path.length)
    if (path.startsWith('//') || path.includes('\\')) return res.status(404).set('X-Robots-Tag','noindex').end()
    if (['/contect','/index.html'].includes(path)) return res.redirect(301,(path==='/contect'?'/contact':'/')+query)
    if (req.path!==path) return res.redirect(301,path+query)
    const internal=['/admin','/dashboard','/unsubscribe'].includes(path)
    let site={seo:[],blog:[],services:[]},offline=false
    if (!internal && (path==='/' || /^\/(blog|services)\//.test(path))) {
      try { site=await content() }
      catch { offline=true; site=defaults || site }
    }
    const {title,url,tags}=metadata(site,path,origin)
    const status=offline?503:url||internal?200:404
    const indexable=live(req) && url && !offline
    res.set('Cache-Control',internal || offline ? 'private, no-store' : 'no-cache')
    if (offline) res.set('Retry-After','60')
    let markup='<title>'+escape(title)+'</title>'
    if (path==='/') markup+=await heroPreload()
    if (!indexable) {
      res.set('X-Robots-Tag','noindex, follow')
      markup+='<meta data-page-seo name="robots" content="noindex, follow">'
    }
    if (url) markup+='<link data-page-seo rel="canonical" href="'+escape(url)+'">'
    for (const [key,value] of tags) markup+='<meta data-page-seo '+(key.startsWith('og:')?'property':'name')+'="'+key+'" content="'+escape(value)+'">'
    if (url) markup+='<script type="application/ld+json">'+business(origin)+'</script>'
    html ??= await readFile(dist+'index.html','utf8')
    res.status(status).type('html').send(html.replace('<head>',()=>'<head data-origin="'+escape(origin)+'" data-public="'+(live(req) && !offline?'yes':'no')+'">').replace(/<title>.*?<\/title>/,()=>markup))
  })
}
