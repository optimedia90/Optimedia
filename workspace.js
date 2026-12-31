import { portalRoutes, notifyPortal, projectDetails, recordUpdate } from './portal.js'
import { instagramLink } from './src/instagram.js'
import { randomBytes } from 'node:crypto'
import validator from 'validator'
import { fields, publicKinds } from './src/fields.js'
const publicList = publicKinds.map(() => '?').join(',')
const token = () => randomBytes(32).toString('hex')
const validRef = /^[a-zA-Z0-9_-]{1,64}$/
const decode = (row) => ({
  ...row,
  data: JSON.parse(row.payload),
  payload: undefined,
})
function check(ok, status = 400) {
  if (!ok) throw Object.assign(new Error('Invalid operation'), { status })
}
async function transaction(pool, fn) {
  const db = await pool.getConnection()
  try {
    await db.beginTransaction()
    const value = await fn(db)
    await db.commit()
    return value
  } catch (e) {
    await db.rollback()
    if (e.code === 'ER_DUP_ENTRY') check(false, 409)
    throw e
  } finally {
    db.release()
  }
}
const rows = async (db, sql, args = []) =>
  (await db.query({ sql, dateStrings: true }, args))[0]
function clean(kind, raw, address) {
  check(raw && typeof raw === 'object')
  const result = {}
  for (const [key, type] of Object.entries(fields[kind])) {
    const value = raw[key] ?? ''
    check(typeof value === 'string')
    const v = key === 'permalink' ? instagramLink(value) : value.trim()
    if (Array.isArray(type)) check(type.includes(v))
    else {
      check(!type.endsWith('*') || v)
      check(
        v.length <=
          (type.startsWith('long')
            ? 15000
            : type.startsWith('image')
              ? 2048
              : 254),
      )
      if (!type.startsWith('long')) check(!/[\r\n]/.test(v))
      if (type.startsWith('date') && v)
        check(validator.isDate(v, { format: 'YYYY-MM-DD', strictMode: true }))
      if (type.startsWith('email')) {
        result[key] = address(v)
        continue
      }
      if (type.startsWith('number'))
        check(/^\d{1,10}(\.\d{1,2})?$/.test(v) && Number(v) > 0)
      if (type.startsWith('slug')) check(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v))
      if (type.startsWith('image') && v)
        check(
          /^\/assets\/[\w.-]+$/.test(v) ||
            validator.isURL(v, {
              protocols: ['https'],
              require_protocol: true,
              disallow_auth: true,
            }),
        )
    }
    result[key] = v
  }
  if (kind === 'projects') projectDetails(result)
  if (kind === 'invoices') check(!result.due || result.due >= result.issued)
  return result
}
export function publicRoutes(api) {
  api.get('/site', async (req, res) => {
    const items = await rows(
      req.db,
      'SELECT kind,ref,payload,revision FROM om_workspace WHERE kind IN (' +
        publicList +
        ') ORDER BY updated_at DESC',
      publicKinds,
    )
    res.json({ items: items.map(decode) })
  })
  api.post('/optout', async (req, res) => {
    const { key } = req.body
    check(typeof key === 'string' && /^[a-f0-9]{64}$/.test(key))
    await rows(
      req.db,
      'UPDATE om_subscribers s JOIN om_delivery d ON d.email=s.email SET s.active=0 WHERE d.token=?',
      [key],
    )
    res.json({ ok: true })
  })
}
export function adminRoutes(api, { address, mailer, env, limit }) {
  const settings = {mailer,env,limit}
  portalRoutes(api,settings,transaction)
  api.get('/admin/workspace', async (req, res) => {
    const db = req.db
    const [leads, customers, subscribers, items, delivery] = await Promise.all([
      rows(db, 'SELECT * FROM om_requests ORDER BY id DESC'),
      rows(
        db,
        'SELECT email,created_at,last_login FROM om_customers ORDER BY created_at DESC',
      ),
      rows(
        db,
        'SELECT email,active,created_at FROM om_subscribers ORDER BY created_at DESC',
      ),
      rows(
        db,
        'SELECT kind,ref,payload,revision,updated_at FROM om_workspace WHERE kind NOT IN (\'binary\',\'file\',\'ticket\') ORDER BY updated_at DESC',
      ),
      rows(
        db,
        'SELECT campaign,state,COUNT(*) AS total FROM om_delivery GROUP BY campaign,state',
      ),
    ])
    res.json({
      leads,
      customers,
      subscribers,
      items: items.map(decode),
      delivery,
      mail: Boolean(mailer),
    })
  })
  api.post('/admin/save', async (req, res) => {
    const { kind, ref, data, revision, remove = false } = req.body
    check(
      Object.hasOwn(fields, kind) &&
        typeof kind === 'string' &&
        typeof ref === 'string' &&
        typeof remove === 'boolean',
    )
    check(kind === 'customers' ? address(ref) === ref : validRef.test(ref))
    check(Number.isSafeInteger(revision) && revision >= 0)
    if (['banner', 'seo'].includes(kind)) check(ref === 'home' && !remove)
    if (remove) check(publicKinds.includes(kind))
    const doc = remove ? { removed: true } : clean(kind, data, address)
    const changed = await transaction(req.db, async (db) => {
      const [existing] = await rows(
        db,
        'SELECT revision,payload FROM om_workspace WHERE kind=? AND ref=? FOR UPDATE',
        [kind, ref],
      )
      check((existing?.revision ?? 0) === revision, 409)
      const previous = existing ? JSON.parse(existing.payload) : null
      if (kind === 'projects' && previous && previous.email !== doc.email) {
        const files = await rows(db,"SELECT ref FROM om_workspace WHERE kind='file' AND JSON_UNQUOTE(JSON_EXTRACT(payload,'$.project'))=?",[ref])
        check(!files.length,409)
      }
      const notify = recordUpdate(kind,doc,previous)
      if (kind === 'leads') {
        check(
          /^\d+$/.test(ref) &&
            (await rows(db, 'SELECT id FROM om_requests WHERE id=?', [ref]))
              .length,
        )
        await rows(db, 'UPDATE om_requests SET handled=? WHERE id=?', [
          ['Converted', 'Rejected', 'Handled'].includes(doc.status),
          ref,
        ])
        await rows(db, 'INSERT INTO om_admin_activity (actor,action,target) VALUES (?,?,?)', [req.user.email, 'enquiry_saved', ref])
      }
      if (kind === 'customers')
        check(
          (
            await rows(db, 'SELECT email FROM om_customers WHERE email=?', [
              ref,
            ])
          ).length,
        )
      if (kind === 'campaigns')
        check(!existing || !JSON.parse(existing.payload).started, 409)
      if (kind === 'blog' && !remove)
        doc.published = existing
          ? JSON.parse(existing.payload).published
          : new Date().toISOString().slice(0, 10)
      if (kind === 'invoices' || doc.slug || doc.permalink) {
        const unique = doc.permalink ? 'permalink' : doc.slug ? 'slug' : 'number'
        const others = await rows(
          db,
          'SELECT payload FROM om_workspace WHERE kind=? AND ref<>? FOR UPDATE',
          [kind, ref],
        )
        check(
          !others.some((o) => JSON.parse(o.payload)[unique] === doc[unique]),
          409,
        )
      }
      if (existing)
        await rows(
          db,
          'UPDATE om_workspace SET payload=?, revision=revision+1 WHERE kind=? AND ref=?',
          [JSON.stringify(doc), kind, ref],
        )
      else
        await rows(
          db,
          'INSERT INTO om_workspace(kind,ref,payload) VALUES (?,?,?)',
          [kind, ref, JSON.stringify(doc)],
        )
      return notify
    })
    if (changed) notifyPortal(settings,doc.email,kind==='projects'?'Projects':'Invoices')
    res.json({ ok: true })
  })
  // Explicit, bounded batches. Never automatically retry an uncertain SMTP delivery.
  api.post('/admin/campaign', async (req, res) => {
    const { ref, revision, confirm } = req.body
    check(mailer, 503)
    check(typeof ref === 'string' && validRef.test(ref) && confirm === 'SEND')
    await limit(req.db, 'campaign-batch', 12, 3600)
    const origin = new URL(
      env.SITE_URL || 'https://snow-otter-596488.hostingersite.com',
    )
    check(origin.protocol === 'https:', 503)
    const { batch, doc } = await transaction(req.db, async (db) => {
      const [record] = await rows(
        db,
        "SELECT payload,revision FROM om_workspace WHERE kind='campaigns' AND ref=? FOR UPDATE",
        [ref],
      )
      check(record && record.revision === revision, 409)
      const doc = JSON.parse(record.payload)
      if (!doc.started) {
        const audience = await rows(
          db,
          'SELECT email FROM om_subscribers WHERE active=1',
        )
        check(audience.length && audience.length === req.body.count, 409)
        await db.query(
          'INSERT INTO om_delivery(campaign,email,token) VALUES ?',
          [audience.map((a) => [ref, a.email, token()])],
        )
        doc.started = true
      }
      await rows(
        db,
        "UPDATE om_workspace SET payload=?,revision=revision+1 WHERE kind='campaigns' AND ref=?",
        [JSON.stringify(doc), ref],
      )
      const batch = await rows(
        db,
        "SELECT email,token FROM om_delivery WHERE campaign=? AND state='pending' ORDER BY email LIMIT 10 FOR UPDATE",
        [ref],
      )
      check(batch.length, 409)
      for (const r of batch)
        await rows(db, "UPDATE om_delivery SET state='sending' WHERE token=?", [
          r.token,
        ])
      return { batch, doc }
    })
    await Promise.all(
      batch.map(async (r) => {
        let state = 'skipped'
        if (
          (
            await rows(
              req.db,
              'SELECT email FROM om_subscribers WHERE email=? AND active=1',
              [r.email],
            )
          ).length
        ) {
          const url = origin.origin + '/unsubscribe#' + r.token
          try {
            await mailer.sendMail({
              from: env.SMTP_USER,
              to: r.email,
              subject: doc.subject,
              text:
                doc.body +
                '\n\nOptiMedia Solutions • Churu, Rajasthan\nUnsubscribe: ' +
                url,
              list: { unsubscribe: { url } },
            })
            state = 'sent'
          } catch {
            state = 'failed'
          }
        }
        await rows(req.db, 'UPDATE om_delivery SET state=? WHERE token=?', [
          state,
          r.token,
        ])
      }),
    )
    res.json({ ok: true })
  })
}

