const brand = 'OptiMedia Solutions'
const pages = {
  '/': ['Digital Marketing Agency in Churu', 'Grow your business with SEO, social media marketing, paid ads, branding and website development from OptiMedia Solutions in Churu, Rajasthan.'],
  '/about': ['About Our Churu Marketing Agency', 'Meet the OptiMedia Solutions team in Churu and learn how we approach marketing, design and web development.'],
  '/contact': ['Contact OptiMedia Solutions in Churu', 'Request a quote, call our team or get directions to our office on New Road, Ganpti Market, Churu, Rajasthan 331001.'],
  '/services': ['Digital Marketing Services in Churu', 'Explore SEO, social media, advertising, content marketing and website development services for your business.'],
  '/blog': ['Digital Marketing Blog', 'Read marketing tips and articles on SEO, advertising, social media and growing a business online.'],
  '/privacy-policy': ['Privacy Policy', 'Learn how OptiMedia Solutions collects, uses and protects personal information.'],
  '/terms-of-service': ['Terms of Service', 'Read the terms for using the OptiMedia Solutions website and services.']
}
export function publicPages(site) {
  const result = new Map(Object.entries(pages).map(([path,[title,description]]) =>
    [path,{title:title.includes(brand)?title:title+' | '+brand, description}]))
  const home = site.seo.find(x=>x.ref==='home')
  if (home?.revision) result.set('/',home)
  for (const kind of ['blog','services']) {
    for (const item of site[kind]) {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(item.slug)) continue
      const path = '/'+kind+'/'+item.slug
      if (!result.has(path)) result.set(path,{
        title:item.title+' | '+brand,
        description:item.shortDescription || item.description,
        image:item.image, article:kind==='blog'
      })
    }
  }
  return result
}

export function metadata(site, path, origin) {
  const entry = publicPages(site).get(path)
  const privateTitle = path==='/dashboard'?'Customer dashboard':path==='/admin'?'Admin':path==='/unsubscribe'?'Unsubscribe':'Page not found'
  if (!entry) return {title:privateTitle+' | '+brand, tags:[]}
  const url = origin+path
  const image = /^https:\/\//i.test(entry.image || '') ? entry.image : origin+'/optimedia_logo.jpeg'
  const description = entry.description?.trim() || entry.title
  return {title:entry.title,url,tags:[
    ['description',description],['og:title',entry.title],['og:description',description],
    ['og:type',entry.article?'article':'website'],['og:url',url],['og:image',image],
    ['og:site_name',brand],['twitter:card','summary'],['twitter:title',entry.title],
    ['twitter:description',description],['twitter:image',image]
  ]}
}

export function updateHead(site,pathname) {
  const path = pathname.replace(/\/+$/,'') || '/'
  const head = document.head
  const origin = head.dataset.origin || location.origin
  const {title,url,tags} = metadata(site,path,origin)
  document.title=title
  head.querySelectorAll('[data-page-seo]').forEach(el=>el.remove())
  function append(tag,attrs) {
    const el=document.createElement(tag)
    el.dataset.pageSeo=''
    for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value)
    head.append(el)
  }
  if (url) append('link',{rel:'canonical',href:url})
  if (!url || head.dataset.public!=='yes') append('meta',{name:'robots',content:'noindex, follow'})
  for (const [key,content] of tags)
    append('meta',{[key.startsWith('og:')?'property':'name']:key,content})
}
