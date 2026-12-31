import { customerRoutes } from './customer.js'
import { securityHeaders, apiHeaders } from './securityHeaders.js'
import { validPhone } from './src/contactFields.js'
import compression from 'compression'
import { instagramFeed } from './instagramFeed.js'
import { seoRoutes } from './seoRoutes.js'
import {publicRoutes,adminRoutes} from './workspace.js'
import express from 'express'
import { randomBytes, randomInt, createHash, createHmac } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import validator from 'validator'

const dist = fileURLToPath(new URL('./dist/',import.meta.url))
const digest = s => createHash('sha256').update(s).digest('hex')
const random = () => randomBytes(32).toString('hex')
const proof = (secret,code) => createHmac('sha256',secret).update(code).digest('hex')
const sessionName = '__Host-omSession', challengeName = '__Host-omChallenge'
const cookieOptions = { httpOnly:true, secure:true, sameSite:'lax', path:'/' }
function cookie(req,name) {
  const pair = req.headers.cookie?.split(/;\s*/).find(x=>x.startsWith(name+'='))
  const value = pair?.slice(name.length+1)
  return /^[a-f0-9]{64}$/.test(value) ? value : ''
}
function fail(status) { throw Object.assign(new Error(), {status}) }
function field(s,max,required=false) {
  if (s == null && !required) return ''
  if (typeof s !== 'string' || s.length>max || (required && !s.trim())) fail(400)
  return s.trim()
}
function address(input) {
  const s=field(input,254,true).toLowerCase()
  if (!validator.isEmail(s,{allow_utf8_local_part:false}) || !validator.isAscii(s)) fail(400)
  return s
}
async function query(db,statement,values=[]) {
  return (await db.execute(statement,values))[0]
}
async function limit(db,scope,max,seconds) {
  const bucket=digest(scope)
  await query(db,'INSERT INTO om_limits VALUES (?,1,DATE_ADD(NOW(),INTERVAL ? SECOND)) ON DUPLICATE KEY UPDATE hits=IF(expires<=NOW(),1,hits+1), expires=IF(expires<=NOW(),DATE_ADD(NOW(),INTERVAL ? SECOND),expires)',[bucket,seconds,seconds])
  const [row]=await query(db,'SELECT hits FROM om_limits WHERE bucket=?',[bucket])
  if (!row || row.hits>max) fail(429)
}
export function createApp(database,mailer,env) {
  const admin=env.ADMIN_EMAIL?.trim().toLowerCase()
  const app=express()
  app.disable('x-powered-by')
  app.use(securityHeaders)
  const api=express.Router()
  app.use('/api',api)
  api.use(apiHeaders)
  const feed = instagramFeed(env.INSTAGRAM_ACCESS_TOKEN?.trim())
  api.get('/instagram', async (req,res) => res.json(await feed()))
  api.use('/admin/save',express.json({limit:'128kb'}))
  const json = express.json({limit:'24kb'})
  api.use((req,res,next)=>req.path==='/portal/upload' ? next() : json(req,res,next))
  api.use(async(req,res,next)=>{
    const db=await database()
    req.db=db
    if (req.method==='POST') {
      if (req.path!=='/portal/upload' && (!req.body || Array.isArray(req.body))) fail(400)
      await limit(db,'write:'+req.ip,100,60)
      if (randomInt(30)===0) {
        for (const table of ['om_sessions','om_codes','om_limits','om_contact_dedup','om_newsletter_codes'])
          await db.query('DELETE FROM '+table+' WHERE expires<=NOW() LIMIT 500')
      }
    }
    const session=cookie(req,sessionName)
    if (session) {
      const [row]=await query(db,'SELECT email FROM om_sessions WHERE digest=? AND expires>NOW()',[digest(session)])
      if (row) req.user={email:row.email,admin:row.email===admin}
    }
    next()
  })
  api.get('/me',(req,res)=>res.json({user:req.user||null,loginEnabled:Boolean(mailer)}))
  api.post('/subscribe',async(req,res)=>{
    if (!mailer) fail(503)
    const email=address(req.body.email)
    await limit(req.db,'newsletter:'+req.ip,20,600)
    await limit(req.db,'newsletter-send:'+email,1,60)
    await limit(req.db,'newsletter-hour:'+email,5,3600)
    const code=String(randomInt(10000000,100000000)), key=random()
    const hash=proof(key,code)
    await query(req.db,'INSERT INTO om_newsletter_codes VALUES (?,?,0,NOW()+INTERVAL 10 MINUTE) ON DUPLICATE KEY UPDATE proof=?,attempts=0,expires=NOW()+INTERVAL 10 MINUTE',[email,hash,hash])
    await mailer.sendMail({from:env.SMTP_USER,to:email,subject:'Confirm your OptiMedia newsletter subscription',text:'Your newsletter confirmation code is '+code+'. It expires in 10 minutes. If you did not request this subscription, ignore this email.'})
    res.cookie('__Host-omNewsletter',key,{...cookieOptions,maxAge:600000}).json({ok:true})
  })
  api.post('/subscribe/verify',async(req,res)=>{
    const email=address(req.body.email), code=field(req.body.code,8,true)
    const key=cookie(req,'__Host-omNewsletter')
    if (!key || !/^\d{8}$/.test(code)) fail(401)
    await limit(req.db,'newsletter-verify:'+req.ip,30,600)
    await limit(req.db,'newsletter-verify-email:'+email,10,600)
    const db=await req.db.getConnection()
    try {
      await db.beginTransaction()
      const result=await query(db,'DELETE FROM om_newsletter_codes WHERE email=? AND proof=? AND attempts<5 AND expires>NOW()',[email,proof(key,code)])
      if (!result.affectedRows) {
        await query(db,'UPDATE om_newsletter_codes SET attempts=attempts+1 WHERE email=? AND attempts<5',[email])
        await db.commit()
        return res.status(401).json({ok:false})
      }
      await query(db,'INSERT INTO om_subscribers (email) VALUES (?) ON DUPLICATE KEY UPDATE active=1',[email])
      await db.commit()
    } catch(err) { await db.rollback(); throw err } finally { db.release() }
    res.clearCookie('__Host-omNewsletter',cookieOptions).json({ok:true})
  })
  api.post('/contact',async(req,res)=>{
    const b=req.body
    if (b.website_url != null && b.website_url !== '') return res.json({ok:true})
    const email=address(b.user_email)
    const name=field(b.user_name,100,true), phone=field(b.user_phone,40)
    if (!validPhone(phone)) fail(400)
    const service=field(b.service,180), message=field(b.message,4000)
    await limit(req.db,'contact:'+req.ip,20,600)
    await limit(req.db,'contact-mail:'+email,3,3600)
    const fingerprint=digest(JSON.stringify([name,email,phone,service,message]))
    const db=await req.db.getConnection()
    try {
      await db.beginTransaction()
      await query(db,'DELETE FROM om_contact_dedup WHERE digest=? AND expires<=NOW()',[fingerprint])
      const claim=await query(db,'INSERT IGNORE INTO om_contact_dedup (digest,expires) VALUES (?,NOW()+INTERVAL 10 MINUTE)',[fingerprint])
      if (!claim.affectedRows) {
        await db.commit()
        return res.json({ok:true})
      }
      await query(db,'INSERT INTO om_requests (name,email,phone,service,message) VALUES (?,?,?,?,?)',[name,email,phone,service,message])
      await db.commit()
    } catch(err) { await db.rollback(); throw err } finally { db.release() }
    res.json({ok:true})
    if (mailer && admin) {
      const send=(to,subject,text)=>mailer.sendMail({from:env.SMTP_USER,to,subject,text})
        .catch(()=>console.warn('Contact notification failed. Review admin inbox.'))
      await Promise.all([
        send(admin,'New OptiMedia enquiry',[name,email,phone,service,message].join('\n')),
        send(email,'OptiMedia Solutions received your enquiry','Thank you for contacting OptiMedia Solutions. Our team will review your enquiry.')
      ])
    }
  })
  api.post('/send',async(req,res)=>{
    if (!mailer) fail(503)
    const email=address(req.body.email)
    await limit(req.db,'send-ip:'+req.ip,30,600)
    await limit(req.db,'resend:'+email,1,60)
    await limit(req.db,'send:'+email,6,3600)
    const code=String(randomInt(10000000,100000000)), key=random()
    const hash=proof(key,code)
    await query(req.db,'INSERT INTO om_codes VALUES (?,?,0,NOW()+INTERVAL 10 MINUTE) ON DUPLICATE KEY UPDATE proof=?,attempts=0,expires=NOW()+INTERVAL 10 MINUTE',[email,hash,hash])
    await mailer.sendMail({from:env.SMTP_USER,to:email,subject:'Your OptiMedia sign-in code',
      text:'Your sign-in code is '+code+'. It expires in 10 minutes. Never share it. If you did not request this code, ignore this email.'})
    res.cookie(challengeName,key,{...cookieOptions,maxAge:600000}).json({ok:true})
  })
  api.post('/verify',async(req,res)=>{
    const email=address(req.body.email), code=field(req.body.code,8,true)
    const key=cookie(req,challengeName)
    if (!key || !/^\d{8}$/.test(code)) fail(401)
    await limit(req.db,'verify:'+req.ip,60,600)
    await limit(req.db,'verify-email:'+email,10,600)
    const db=await req.db.getConnection()
    const token=random()
    try {
      await db.beginTransaction()
      const result=await query(db,'DELETE FROM om_codes WHERE email=? AND proof=? AND attempts<5 AND expires>NOW()',[email,proof(key,code)])
      if (!result.affectedRows) {
        await query(db,'UPDATE om_codes SET attempts=attempts+1 WHERE email=? AND attempts<5',[email])
        await db.commit()
        return res.status(401).json({ok:false})
      }
      await query(db,'INSERT INTO om_customers (email) VALUES (?) ON DUPLICATE KEY UPDATE last_login=NOW()',[email])
      await query(db,'DELETE FROM om_sessions WHERE digest=?',[digest(cookie(req,sessionName))])
      await query(db,'INSERT INTO om_sessions VALUES (?,?,DATE_ADD(NOW(),INTERVAL ? SECOND))',[digest(token),email,email===admin?14400:86400])
      await db.commit()
    } catch(err) { await db.rollback(); throw err } finally { db.release() }
    res.clearCookie(challengeName,cookieOptions)
    res.cookie(sessionName,token,{...cookieOptions,maxAge:email===admin?14400000:86400000}).json({user:{email,admin:email===admin}})
  })
  api.post('/logout',async(req,res)=>{
    await query(req.db,'DELETE FROM om_sessions WHERE digest=?',[digest(cookie(req,sessionName))])
    res.clearCookie(sessionName,cookieOptions).json({ok:true})
  })
  api.post('/portal/upload',(req,res,next)=>{
    if (!req.user?.email) fail(401)
    next()
  },express.json({limit:'1400kb'}))
  customerRoutes(api)
  publicRoutes(api)
  api.use('/admin',(req,res,next)=>{ if (!req.user?.admin) fail(403); next() })
  adminRoutes(api,{address,mailer,env,limit})
  async function auditChange(req,statement,values,action,target) {
    const db=await req.db.getConnection()
    try {
      await db.beginTransaction()
      await query(db,statement,values)
      await query(db,'INSERT INTO om_admin_activity (actor,action,target) VALUES (?,?,?)',[req.user.email,action,target])
      await db.commit()
    } catch(err) { await db.rollback(); throw err } finally { db.release() }
  }
  api.get('/admin/:section',async(req,res)=>{
    const section=req.params.section
    const page=Number(req.query.page||1)
    if (!Number.isInteger(page)||page<1||page>100000) fail(400)
    const lists={
      activity:'SELECT id,actor,action,target,created_at FROM om_admin_activity',
      subscribers:'SELECT email,active,created_at FROM om_subscribers',
      customers:'SELECT email,last_login,created_at FROM om_customers',
      enquiries:'SELECT id,name,email,phone,service,message,handled,created_at FROM om_requests'
    }
    if (!Object.hasOwn(lists,section)) fail(404)
    const rows=(await req.db.query({sql:lists[section]+' ORDER BY created_at DESC,'+(['enquiries','activity'].includes(section)?'id':'email')+' LIMIT 21 OFFSET '+((page-1)*20),dateStrings:true}))[0]
    res.json({rows:rows.slice(0,20),more:rows.length>20})
  })
  api.post('/admin/handled',async(req,res)=>{
    const {id,handled}=req.body
    if (!Number.isSafeInteger(id)||typeof handled!=='boolean') fail(400)
    await auditChange(req,'UPDATE om_requests SET handled=? WHERE id=?',[handled,id],handled?'enquiry_handled':'enquiry_reopened',String(id))
    res.json({ok:true})
  })
  api.post('/admin/unsubscribe',async(req,res)=>{
    const email=address(req.body.email)
    await auditChange(req,'UPDATE om_subscribers SET active=0 WHERE email=?',[email],'subscriber_unsubscribed',email)
    res.json({ok:true})
  })
  api.use((req,res)=>res.status(404).json({ok:false}))
  api.use((err,req,res,_next)=>{
    const status=[400,401,403,404,409,413,415,429,503].includes(err.status)?err.status:503
    if (status===503) console.warn('API unavailable:',err.code || 'Check configuration')
    res.status(status).json({ok:false})
  })
  // Vite fingerprints built assets. Keep HTML and API responses revalidatable.
  app.use('/assets', compression(), express.static(dist + 'assets', {
    immutable: true, maxAge: '1y', dotfiles: 'ignore', index: false
  }))
  const files=express.static(dist,{dotfiles:'ignore',index:false,redirect:false})
  app.use((req,res,next)=>/\.(?:png|webp|jpeg|jpg|svg|ico|woff2?|css|js|gif|mp4)$/i.test(req.path)?files(req,res,next):next())
  seoRoutes(app,dist,database,env)
  app.use((err,req,res,next)=>{
    if (res.headersSent) return next(err)
    const status = [400,403,404,413,416].includes(err.status) ? err.status : 500
    res.set('Cache-Control','no-store').status(status).type('text/plain')
      .send(status === 500 ? 'Service temporarily unavailable' : 'Request unsuccessful')
  })
  return app
}
