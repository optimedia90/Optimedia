// Run after npm run build so the production HTML and page catalog exist.
import test from 'node:test'
import assert from 'node:assert/strict'
import {createApp} from '../api.js'

async function fixture(t,SITE_URL,rows=[]) {
  const db=async()=>({execute:async()=>[rows]})
  const server=createApp(db,null,{SITE_URL}).listen(0,'127.0.0.1')
  await new Promise(resolve=>server.once('listening',resolve))
  t.after(()=>server.close())
  return async path=>{
    const response=await fetch('http://127.0.0.1:'+server.address().port+path,{redirect:'manual'})
    return {status:response.status,headers:response.headers,body:await response.text()}
  }
}
test('Preview stays out of search and redirects legacy contact links',async t=>{
  const get=await fixture(t)
  for(const path of ['/','/contact','/blog','/services/seo-services','/admin','/unsubscribe']) {
    const page=await get(path)
    assert.equal(page.status,200)
    assert.match(page.headers.get('x-robots-tag'),/noindex/)
    assert.match(page.body,/name="robots" content="noindex/)
  }
  assert.equal((await get('/sitemap.xml')).status,404)
  assert.doesNotMatch((await get('/robots.txt')).body,/Sitemap:/)
  assert.equal((await get('/contect?service=SEO')).headers.get('location'),'/contact?service=SEO')
})
test('Configured host includes CMS pages, hides deleted and private records',async t=>{
  const origin='https://127.0.0.1'
  const get=await fixture(t,origin,[
    {kind:'blog',ref:'new',payload:JSON.stringify({slug:'new-article',title:'Test </title>',description:'Details'})},
    {kind:'blog',ref:'1',payload:'{"removed":true}'},
    {kind:'seo',ref:'home',revision:1,payload:'{"title":"Custom","description":"Edited"}'}
  ])
  assert.match((await get('/')).body,/<title>Custom<\/title>/)
  const xml=(await get('/sitemap.xml')).body
  assert.ok(xml.includes(origin+'/services/seo-services'))
  assert.ok(xml.includes(origin+'/blog/new-article'))
  assert.doesNotMatch(xml,/how-to-bring|admin|unsubscribe|contect|api\//)
  const page=await get('/blog/new-article?x=tracking')
  assert.equal(page.status,200)
  assert.match(page.body,/Test &lt;\/title&gt;/)
  assert.ok(page.body.includes('rel="canonical" href="'+origin+'/blog/new-article"'))
  assert.match(page.body,/LocalBusiness/)
  assert.match(page.body,/og:image/)
  assert.ok(!page.headers.has('x-robots-tag'))
  for(const path of ['/admin','/unsubscribe']) assert.match((await get(path)).headers.get('x-robots-tag'),/noindex/)
  for(const path of ['/unknown','/services/missing','/blog/how-to-bring-fold-to-your-startup-company']) {
    assert.equal((await get(path)).status,404)
  }
})
