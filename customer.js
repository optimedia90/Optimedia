import { validPhone } from './src/contactFields.js'

function requireAccount(req, res, next) {
  if (!req.user?.email) return res.status(401).json({ ok: false })
  next()
}

function profile(data = {}) {
  const { name = '', company = '', phone = '' } = data
  return { name, company, phone }
}

// Read ownership only from the verified session. Never return internal CRM notes.
export function customerRoutes(api) {
  api.get('/dashboard', requireAccount, async (req, res) => {
    const { email, admin } = req.user
    const [rows] = await req.db.execute(
      `SELECT kind, ref, revision, payload FROM om_workspace
       WHERE (kind='customers' AND ref=?)
          OR (kind IN ('projects','invoices') AND JSON_UNQUOTE(JSON_EXTRACT(payload,'$.email'))=?)
       ORDER BY updated_at DESC, ref`, [email, email])
    const account = { email, admin, profile: profile(), revision: 0, projects: [], invoices: [] }
    for (const row of rows) {
      const data = JSON.parse(row.payload)
      if (row.kind === 'customers' && row.ref === email) {
        account.profile = profile(data)
        account.revision = row.revision
      } else if (data.email === email) {
        const { title, status, due, number, client, issued, amount, description } = data
        if (row.kind === 'projects') account.projects.push({ id: row.ref, title, status, due, progress:data.progress, milestones:data.milestones })
        if (row.kind === 'invoices') account.invoices.push({ number, client, email, status, due, issued, amount, description, paidAt:data.paidAt })
      }
    }
    res.json(account)
  })

  api.post('/dashboard/profile', requireAccount, async (req, res) => {
    const { email } = req.user
    const { revision } = req.body
    // Prevent a stale tab from applying edits after a different account signs in.
    if (req.body.email !== email) return res.status(401).json({ ok: false })
    const values = profile(req.body)
    if (!Number.isSafeInteger(revision) || revision < 0 ||
        Object.values(values).some(v => typeof v !== 'string' || v.length > 254 || /[\r\n]/.test(v)) ||
        !validPhone(values.phone)) return res.status(400).json({ ok: false })
    for (const key of Object.keys(values)) values[key] = values[key].trim()
    // Compare and swap the shared CRM record. Leave notes and any future private fields intact.
    const [result] = revision === 0
      ? await req.db.execute("INSERT IGNORE INTO om_workspace(kind,ref,payload) VALUES ('customers',?,?)",
          [email, JSON.stringify({ ...values, notes: '' })])
      : await req.db.execute(
          `UPDATE om_workspace SET payload=JSON_SET(payload,'$.name',?,'$.company',?,'$.phone',?),
           revision=revision+1 WHERE kind='customers' AND ref=? AND revision=?`,
          [values.name, values.company, values.phone, email, revision])
    if (result.affectedRows !== 1) return res.status(409).json({ ok: false })
    res.json({ profile: values, revision: revision + 1 })
  })
}
