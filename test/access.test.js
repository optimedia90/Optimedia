import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createApp } from '../api.js'

test('Visitors and signed-in customers cannot read or update admin data', async t => {
  const db = {
    async execute(sql) {
      if (sql.includes('FROM om_sessions')) return [[{email:'customer@example.org'}]]
      if (sql.includes('om_limits')) return [[{hits:1}]]
      throw new Error('Unexpected data access')
    },
    async query(sql) { assert.match(sql, /^DELETE FROM om_/) }
  }
  const server = createApp(async()=>db,null,{ADMIN_EMAIL:'owner@example.org'}).listen(0,'127.0.0.1')
  t.after(()=>server.close())
  await once(server,'listening')
  const base = 'http://127.0.0.1:' + server.address().port + '/api/'
  for (const cookie of ['', '__Host-omSession=' + 'a'.repeat(64)]) {
    const headers = {cookie,'X-Optimedia':'1','Content-Type':'application/json'}
    const me = await (await fetch(base+'me',{headers})).json()
    assert.deepEqual(me.user,cookie ? {email:'customer@example.org',admin:false} : null)
    for (const path of ['workspace','customers','subscribers','enquiries','save','campaign','handled','unsubscribe']) {
      const write = ['save','campaign','handled','unsubscribe'].includes(path)
      const res = await fetch(base+'admin/'+path,{headers,...(write ? {method:'POST',body:'{}'}:{})})
      assert.equal(res.status,403,path)
    }
  }
})
