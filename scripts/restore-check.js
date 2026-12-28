import mysql from 'mysql2/promise'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'

const source=process.env.RESTORE_SOURCE_URL
const target=process.env.RESTORE_TARGET_URL
assert.ok(source && target,'Set RESTORE_SOURCE_URL and RESTORE_TARGET_URL')
const a=new URL(source), b=new URL(target)
assert.ok(b.pathname.endsWith('_restore_test'),'Target must end in _restore_test')
assert.notEqual(a.pathname,b.pathname,'Use a different database name')
assert.ok(a.protocol==='mysql:' && b.protocol==='mysql:','MySQL URLs required')
const tables=['om_subscribers','om_customers','om_requests','om_admin_activity']
const src=await mysql.createConnection(source)
let dst
try {
  dst=await mysql.createConnection(target)
  const [existing]=await dst.query('SHOW TABLES')
  assert.equal(existing.length,0,'Restore target must be empty; no existing tables will be overwritten')
  for(const s of (await readFile(new URL('../schema.sql',import.meta.url),'utf8')).split(';').filter(x=>x.trim())) await dst.query(s)
  await src.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ')
  await src.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY')
  await dst.beginTransaction()
  const checksum=rows=>createHash('sha256').update(JSON.stringify(rows)).digest('hex')
  for(const table of tables){
    const order=table==='om_subscribers'||table==='om_customers'?'email':'id'
    const [rows]=await src.query('SELECT * FROM '+table+' ORDER BY '+order)
    for(const row of rows) await dst.query('INSERT INTO '+table+' SET ?',row)
    const [restored]=await dst.query('SELECT * FROM '+table+' ORDER BY '+order)
    assert.equal(restored.length,rows.length,table+' row count mismatch')
    assert.equal(checksum(restored),checksum(rows),table+' checksum mismatch')
    console.log(table+': '+rows.length+' rows verified')
  }
  await dst.commit()
  await src.rollback()
  console.log('Logical copy verified. This does not validate a Hostinger backup archive.')
} catch(err) {
  if(dst) await dst.rollback()
  throw err
} finally {
  await src.end()
  if(dst) await dst.end()
}
