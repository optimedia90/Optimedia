import {useEffect,useState} from 'react'
import {api} from './api'
import Navbar from './Navbar'

const sections=['enquiries','subscribers','customers','activity']
const activityLabels={enquiry_handled:'Enquiry marked handled',enquiry_reopened:'Enquiry reopened',subscriber_unsubscribed:'Subscriber unsubscribed'}
const control='rounded-full border border-emerald-800 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-40'
export default function Admin(){
  const [tab,choose]=useState('enquiries')
  const [page,setPage]=useState(1)
  const [data,show]=useState(null)
  const [error,warn]=useState('')
  const [revision,refresh]=useState(0)
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    let live=true
    show(null)
    warn('')
    api('admin/'+tab+'?page='+page).then(d=>{if(live)show(d)}).catch(e=>{
      if(live)warn(e.status===403?'Sign in with the designated admin email using the login button above.':'Could not load records. Please retry.')
    })
    return ()=>{live=false}
  },[tab,page,revision])
  useEffect(()=>{
    function check(){show(null);refresh(n=>n+1)}
    window.addEventListener('focus',check)
    window.addEventListener('pageshow',check)
    return ()=>{window.removeEventListener('focus',check);window.removeEventListener('pageshow',check)}
  },[])
  async function change(path,body){
    if(path==='unsubscribe'&&!window.confirm('Unsubscribe '+body.email+'?'))return
    setBusy(true)
    try {await api('admin/'+path,body); refresh(n=>n+1)}
    catch {show(null);warn('Change not saved. Sign in again or retry.')}
    finally {setBusy(false)}
  }
  return <div className="min-h-screen bg-[#f0fdf4] text-slate-800"><Navbar/>
    <main className="mx-auto max-w-5xl py-12 px-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><p className="uppercase text-xs font-bold tracking-widest text-emerald-800">OptiMedia Solutions</p>
        <h1 className="mt-2 text-3xl font-bold text-[#050865]">Customer admin</h1></div>
        <button className={control} onClick={()=>refresh(n=>n+1)}>Refresh</button>
      </div>
      <div className="my-6 flex gap-2 flex-wrap">{sections.map(t=>
        <button key={t} aria-pressed={tab===t} className={'capitalize '+(t===tab?'rounded-full px-4 py-2 bg-[#050865] text-white text-sm':control)}
        onClick={()=>{choose(t);setPage(1)}}>{t==='activity'?'Activity History':t[0].toUpperCase()+t.slice(1)}</button>)}</div>
      {error?<p role="alert">{error}</p>:!data?<p>Loading…</p>:<>
        {!data.rows.length&&<p>No {tab} yet.</p>}
        {data.rows.map(r=><article key={r.id??r.email} className="mb-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0"><h2 className="font-bold text-[#050865] break-all">{tab==='activity'?(activityLabels[r.action]||r.action):(r.name||r.email)}</h2>
            {tab==='activity'&&<p className="mt-1 break-words text-sm">Admin: {r.actor} · Target: {r.target}</p>}
            {r.name&&<p className="break-all">{r.email}{r.phone && ' · '+r.phone}</p>}
            <p className="mt-1 text-sm text-slate-500">{r.last_login?'Last login '+r.last_login:r.created_at}</p></div>
            {tab==='enquiries'&&<button disabled={busy} className={control} onClick={()=>change('handled',{id:r.id,handled:!r.handled})}>{r.handled?'Handled · Reopen':'Mark handled'}</button>}
            {tab==='subscribers'&&(r.active?<button disabled={busy} className={control} onClick={()=>change('unsubscribe',{email:r.email})}>Unsubscribe</button>:<span>Unsubscribed</span>)}
          </div>
          {r.service&&<p className="mt-3 text-emerald-800 font-semibold break-words">{r.service}</p>}
          {r.message&&<p className="mt-2 whitespace-pre-wrap break-words">{r.message}</p>}
        </article>)}
        <div className="mt-6 flex items-center justify-between"><button className={control} disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button>
        Page {page}<button className={control} disabled={!data.more} onClick={()=>setPage(page+1)}>Next</button></div>
      </>}
    </main></div>
}
