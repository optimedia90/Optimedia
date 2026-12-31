import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import { customerRoutes } from '../customer.js'

async function run(t, email, execute) {
  const app = express()
  app.use(express.json())
  app.use((req, res, next) => {
    req.db = { execute }
    if (email) req.user = { email, admin: false }
    next()
  })
  customerRoutes(app)
  const server = app.listen(0,'127.0.0.1')
  await new Promise(resolve => server.once('listening',resolve))
  t.after(() => server.close())
  return body => fetch('http://127.0.0.1:'+server.address().port+'/dashboard'+(body?'/profile':''),body && {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  })
}

const email = 'customer@example.com'
test('signed-out requests cannot read dashboard or write a profile',async t=>{
  const request = await run(t,null,()=>assert.fail())
  assert.equal((await request()).status,401)
  assert.equal((await request({email})).status,401)
})

test('only the session owner sees their records and no staff notes',async t=>{
  const record = (kind,ref,data)=>({kind,ref,revision:3,payload:JSON.stringify(data)})
  const request = await run(t,email,async (sql,args)=>{
    assert.deepEqual(args,[email,email])
    return [[record('customers',email,{name:'Client',notes:'private'}),
      record('projects','p1',{title:'Website',email,notes:'private'}),
      record('invoices','i1',{number:'A1',email,amount:'1250'}),
      record('invoices','i2',{number:'private',email:'another@example.com'}),
      record('projects','p2',{title:'private',email:'another@example.com'})]]
  })
  const data = await (await request()).json()
  assert.equal(data.profile.name,'Client')
  assert.deepEqual(data.projects,[{title:'Website',id:'p1'}])
  assert.deepEqual(data.invoices,[{number:'A1',email,amount:'1250'}])
  assert.ok(!JSON.stringify(data).includes('private'))
})

test('profile changes respect account switches, validation and concurrent staff edits',async t=>{
  const request = await run(t,email,async (sql,args)=>{
    assert.deepEqual(args,['Client','','',email,1])
    return [{affectedRows:0}]
  })
  assert.equal((await request({email:'other@example.com',revision:1})).status,401)
  assert.equal((await request({email,revision:1,phone:'invalid'})).status,400)
  assert.equal((await request({email,revision:1,name:'Client',notes:'ignored'})).status,409)
})
