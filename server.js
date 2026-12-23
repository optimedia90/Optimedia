import mysql from 'mysql2/promise'
import nodemailer from 'nodemailer'
import { readFile } from 'node:fs/promises'
import { createApp } from './api.js'

const env = process.env
const pool = env.DATABASE_URL ? mysql.createPool(env.DATABASE_URL)
  : env.DB_NAME && env.DB_USER && env.DB_PASSWORD ? mysql.createPool({
      host: env.DB_HOST || '127.0.0.1', port: Number(env.DB_PORT || 3306),
      user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME, connectionLimit: 5
    }) : null
const user = env.SMTP_USER?.trim()
const gmail = /^[^@\s]+@gmail\.com$/i.test(user || '')
// Google displays app passwords in groups. Preserve spaces for Hostinger accounts.
const pass = gmail ? env.SMTP_PASS?.replace(/\s/g, '') : env.SMTP_PASS
const mail = user && pass ? nodemailer.createTransport({
  host: gmail ? 'smtp.gmail.com' : 'smtp.hostinger.com', port:465, secure:true,
  auth:{user, pass},
  connectionTimeout:10000, socketTimeout:15000, greetingTimeout:10000,
  disableFileAccess:true, disableUrlAccess:true
}) : null

let ready
async function connect() {
  if (!pool) throw new Error('Database not configured')
  const sql = await readFile(new URL('./schema.sql',import.meta.url),'utf8')
  for (const statement of sql.split(';').map(s=>s.trim()).filter(Boolean))
    await pool.query(statement)
  return pool
}
function database() {
  ready ??= connect().catch(err=>{ ready = null; throw err })
  return ready
}
const app = createApp(database,mail,{...env, SMTP_USER:user})
app.listen(Number(env.PORT || 3000),'0.0.0.0',()=>console.log('OptiMedia server started'))
