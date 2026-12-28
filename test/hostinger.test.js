import test from 'node:test'
import assert from 'node:assert/strict'
import mysql from 'mysql2/promise'
import {readFile} from 'node:fs/promises'
import {createApp} from '../api.js'
import {once} from 'node:events'

test('MySQL integration with in-memory mail delivery',async t=>{
  const uri=process.env.TEST_DATABASE_URL
  assert.ok(uri && new URL(uri).pathname.endsWith('_test'),'Set TEST_DATABASE_URL to an isolated empty database ending in _test')
  const db=mysql.createPool(uri)
  t.after(()=>db.end())
  for(const s of (await readFile('schema.sql','utf8')).split(';').filter(x=>x.trim()))await db.query(s)
  const sent=[]
  const admin='admin@example.org'
  const app=createApp(async()=>db,{sendMail:async m=>sent.push(m)},{ADMIN_EMAIL:admin,SMTP_USER:'test@example.org'})
  const server=app.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const base='http://127.0.0.1:'+server.address().port
  async function request(path,data,cookie='',status=200){
    const r=await fetch(base+'/api/'+path,{method:data?'POST':'GET',body:JSON.stringify(data),
      headers:{'Content-Type':'application/json','X-Optimedia':'1',cookie}})
    assert.equal(r.status,status,path)
    return {body:await r.json(),cookie:r.headers.getSetCookie().at(-1)?.split(';')[0]}
  }
  assert.equal((await fetch(base+'/api/me')).status,403)
  await request('subscribe',{email:'invalid'},'',400)
  const subscription=await request('subscribe',{email:'User@Example.org'})
  const newsletterCode=sent.at(-1).text.match(/\d{8}/)[0]
  const [before]=await db.execute('SELECT email FROM om_subscribers WHERE email=?',['user@example.org'])
  assert.equal(before.length,0)
  await request('subscribe/verify',{email:'user@example.org',code:'00000000'},subscription.cookie,401)
  await request('subscribe/verify',{email:'user@example.org',code:newsletterCode},subscription.cookie)
  await request('subscribe/verify',{email:'user@example.org',code:newsletterCode},subscription.cookie,401)
  await Promise.all([1,2].map(()=>request('contact',{user_name:'Customer',user_email:'user@example.org',message:'Interested in SEO'})))
  await request('contact',{website_url:'spam.example',user_name:'Bot',user_email:'bot@example.org'})
  await request('admin/subscribers',undefined,'',403)
  async function login(email){
    const {cookie}=await request('send',{email})
    const code=sent.at(-1).text.match(/\d{8}/)[0]
    await request('send',{email},'',429)
    await request('verify',{email,code:'00000000'},cookie,401)
    const result=await request('verify',{email,code},cookie)
    await request('verify',{email,code},cookie,401)
    assert.equal((await request('me',undefined,result.cookie)).body.user.email,email)
    return result.cookie
  }
  const client=await login('user@example.org')
  await request('admin/enquiries',undefined,client,403)
  const owner=await login(admin)
  const [adminSessions]=await db.execute('SELECT TIMESTAMPDIFF(SECOND,NOW(),expires) AS ttl FROM om_sessions WHERE email=?',[admin])
  assert.ok(adminSessions.some(s=>s.ttl>14300 && s.ttl<=14400))
  assert.equal((await request('admin/subscribers',undefined,owner)).body.rows.length,1)
  assert.equal((await request('admin/customers',undefined,owner)).body.rows.length,2)
  const enquiries=(await request('admin/enquiries',undefined,owner)).body.rows
  assert.equal(enquiries.length,1)
  const row=enquiries[0]
  assert.equal(row.message,'Interested in SEO')
  await request('admin/handled',{id:row.id,handled:true},owner)
  await request('admin/workspace',undefined,client,403)
  await request('admin/save',{},client,403)
  await request('admin/campaign',{},client,403)
  const lead={kind:'leads',ref:String(row.id),revision:0,data:{status:'Contacted',notes:'Private lead note',followUp:'2027-03-12'}}
  await request('admin/save',lead,owner)
  await request('admin/save',lead,owner,409)
  const email='user@example.org'
  await request('admin/save',{kind:'customers',ref:email,revision:0,data:{name:'Client'}},owner)
  await request('admin/save',{kind:'projects',ref:'one',revision:0,data:{email,title:'Design',status:'Planned'}},owner)
  const invoice={kind:'invoices',ref:'one',revision:0,data:{email,number:'A1',client:'Client',description:'Design',amount:'1250.00',issued:'2026-12-24',status:'Paid'}}
  await request('admin/save',invoice,owner)
  await request('admin/save',{...invoice,ref:'two'},owner,409)
  const blog={kind:'blog',ref:'post',revision:0,data:{title:'News',description:'Example',slug:'news',image:'https://example.org/a.png',body:'New post',author:'Staff'}}
  await request('admin/save',{...blog,data:{...blog.data,image:'javascript:example'}},owner,400)
  await request('admin/save',blog,owner)
  const site=(await request('site')).body
  assert.equal(site.items.length,1)
  assert.equal(site.items[0].data.body,'New post')
  await request('admin/save',{...blog,revision:1,remove:true},owner)
  assert.deepEqual((await request('site')).body.items[0].data,{removed:true})
  const campaign={kind:'campaigns',ref:'demo',revision:0,data:{subject:'Update',body:'Test message'}}
  await request('admin/save',campaign,owner)
  const batch={ref:'demo',revision:1,count:1,confirm:'SEND'}
  await request('admin/campaign',{...batch,confirm:''},owner,400)
  const beforeCampaign=sent.length
  await request('admin/campaign',batch,owner)
  await request('admin/campaign',batch,owner,409)
  await request('admin/campaign',{...batch,revision:2},owner,409)
  assert.equal(sent.length,beforeCampaign+1)
  assert.equal(sent.at(-1).to,email)
  const workspace=(await request('admin/workspace',undefined,owner)).body
  assert.equal(workspace.delivery[0].state,'sent')
  assert.equal(workspace.leads[0].handled,0)
  await request('optout',{key:sent.at(-1).text.split('#').at(-1)})
  assert.equal((await request('admin/subscribers',undefined,owner)).body.rows[0].active,0)
  await request('admin/unsubscribe',{email:'user@example.org'},owner)
  assert.equal((await request('admin/subscribers',undefined,owner)).body.rows[0].active,0)
  const activity=(await request('admin/activity',undefined,owner)).body.rows
  assert.ok(activity.some(x=>x.action==='enquiry_handled' && x.actor===admin))
  assert.equal(activity.filter(x=>x.action==='enquiry_saved' && x.actor===admin && x.target===String(row.id)).length,1)
  assert.ok(activity.some(x=>x.action==='subscriber_unsubscribed' && x.actor===admin))
  await request('admin/activity',undefined,client,403)
  await request('logout',{},owner)
  await request('admin/subscribers',undefined,owner,403)
  console.log('Database signup, OTP, resend limit, replay rejection, session, admin, enquiry, opt-out and logout passed')
})
