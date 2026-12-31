import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import { projectDetails, recordUpdate, notifyPortal, portalRoutes } from '../portal.js'

test('progress and milestones must be valid before publishing',()=>{
  const item={status:'In progress',progress:'56',milestones:'[x] 2027-01-01 Draft\n2027-01-03 Delivery'}
  projectDetails(item)
  for(const progress of ['-1','101','100','1.5','x']) assert.throws(()=>projectDetails({...item,progress}))
  assert.throws(()=>projectDetails({...item,milestones:'2027-02-30 Delivery'}))
  item.status='Complete'
  projectDetails(item)
  assert.equal(item.progress,'100')
})

test('payment date survives edits and private notes do not trigger alerts',()=>{
  const doc={status:'Paid',number:'INV1'}
  assert.equal(recordUpdate('invoices',doc,{...doc,status:'Unpaid'}),true)
  assert.ok(Date.parse(doc.paidAt))
  const next={...doc,paidAt:'forged'}
  assert.equal(recordUpdate('invoices',next,doc),false)
  assert.equal(next.paidAt,doc.paidAt)
  assert.equal(recordUpdate('projects',{notes:'one'},{notes:'two'}),false)
})

test('notifications require explicit opt in and exclude document contents',async()=>{
  const messages=[]
  const settings={env:{},mailer:{sendMail:m=>messages.push(m)}}
  notifyPortal(settings,'user@example.com','Support')
  settings.env.PORTAL_NOTIFICATIONS='true'
  notifyPortal(settings,'user@example.com','Projects')
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(messages.length,1)
  assert.equal(messages[0].to,'user@example.com')
  assert.match(messages[0].subject,/Projects/)
})

test('portal rejects stale sessions, foreign records and mislabeled uploads',async t=>{
  const app=express()
  const actor='test@example.com'
  app.use(express.json(),(req,res,next)=>{
    if(req.get('signed')) req.user={email:actor,admin:false}
    req.db={execute:async()=>[[{payload:JSON.stringify({email:'other@example.com'})}]]}
    next()
  })
  portalRoutes(app,{env:{},limit:async()=>{}},()=>assert.fail())
  app.use((e,req,res,next)=>res.sendStatus(e.status||500))
  const server=app.listen(0,'127.0.0.1')
  t.after(()=>server.close())
  await new Promise(resolve=>server.once('listening',resolve))
  const url='http://127.0.0.1:'+server.address().port+'/portal'
  const headers={signed:'yes','Content-Type':'application/json','X-Portal-Actor':actor}
  const post=async(path,data)=>(await fetch(url+'/'+path,{headers,method:'POST',body:JSON.stringify(data)})).status
  assert.equal((await fetch(url)).status,401)
  assert.equal((await fetch(url+'/download/xyz',{headers})).status,404)
  assert.equal(await post('ticket',{actor:'other@example.com'}),401)
  assert.equal(await post('ticket',{actor,message:'Hello',id:'xyz'}),404)
  assert.equal(await post('upload',{actor,name:'image.png',content:'SGVsbG8='}),400)
})

test('branded email links use the intended account and a trusted site origin', async()=>{
  const {portalEmail}=await import('../portalEmail.js')
  const env={ADMIN_EMAIL:'admin@example.com',SITE_URL:'https://example.com/'}
  for(const [section,tab] of Object.entries({Projects:'projects',Invoices:'invoices','Project files':'files',Support:'support'})){
    for(const to of ['customer@example.com',env.ADMIN_EMAIL]){
      const staff=to===env.ADMIN_EMAIL
      const url='https://example.com/'+(staff?'admin':'dashboard')+'?section='+tab
      const mail=portalEmail(env,to,section)
      assert.equal(mail.subject,'OptiMedia Solutions | '+section+' update')
      assert.ok(mail.text.includes(url))
      assert.ok(mail.html.includes('href="'+url+'"'))
      assert.ok(mail.html.includes(staff?'View Admin Panel':'View Dashboard'))
      assert.ok(!mail.html.includes(to))
      assert.match(mail.html,/<img src=/)
    }
  }
  const fallback=portalEmail({...env,SITE_URL:'javascript:invalid'},env.ADMIN_EMAIL,'Support')
  assert.ok(!fallback.html.includes('javascript:'))
})
