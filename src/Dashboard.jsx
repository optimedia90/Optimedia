import { useEffect, useState } from 'react'
import Portal, { Timeline, Payments } from './Portal'
import { Files, MessageCircle, Wallet, FolderOpen, FileText, UserRound, Download, LogOut, ArrowUpRight } from 'lucide-react'
import CustomerLogin from './CustomerLogin'
import { api } from './api'
import { validPhone } from './contactFields'

const money = value => Number(value).toLocaleString('en-IN', {style:'currency', currency:'INR'})
const date = value => value ? new Date(value + 'T00:00:00').toLocaleDateString('en-IN',
  {day:'numeric',month:'short',year:'numeric'}) : 'Not set'
const primary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-[#031660] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-60'
const card = 'rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm'
const tabs = [['Projects', FolderOpen], ['Invoices', FileText], ['Payments', Wallet], ['Files', Files], ['Support', MessageCircle], ['Profile', UserRound]]

function Badge({ status }) {
  const color = ['Paid','Complete'].includes(status) ? 'bg-emerald-50 text-emerald-800'
    : ['Unpaid','On hold'].includes(status) ? 'bg-amber-50 text-amber-900' : 'bg-blue-50 text-blue-900'
  return <span className={'inline-block rounded-full px-3 py-1 text-xs font-bold '+color}>{status}</span>
}

function Profile({ account, update, expired }) {
  const [form, setForm] = useState(account.profile)
  const [message, notify] = useState('')
  const [busy, wait] = useState(false)
  async function submit(e) {
    e.preventDefault()
    if (!validPhone(form.phone)) return notify('Enter a valid phone number or leave it blank.')
    wait(true)
    notify('')
    try {
      const saved = await api('dashboard/profile', { ...form, email: account.email, revision: account.revision })
      update({ ...account, ...saved })
      setForm(saved.profile)
      notify('Profile saved.')
    } catch (err) {
      if (err.status === 401) return expired()
      notify(err.status === 409 ? 'Your profile changed elsewhere. Refresh this page before editing again.'
        : 'Could not save your profile. Please try again.')
    } finally { wait(false) }
  }
  return <form className={card+' max-w-xl space-y-5'} onSubmit={submit}>
    <div><p className="text-sm text-slate-600">Verified email</p><strong>{account.email}</strong></div>
    {Object.entries({name:'Full name',company:'Company',phone:'Phone'}).map(([key,label]) =>
      <label key={key} className="block text-sm font-semibold">{label}
        <input className="mt-2 block w-full rounded-lg border border-slate-400 px-3 py-3 text-base font-normal"
          autoComplete={key==='company'?'organization':key==='phone'?'tel':'name'}
          name={key} type={key==='phone'?'tel':'text'} maxLength={254} disabled={busy}
          value={form[key]} onChange={e=>{setForm({...form,[key]:e.target.value});notify('')}}/>
      </label>)}
    <button className={primary} disabled={busy}>{busy?'Saving…':'Save profile'}</button>
    <p role="status">{message}</p>
  </form>
}

function Invoice({ invoice }) {
  const [busy, wait] = useState(false)
  const [error, warn] = useState(false)
  async function download() {
    wait(true)
    warn(false)
    try {
      const { downloadInvoice } = await import('./invoicePdf')
      await downloadInvoice(invoice)
    } catch { warn(true) } finally { wait(false) }
  }
  return <article className={card+' flex flex-wrap items-center justify-between gap-5'}>
    <div className="min-w-0 space-y-2">
      <Badge status={invoice.status}/>
      <h3 className="text-lg font-bold">Invoice #{invoice.number}</h3>
      <p className="text-sm text-slate-600">Issued {date(invoice.issued)} · Due {date(invoice.due)}</p>
    </div>
    <div className="flex flex-wrap items-center gap-4">
      <strong className="text-xl">{money(invoice.amount)}</strong>
      <button className={primary} disabled={busy} onClick={download}>
        <Download size={17}/>{busy?'Preparing…':'Download PDF'}
      </button>
    </div>
    {error && <p role="alert">Could not create the PDF. Please try again.</p>}
  </article>
}

export default function Dashboard() {
  const [account, update] = useState(null)
  const [state, setState] = useState('loading')
  const [tab, select] = useState(()=>{
    const tab = new URLSearchParams(location.search).get('section')
    return tabs.find(([name])=>name.toLowerCase()===tab)?.[0] || 'Projects'
  })
  const [leaving, leave] = useState(false)
  const [error, warn] = useState('')
  function expired() { update(null); setState('login') }
  useEffect(()=>{
    let current = true
    api('dashboard').then(data=>{
      if (current) { update(data); setState('ready') }
    }).catch(err=>{ if (current) setState(err.status===401?'login':'error') })
    function restore(event) { if (event.persisted) location.reload() }
    window.addEventListener('pageshow',restore)
    return ()=>{current=false;window.removeEventListener('pageshow',restore)}
  },[])
  // Recheck ownership when returning from another tab, and on session expiry.
  useEffect(()=>{
    if (!account) return
    let current = true
    async function recheck() {
      if (document.hidden) return
      try {
        const { user } = await api('me')
        if (current && user?.email !== account.email) location.reload()
      } catch {
        if (current) { update(null); setState('error') }
      }
    }
    const timer = setInterval(recheck, 60000)
    document.addEventListener('visibilitychange', recheck)
    return ()=>{
      current = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', recheck)
    }
  }, [account])
  async function logout() {
    leave(true)
    try { await api('logout',{}); expired(); location.replace('/') }
    catch { leave(false); warn('Sign out failed. Please try again.') }
  }
  const projects = account?.projects || []
  const invoices = account?.invoices || []
  const unpaid = invoices.filter(row=>row.status==='Unpaid').reduce((sum,row)=>sum+Number(row.amount),0)
  return <div className="min-h-screen bg-[#f4f8fb] text-[#101f47] [overflow-wrap:anywhere]">
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
        <a href="/" className="flex items-center gap-2 font-extrabold text-[#031660]">
          <img src="/optimedia_logo.jpeg" alt="" className="size-10 rounded-full object-contain"/>OptiMedia Solutions
        </a>
        {account && <button onClick={logout} disabled={leaving} className="flex items-center gap-2 py-3 text-sm font-bold"><LogOut size={17}/>Sign out</button>}
      </div>
    </header>
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {!account ? <section className={card+' mx-auto mt-10 max-w-md space-y-5 text-center'}>
        <h1 className="text-2xl font-extrabold">Customer dashboard</h1>
        {state==='login' ? <><p>Sign in with the email you shared with OptiMedia to see your projects and invoices.</p><CustomerLogin/></>
          : state==='error' ? <><p role="alert">Could not load your dashboard.</p><button className={primary} onClick={()=>location.reload()}>Try again</button></>
          : <p role="status">Loading your account…</p>}
      </section> : <>
        {error && <p role="alert">{error}</p>}
        <section className="rounded-3xl bg-[#031660] p-6 text-white sm:p-9">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">Customer dashboard</p>
          <h1 className="mt-3 text-3xl font-bold">{account.profile.name?'Welcome, '+account.profile.name:'Welcome to OptiMedia'}</h1>
          <p className="mt-2 text-sm text-blue-100">{account.email}</p>
          <dl className="mt-7 flex flex-wrap gap-x-12 gap-y-4 border-t border-white/25 pt-5">
            {[['Projects',projects.length],['Completed',projects.filter(p=>p.status==='Complete').length],['Outstanding',money(unpaid)]].map(([label,value])=>
              <div key={label}><dt className="text-sm text-blue-100">{label}</dt><dd className="mt-1 text-2xl font-bold">{value}</dd></div>)}
          </dl>
        </section>
        <nav aria-label="Account sections" className="my-6 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
          {tabs.map(([name,Icon])=><button key={name} aria-pressed={tab===name} onClick={()=>select(name)}
            className={'flex flex-1 flex-col items-center justify-center gap-2 rounded-xl px-2 py-3 text-sm font-semibold sm:flex-none sm:flex-row sm:px-5 '+(tab===name?'bg-emerald-800 text-white':'bg-white text-slate-700')}>
            <Icon size={17}/>{name}</button>)}
        </nav>
        <h2 className="mb-4 text-xl font-bold">{tab}</h2>
        {tab==='Projects' && (projects.length ? <div className="grid gap-4 md:grid-cols-2">{projects.map(project=>
          <article key={project.id} className={card}><Badge status={project.status}/>
            <h3 className="my-3 text-xl font-bold">{project.title}</h3>
            <p className="text-sm text-slate-600">Due date · {date(project.due)}</p>
            <Timeline project={project}/>
          </article>)}</div> : <p className={card}>No projects are linked to this email yet.</p>)}
        {tab==='Invoices' && (invoices.length ? <div className="space-y-4">{invoices.map(row=><Invoice invoice={row} key={row.number}/>)}</div>
          : <p className={card}>No invoices are linked to this email yet.</p>)}
        {tab==='Payments' && <Payments invoices={invoices}/>}
        {['Files','Support'].includes(tab) && <Portal key={tab} section={tab.toLowerCase()} email={account.email} projects={projects}/>}
        {tab==='Profile' && <Profile account={account} update={update} expired={expired}/>}
        <footer className="mt-8 flex flex-wrap gap-6 text-sm font-bold text-emerald-800">
          <a href="/contact#contact-form" className="flex items-center gap-1">Contact support <ArrowUpRight size={16}/></a>
          {account.admin && <a href="/admin">Open admin panel</a>}
        </footer>
      </>}
    </main>
  </div>
}
