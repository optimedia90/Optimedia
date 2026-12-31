import { randomUUID } from 'node:crypto'
import validator from 'validator'

function requireValid(condition, status = 400) {
  if (!condition) throw Object.assign(new Error('Invalid portal request'), {status})
}
const now = () => new Date().toISOString()
const clean = (value, max) => {
  requireValid(typeof value === 'string' && value.trim() && value.length <= max)
  return value.trim()
}

export function projectDetails(doc) {
  const lines = doc.milestones.split(/\r?\n/).filter(line => line.trim())
  requireValid(lines.length <= 40)
  for (const line of lines) {
    const match = line.match(/^(?:\[x\] )?(\d{4}-\d\d-\d\d) (.{1,160})$/)
    requireValid(match && match[2].trim() && validator.isDate(match[1], {format:'YYYY-MM-DD', strictMode:true}))
  }
  requireValid(/^(?:100|[1-9]?\d)?$/.test(doc.progress))
  doc.progress = doc.status === 'Complete' ? '100' : doc.status === 'Planned' ? '0' : doc.progress
  requireValid(doc.status === 'Complete' || doc.progress !== '100')
}

export function notifyPortal({env,mailer}, to, section) {
  if (env.PORTAL_NOTIFICATIONS !== 'true' || !mailer || !to) return
  Promise.resolve().then(() => mailer.sendMail({
    from:env.SMTP_USER, to, subject:'OptiMedia Solutions | '+section+' update',
    text:'There is an update in '+section+'. Sign in to your OptiMedia account to review it.'
  })).catch(() => console.warn('Portal email delivery failed for '+section))
}

export function recordUpdate(kind, doc, previous) {
  if (kind !== 'projects' && kind !== 'invoices') return false
  if (kind === 'invoices' && doc.status === 'Paid') {
    doc.paidAt = previous?.status === 'Paid' ? previous.paidAt : now()
  }
  const visible = item => JSON.stringify(item,Object.keys(item).filter(key=>key!=='notes').sort())
  return !previous || visible(previous) !== visible(doc)
}

const fileTypes = {
  pdf:'255044462d', png:'89504e470d0a1a0a', jpg:'ffd8ff', jpeg:'ffd8ff'
}
const read = async (db,sql,args) => (await db.execute(sql,args))[0]
const insert = (db,kind,id,data) => read(db,'INSERT INTO om_workspace(kind,ref,payload) VALUES (?,?,?)',[kind,id,JSON.stringify(data)])
const unpack = row => ({...JSON.parse(row.payload),id:row.ref,revision:row.revision})

export function portalRoutes(api, settings, transaction) {
  const {limit,env} = settings
  const staff = env.ADMIN_EMAIL?.trim().toLowerCase()
  const owner = (req,doc) => req.user.admin || doc.email === req.user.email
  const get = async (req,db,kind,id,lock=false) => {
    requireValid(typeof id === 'string' && /^[\w-]{1,64}$/.test(id))
    const [row] = await read(db,'SELECT ref,payload,revision FROM om_workspace WHERE kind=? AND ref=?'+(lock?' FOR UPDATE':''),[kind,id])
    requireValid(row && owner(req,unpack(row)),404)
    return unpack(row)
  }
  api.use('/portal',(req,res,next)=>{
    requireValid(req.user?.email,401)
    if (req.method === 'POST') requireValid(req.body?.actor === req.user.email,401)
    next()
  })
  api.get('/portal',async(req,res)=>{
    const records = await read(req.db,`SELECT kind,ref,payload,revision FROM om_workspace
      WHERE kind IN ('ticket','file')`+(req.user.admin?'':" AND JSON_UNQUOTE(JSON_EXTRACT(payload,'$.email'))=?")+
      ' ORDER BY updated_at DESC',req.user.admin?[]:[req.user.email])
    const list = kind => records.filter(r=>r.kind===kind).map(unpack).filter(doc=>owner(req,doc))
    res.json({actor:req.user.email,staff:req.user.admin,tickets:list('ticket'),files:list('file')})
  })
  api.post('/portal/ticket',async(req,res)=>{
    const {id,revision,subject,message,closed} = req.body
    await limit(req.db,'ticket:'+req.user.email,30,3600)
    const post = {text:clean(message,2000),staff:req.user.admin,at:now()}
    let email = req.user.email
    if (!id) {
      requireValid(!req.user.admin)
      await insert(req.db,'ticket',randomUUID(),{email,subject:clean(subject,120),messages:[post],closed:false})
    } else {
      const ticket = await get(req,req.db,'ticket',id)
      requireValid(revision === ticket.revision && (!ticket.closed || req.user.admin) && ticket.messages.length < 100,409)
      email = ticket.email
      const result = await read(req.db,"UPDATE om_workspace SET payload=?, revision=revision+1 WHERE kind='ticket' AND ref=? AND revision=?",
        [JSON.stringify({email,subject:ticket.subject,messages:[...ticket.messages,post],closed:req.user.admin && closed===true}),id,revision])
      requireValid(result.affectedRows===1,409)
    }
    notifyPortal(settings,req.user.admin?email:staff,'Support')
    res.json({ok:true})
  })
  api.post('/portal/upload',async(req,res)=>{
    const {project,name,content} = req.body
    await limit(req.db,'files:'+req.user.email,30,3600)
    requireValid(typeof name==='string' && /^[\p{L}\p{N} _().-]{1,120}\.(pdf|png|jpe?g)$/iu.test(name))
    const signature = fileTypes[name.split('.').pop().toLowerCase()]
    requireValid(typeof content==='string')
    const bytes = Buffer.from(content,'base64')
    requireValid(bytes.length<=1048576 && bytes.toString('base64')===content && bytes.subarray(0,8).toString('hex').startsWith(signature))
    const email = await transaction(req.db,async db=>{
      const item = await get(req,db,'projects',project,true)
      requireValid(req.body.email===item.email,409)
      const [count] = await read(db,"SELECT COUNT(*) AS n FROM om_workspace WHERE kind='file' AND JSON_UNQUOTE(JSON_EXTRACT(payload,'$.project'))=?",[item.id])
      requireValid(count.n<20,409)
      const id=randomUUID()
      await insert(db,'file',id,{project:item.id,email:item.email,name,size:bytes.length,staff:req.user.admin,at:now()})
      await insert(db,'binary',id,{content})
      return item.email
    })
    notifyPortal(settings,req.user.admin?email:staff,'Project files')
    res.json({ok:true})
  })
  api.get('/portal/download/:id',async(req,res)=>{
    requireValid(req.get('X-Portal-Actor')===req.user.email,401)
    const file=await get(req,req.db,'file',req.params.id)
    const [row]=await read(req.db,"SELECT payload FROM om_workspace WHERE kind='binary' AND ref=?",[file.id])
    requireValid(row,404)
    res.attachment(file.name).type('application/octet-stream').send(Buffer.from(JSON.parse(row.payload).content,'base64'))
  })
  api.post('/portal/remove',async(req,res)=>{
    await transaction(req.db,async db=>{
      const file=await get(req,db,'file',req.body.id,true)
      requireValid(req.user.admin || !file.staff,403)
      await read(db,"DELETE FROM om_workspace WHERE kind IN ('file','binary') AND ref=?",[file.id])
    })
    res.json({ok:true})
  })
}
