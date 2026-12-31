import Portal, { Payments } from './Portal'
import { instagramLink } from './instagram.js'
import { useState, useEffect, useRef } from 'react'
import {
  LayoutDashboard,
  Inbox,
  Users,
  Mail,
  Briefcase,
  Receipt,
  Globe,
  Send,
  FileText,
  RefreshCw,
  LogOut,
  ExternalLink,
  Menu,
  X,
  Plus,
  ArrowUpRight,
  CalendarDays,
  MessageCircle,
  Phone,
  Download,
  Printer,
  Clock,
  ChevronRight,
  Search,
} from 'lucide-react'
import CustomerLogin from './CustomerLogin'
import { api } from './api'
import { compose } from './Content'
import { fields, publicKinds, stages } from './fields'
import './admin.css'

const nav = {
  overview: LayoutDashboard,
  leads: Inbox,
  customers: Users,
  projects: Briefcase,
  invoices: Receipt,
  payments: Receipt,
  files: Download,
  support: MessageCircle,
  banner: Globe,
  subscribers: Mail,
  activity: Clock,
  campaigns: Send,
  templates: FileText,
}
const labels = {
  progress: 'Progress (0–99%, Complete sets 100%, Planned sets 0%)',
  milestones: 'Customer timeline · One per line, e.g. 2027-01-15 Design or [x] 2027-01-10 Brief',
  permalink: 'Instagram post or reel URL',
  overview: 'Overview',
  activity: 'Activity History',
  leads: 'Enquiries',
  banner: 'Home banner',
  featured: 'Service cards',
  seo: 'SEO settings',
  blog: 'Blog posts',
  followUp: 'Follow-up',
  shortDescription: 'Short description',
  amount: 'Amount (INR)',
  created_at: 'Created',
  last_login: 'Last login',
  image: 'Image URL',
  expertise: 'Skills (comma separated)',
  number: 'Invoice number',
}
const label = (k) => labels[k] || k[0].toUpperCase() + k.slice(1)
const money = (n) =>
  Number(n).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })
const india = (d) => d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' })
const today = () => india(new Date())
const date = (s) =>
  s
    ? new Date(s.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—'
const stagesOpen = ['Pending', 'Contacted']
function records(raw) {
  const out = { ...compose(raw.items), mail: raw.mail }
  for (const kind of Object.keys(fields)) {
    if (publicKinds.includes(kind)) continue
    const docs = raw.items.filter((r) => r.kind === kind)
    const map = new Map(docs.map((r) => [r.ref, r]))
    out[kind] = raw[kind]
      ? raw[kind].map((r) => {
          const ref = String(kind === 'leads' ? r.id : r.email),
            doc = map.get(ref)
          return {
            ...r,
            ...(kind === 'leads'
              ? { status: r.handled ? 'Handled' : 'Pending' }
              : {}),
            ...doc?.data,
            ref,
            revision: doc?.revision || 0,
          }
        })
      : docs.map((r) => ({
          ...r.data,
          ref: r.ref,
          revision: r.revision,
          created_at: r.updated_at,
        }))
  }
  out.subscribers = raw.subscribers.map((r) => ({
    ...r,
    ref: r.email,
    status: r.active ? 'Active' : 'Unsubscribed',
  }))
  out.active = out.subscribers.filter((r) => r.active)
  for (const c of out.campaigns) {
    c.stats = Object.fromEntries(
      raw.delivery
        .filter((d) => d.campaign === c.ref)
        .map((d) => [d.state, d.total]),
    )
    c.status = !c.started
      ? 'Draft'
      : c.stats.pending
        ? 'In progress'
        : c.stats.sending
          ? 'Sending'
          : c.stats.failed
            ? 'Review'
            : 'Finished'
  }
  return out
}
function exportRows(kind, rows) {
  const keys = [...new Set(rows.flatMap(Object.keys))].filter(
    (k) => !['ref', 'revision', 'stats'].includes(k),
  )
  const cell = (v) => {
    const s = String(v ?? '')
    return (
      '"' +
      (/^\s*[=+@-]|^[\r\t\n]/.test(s) ? "'" : '') +
      s.replaceAll('"', '""') +
      '"'
    )
  }
  const csv = [keys, ...rows.map((r) => keys.map((k) => r[k]))]
    .map((a) => a.map(cell).join(','))
    .join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }),
  )
  a.download = kind + '-' + today() + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
function Overview({ data, go, edit }) {
  const [series, set] = useState('leads')
  const [year, month] = today().split('-').map(Number)
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 6 + i, 1))
    return {
      month: d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' }),
      count: data[series].filter((r) =>
        r.created_at.startsWith(india(d).slice(0, 7)),
      ).length,
    }
  })
  const peak = Math.max(...months.map((m) => m.count), 1)
  const due = data.leads
    .filter((r) => r.followUp && stagesOpen.includes(r.status))
    .sort((a, b) => a.followUp.localeCompare(b.followUp))
  const pending = data.leads.filter((r) => r.status === 'Pending')
  return (
    <>
      <div className="om-cards">
        {[
          ['leads', 'Total enquiries', data.leads, Inbox],
          ['pending', 'New leads', pending, Clock],
          ['customers', 'Customers', data.customers, Users],
          ['subscribers', 'Active subscribers', data.active, Mail],
        ].map(([k, name, list, Icon]) => (
          <button
            className="om-box"
            key={k}
            onClick={() =>
              go(
                k === 'pending' ? 'leads' : k,
                k === 'pending'
                  ? 'Pending'
                  : k === 'subscribers'
                    ? 'Active'
                    : '',
              )
            }
          >
            <i>
              <Icon />
            </i>
            <ArrowUpRight />
            <strong>{list.length}</strong>
            {name}
          </button>
        ))}
      </div>
      <div className="om-split">
        <section className="om-box">
          <div className="om-row">
            <div>
              <h2>Monthly growth</h2>
              <small>New records · Last 6 months</small>
            </div>
            <select
              aria-label="Chart metric"
              value={series}
              onChange={(e) => set(e.target.value)}
            >
              {['leads', 'customers', 'subscribers'].map((k) => (
                <option key={k} value={k}>
                  {label(k)}
                </option>
              ))}
            </select>
          </div>
          <div className="om-bars">
            {months.map((m) => (
              <div key={m.month}>
                <b>{m.count}</b>
                <i style={{ height: Math.max(2, (m.count / peak) * 132) }} />
                {m.month}
              </div>
            ))}
          </div>
        </section>
        <section className="om-box">
          <div className="om-row">
            <h2>Follow-ups</h2>
            <CalendarDays />
          </div>
          <small>
            {due.filter((r) => r.followUp <= today()).length} due today or
            overdue
          </small>
          <div className="om-due">
            {!due.length && (
              <p>No follow-ups scheduled. Open an enquiry to set a date.</p>
            )}
            {due.map((r) => (
              <button key={r.ref} onClick={() => edit(r, 'leads')}>
                <strong>{r.name}</strong>
                <span
                  style={{
                    color: r.followUp <= today() ? '#b04119' : '#047555',
                  }}
                >
                  {date(r.followUp)}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
      <section className="om-box">
        <div className="om-row">
          <h2>Recent enquiries</h2>
          <button onClick={() => go('leads')}>
            View all <ChevronRight />
          </button>
        </div>
        <Rows kind="leads" list={data.leads.slice(0, 5)} edit={edit} />
      </section>
    </>
  )
}
function Rows({ kind, list, edit }) {
  const cols = {
    leads: ['name', 'service', 'status', 'followUp', 'created_at'],
    customers: ['email', 'company', 'phone', 'last_login'],
    subscribers: ['email', 'status', 'created_at'],
    projects: ['title', 'email', 'status', 'due'],
    invoices: ['number', 'client', 'amount', 'status', 'due'],
    templates: ['title', 'subject'],
    campaigns: ['subject', 'status', 'delivery'],
    team: ['name', 'role'],
    portfolio: ['title', 'category'],
    instagram: ['permalink', 'title'],
    services: ['title', 'slug'],
    blog: ['title', 'author'],
  }[kind] || ['title', 'description']
  if (!list.length) return <p className="om-empty">No matching records</p>
  function cell(r, k) {
    if (k === 'status')
      return (
        <span className="om-badge" data-status={r.status}>
          {r.status}
        </span>
      )
    if (k === 'delivery')
      return (
        Object.entries(r.stats)
          .map(([s, n]) => n + ' ' + s)
          .join(' · ') || '—'
      )
    if (k === 'amount') return money(r.amount)
    if (['created_at', 'last_login', 'due', 'followUp'].includes(k))
      return date(r[k])
    return r[k] || '—'
  }
  return (
    <div className="om-table">
      <table>
        <thead>
          <tr>
            {cols.map((k) => (
              <th key={k}>{label(k)}</th>
            ))}
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.ref}>
              {cols.map((k, i) => (
                <td key={k} data-label={label(k)}>
                  {cell(r, k)}
                  {!i && (
                    <small>
                      {kind === 'leads'
                        ? r.email
                        : kind === 'customers'
                          ? r.name
                          : ''}
                    </small>
                  )}
                </td>
              ))}
              <td>
                <button onClick={() => edit(r, kind)}>
                  {publicKinds.includes(kind) ? 'Edit' : 'Open'}
                  <ChevronRight />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
function Listing({ kind, data, edit, filter }) {
  const [q, search] = useState(''),
    [status, set] = useState(filter),
    [page, turn] = useState(0)
  const list = data[kind].filter(
    (r) =>
      (!status || status === r.status) &&
      Object.values(r).some(
        (v) =>
          typeof v === 'string' &&
          v.toLowerCase().includes(q.toLowerCase().trim()),
      ),
  )
  const options =
    kind === 'leads'
      ? stages
      : [...new Set(data[kind].map((r) => r.status).filter(Boolean))]
  const pos = Math.min(page, Math.max(0, Math.ceil(list.length / 12) - 1))
  return (
    <section className="om-box">
      <div className="om-row">
        <div className="om-actions">
          <label className="om-search">
            <Search />
            <input
              type="search"
              placeholder={'Search ' + label(kind).toLowerCase()}
              value={q}
              onChange={(e) => {
                search(e.target.value)
                turn(0)
              }}
            />
          </label>
          {!!options.length && (
            <select
              aria-label="Filter status"
              value={status}
              onChange={(e) => {
                set(e.target.value)
                turn(0)
              }}
            >
              <option value="">All statuses</option>
              {options.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          )}
        </div>
        <div className="om-actions">
          {!publicKinds.includes(kind) && (
            <button
              disabled={!list.length}
              onClick={() => exportRows(kind, list)}
            >
              <Download />
              CSV
            </button>
          )}
          {!['leads', 'customers', 'subscribers', 'banner', 'seo'].includes(
            kind,
          ) && (
            <button className="om-primary" onClick={() => edit({}, kind)}>
              <Plus />
              Add new
            </button>
          )}
        </div>
      </div>
      <Rows
        kind={kind}
        list={list.slice(pos * 12, pos * 12 + 12)}
        edit={edit}
      />
      <div className="om-row">
        <small>{list.length} records</small>
        {list.length > 12 && (
          <div className="om-actions">
            <button disabled={!pos} onClick={() => turn(pos - 1)}>
              Previous
            </button>
            {pos + 1}
            <button
              disabled={(pos + 1) * 12 >= list.length}
              onClick={() => turn(pos + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
function Invoice({ row: r }) {
  return (
    <article className="om-paper">
      <h2>OptiMedia Solutions</h2>Churu, Rajasthan · +91 90240 40691
      <hr />
      <h1>Invoice #{r.number}</h1>
      <p>
        Issued {date(r.issued)} · Due {date(r.due)}
      </p>
      <p>
        Bill to <strong>{r.client}</strong>
        <br />
        {r.email}
      </p>
      <hr />
      <p>{r.description}</p>
      <hr />
      <h2>
        {money(r.amount)} · {r.status}
      </h2>
    </article>
  )
}
function Editor({
  kind,
  row: r,
  data,
  close,
  edit,
  perform,
  busy,
  error,
  warn,
}) {
  const dialog = useRef()
  const defs = fields[kind] || {}
  const site = publicKinds.includes(kind)
  const [form, change] = useState(() =>
    Object.fromEntries(
      Object.entries(defs).map(([k, t]) => [
        k,
        r[k] ?? (Array.isArray(t) ? t[0] : k === 'issued' ? today() : ''),
      ]),
    ),
  )
  useEffect(() => {
    const d = dialog.current
    d.showModal()
    return () => d.close()
  }, [])
  const [ref] = useState(() => r.ref || crypto.randomUUID()),
    revision = r.revision || 0
  function save(e) {
    e.preventDefault()
    if (kind === 'instagram') {
      const url = instagramLink(form.permalink)
      if (!url) return warn('Paste an Instagram /p/ or /reel/ link from your profile.')
      if (data.instagram.some(x => x.ref !== ref && x.permalink === url))
        return warn('This post or reel is already published.')
    }
    if (
      form.slug &&
      data[kind].some((x) => x.ref !== ref && x.slug === form.slug)
    )
      return warn('Choose a unique slug.')
    perform('save', { kind, ref, revision, data: form })
  }
  const phone = r.phone?.replace(/\D/g, '')
  const number = phone?.length === 10 ? '91' + phone : phone
  const count = r.started ? r.stats.pending || 0 : data.active.length
  const locked = kind === 'campaigns' && r.started
  return (
    <dialog
      ref={dialog}
      aria-label={label(kind)}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <div className="om-row">
        <h2>{label(kind)}</h2>
        <button aria-label="Close" disabled={busy} onClick={close}>
          <X />
        </button>
      </div>
      <form onSubmit={save}>
        <fieldset disabled={busy}>
          {r.email && (
            <div className="om-note">
              <strong>{r.name || r.client}</strong>
              <p>{r.email}</p>
              {kind === 'leads' && (
                <>
                  <p>
                    {r.service} · {date(r.created_at)}
                  </p>
                  <p>{r.message}</p>
                </>
              )}
              {number && (
                <div className="om-actions">
                  <a href={'tel:+' + number}>
                    <Phone />
                    {r.phone}
                  </a>
                  <a
                    href={'https://wa.me/' + number}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle />
                    WhatsApp
                  </a>
                </div>
              )}
            </div>
          )}
          {kind === 'customers' && (
            <div className="om-actions">
              {['projects', 'invoices'].map((k) => (
                <button
                  type="button"
                  key={k}
                  onClick={() => edit({ email: r.email, client: r.name }, k)}
                >
                  <Plus />
                  {label(k)}
                </button>
              ))}
            </div>
          )}
          {kind === 'instagram' ? (
            <small>
              Copy a public post or reel link from @optimediasolustions_churu.
              For manual cards, add an HTTPS cover image. Synced posts and the two original links already have covers. Synced items are managed on Instagram.
            </small>
          ) : site && (
            <small>
              Publishing updates the public site. Use HTTPS links for new
              images.
            </small>
          )}
          {Object.entries(defs).map(([k, t]) => {
            const type = Array.isArray(t) ? 'select' : t.replace('*', '')
            const props = {
              value: form[k],
              name: k,
              disabled: locked || (k==='progress' && ['Complete','Planned'].includes(form.status)),
              required: t.includes('*'),
              maxLength:
                type === 'long' ? 15000 : ['image', 'url'].includes(type) ? 2048 : 254,
              onChange: (e) => change({ ...form, [k]: e.target.value,
                ...(kind==='projects' && k==='status' ? {progress:e.target.value==='Complete'?'100':e.target.value==='Planned'||form.progress==='100'?'0':form.progress} : {}) }),
            }
            return (
              <label key={k}>
                {label(k)}
                {props.required ? ' *' : ''}
                {type === 'long' ? (
                  <textarea rows={k === 'body' ? 8 : 3} {...props} />
                ) : type === 'select' ? (
                  <select {...props}>
                    {t.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    {...props}
                    type={['image', 'slug'].includes(type) ? 'text' : type}
                    list={k === 'email' ? 'om-emails' : undefined}
                    min={
                      k === 'amount'
                        ? '0.01'
                        : k === 'due'
                          ? form.issued
                          : undefined
                    }
                    step={k === 'amount' ? '0.01' : undefined}
                    pattern={
                      k === 'progress' ? (form.status==='Complete'?'100|[0-9]{1,2}':'[0-9]|[1-9][0-9]') : type === 'slug' ? '[a-z0-9]+(-[a-z0-9]+)*' : undefined
                    }
                    placeholder={
                      type === 'slug' ? 'lowercase-words-with-hyphens' : ''
                    }
                  />
                )}
                {type === 'image' &&
                  /^(https:\/\/|\/assets\/)/.test(form[k]) && (
                    <img
                      alt="Preview"
                      src={form[k]}
                      referrerPolicy="no-referrer"
                    />
                  )}
              </label>
            )
          })}
          <datalist id="om-emails">
            {[
              ...new Set(
                [...data.customers, ...data.leads].map((x) => x.email),
              ),
            ].map((email) => (
              <option value={email} key={email} />
            ))}
          </datalist>
          {kind === 'campaigns' && (
            <div className="om-note">
              {count} {r.started ? 'pending' : 'active subscribers'} · Sends up
              to 10 per batch. Unsubscribe link included. Only send to
              consenting recipients. {!data.mail && 'Mail is unavailable.'}
              {r.started && (
                <p>
                  {Object.entries(r.stats)
                    .map(([k, n]) => n + ' ' + k)
                    .join(' · ')}
                </p>
              )}
              {r.ref && count > 0 && (
                <button
                  type="button"
                  disabled={
                    !data.mail ||
                    r.subject !== form.subject ||
                    r.body !== form.body
                  }
                  onClick={() => {
                    if (
                      confirm(
                        'Send “' +
                          r.subject +
                          '” to up to ' +
                          Math.min(10, count) +
                          ' opted-in recipients now? This locks the campaign.',
                      )
                    )
                      perform('campaign', {
                        ref,
                        revision,
                        count,
                        confirm: 'SEND',
                      })
                  }}
                >
                  <Send />
                  Send batch
                </button>
              )}
            </div>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="om-actions">
            {kind === 'subscribers' ? (
              r.active ? (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm('Unsubscribe ' + r.email + '?'))
                      perform('unsubscribe', { email: r.email })
                  }}
                >
                  Unsubscribe
                </button>
              ) : (
                'Unsubscribed'
              )
            ) : (
              !locked && (
                <button className="om-primary">
                  {busy
                    ? 'Saving…'
                    : site
                      ? 'Publish'
                      : kind === 'campaigns'
                        ? 'Save draft'
                        : 'Save changes'}
                </button>
              )
            )}
            {kind === 'templates' && (
              <button
                type="button"
                onClick={() =>
                  edit({ subject: form.subject, body: form.body }, 'campaigns')
                }
              >
                Use in campaign
              </button>
            )}
            {kind === 'invoices' && r.ref && (
              <><button type="button" onClick={async()=>{
                try { await (await import('./invoicePdf')).downloadInvoice(r) }
                catch {warn('Could not create the PDF.')}
              }}>Download PDF</button>
              <button type="button" onClick={() => window.print()}>
                <Printer />
                Print saved invoice
              </button></>
            )}
            {site && r.ref && !['banner', 'seo'].includes(kind) && (
              <button
                type="button"
                className="om-danger"
                onClick={() => {
                  if (confirm('Remove this item from the public website?'))
                    perform('save', { kind, ref, revision, remove: true })
                }}
              >
                Remove
              </button>
            )}
          </div>
        </fieldset>
      </form>
      {kind === 'invoices' && r.ref && <Invoice row={r} />}
    </dialog>
  )
}
function ActivityHistory(){
  const [page,setPage]=useState(1), [data,setData]=useState(null), [error,setError]=useState('')
  useEffect(()=>{
    let active=true
    setData(null);setError('')
    api('admin/activity?page='+page).then(d=>{if(active)setData(d)}).catch(()=>{if(active)setError('Could not load activity history. Sign in again or retry.')})
    return ()=>{active=false}
  },[page])
  const names={enquiry_handled:'Enquiry marked handled',enquiry_reopened:'Enquiry reopened',subscriber_unsubscribed:'Subscriber unsubscribed'}
  return <section>{error?<p role="alert">{error}</p>:!data?<p>Loading activity…</p>:<>
    {!data.rows.length&&<p>No activity recorded yet.</p>}
    {data.rows.map(r=><article key={r.id} className="rounded-lg border p-4 mb-3 break-words"><strong>{names[r.action]||r.action}</strong><p>Admin: {r.actor}</p><p>Target: {r.target}</p><small>{r.created_at}</small></article>)}
    <div className="om-actions"><button disabled={page===1} onClick={()=>setPage(p=>p-1)}>Previous</button><span>Page {page}</span><button disabled={!data.more} onClick={()=>setPage(p=>p+1)}>Next</button></div>
  </>}</section>
}
export default function Admin() {
  const [kind, set] = useState(()=>{
    const tab = new URLSearchParams(location.search).get('section')
    return ['projects','invoices','files','support'].includes(tab) ? tab : 'overview'
  }),
    [filter, select] = useState(''),
    [data, show] = useState(null),
    [modal, open] = useState(null),
    [error, warn] = useState(''),
    [busy, wait] = useState(false),
    [menu, toggle] = useState(false),
    [login, restrict] = useState(false)
  const seq = useRef(0)
  function failure(e) {
    if (e.status === 403) {
      show(null)
      open(null)
      restrict(true)
      return
    }
    warn(
      {
        400: 'Check the fields and image URLs.',
        409: 'Data changed or identifier already used. Close, refresh and check for duplicates.',
        413: 'Text is too long. Shorten it and retry.',
        429: 'Limit reached. Please try again later.',
      }[e.status] || 'Could not confirm the result. Refresh before retrying.',
    )
  }
  async function refresh() {
    const id = ++seq.current
    try {
      const res = await api('admin/workspace')
      if (id === seq.current) {
        show(records(res))
        warn('')
      }
    } catch (e) {
      if (id === seq.current) {
        show(null)
        failure(e)
      }
    }
  }
  useEffect(() => {
    refresh()
    const recheck = () => {
      if (!document.hidden) refresh()
    }
    document.addEventListener('visibilitychange', recheck)
    window.addEventListener('pageshow', recheck)
    return () => {
      document.removeEventListener('visibilitychange', recheck)
      window.removeEventListener('pageshow', recheck)
    }
  }, [])
  function go(k, f = '') {
    set(k)
    select(f)
    toggle(false)
    warn('')
    window.scrollTo(0, 0)
  }
  function edit(row, k) {
    warn('')
    open({ row, kind: k })
  }
  async function perform(path, body) {
    wait(true)
    warn('')
    try {
      if (path === 'logout') {
        await api('logout', {})
        location.replace('/')
        return
      }
      await api('admin/' + path, body)
      if (modal.kind !== kind && kind !== 'overview') go(modal.kind)
      open(null)
      await refresh()
    } catch (e) {
      failure(e)
    } finally {
      wait(false)
    }
  }
  const site = publicKinds.includes(kind)
  if (login)
    return (
      <main className="min-h-screen flex flex-col gap-6 items-center justify-center bg-emerald-50 text-blue-950">
        <h1 className="text-2xl font-bold">OptiMedia admin</h1>
        <p>Sign in with the designated admin email.</p>
        <CustomerLogin />
        <a href="/">Back to website</a>
      </main>
    )
  return (
    <div className="om">
      {menu && (
        <button
          aria-label="Dismiss menu"
          className="om-shade"
          onClick={() => toggle(false)}
        />
      )}
      <aside data-show={menu}>
        <div className="om-brand">
          <img src="/optimedia_logo.jpeg" alt="" />
          <div>
            OPTIMEDIA<small>SOLUTIONS</small>
          </div>
        </div>
        {Object.entries(nav).map(([k, Icon]) => (
          <div key={k}>
            {['overview', 'banner'].includes(k) && (
              <small>{k === 'overview' ? 'Workspace' : 'Marketing'}</small>
            )}
            <button
              aria-current={
                kind === k || (site && k === 'banner') ? 'page' : undefined
              }
              onClick={() => go(k)}
            >
              <Icon />
              {k === 'banner' ? 'Website' : label(k)}
            </button>
          </div>
        ))}
        <footer>
          <a href="/" target="_blank" rel="noreferrer">
            <ExternalLink />
            View website
          </a>
          <button disabled={busy} onClick={() => perform('logout')}>
            <LogOut />
            Sign out
          </button>
        </footer>
      </aside>
      <main>
        <header className="om-row">
          <div className="om-actions">
            <button
              className="om-menu"
              aria-label="Open menu"
              onClick={() => toggle(true)}
            >
              <Menu />
            </button>
            <h1>{site ? 'Website' : label(kind)}</h1>
          </div>
          <div className="om-actions">
            <small>{date(today())}</small>
            <button disabled={busy} onClick={refresh} aria-label="Refresh">
              <RefreshCw />
            </button>
          </div>
        </header>
        {error && !modal && <p role="alert">{error}</p>}
        {site && (
          <div className="om-actions om-tabs">
            {publicKinds.map((k) => (
              <button
                key={k}
                className={kind === k ? 'om-primary' : ''}
                onClick={() => go(k)}
              >
                {label(k)}
              </button>
            ))}
          </div>
        )}
        {data ? (
          ['files','support'].includes(kind) ? <Portal key={kind+seq.current} staff section={kind} projects={data.projects}/> :
          kind==='payments' ? <Payments invoices={data.invoices}/> :
          kind === 'activity' ? <ActivityHistory key={seq.current}/> : kind === 'overview' ? (
            <Overview {...{ data, go, edit }} />
          ) : (
            <Listing key={kind} {...{ kind, data, edit, filter }} />
          )
        ) : (
          !error && 'Loading records…'
        )}
        {modal && data && (
          <Editor
            key={'edit-' + modal.kind}
            {...modal}
            {...{ data, edit, perform, busy, error, warn }}
            close={() => {
              open(null)
              warn('')
            }}
          />
        )}
      </main>
    </div>
  )
}

