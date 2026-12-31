import { useEffect, useState } from 'react'
import { api } from './api'

const panel = 'min-w-0 rounded-2xl border border-slate-200 bg-white p-5 space-y-4 [overflow-wrap:anywhere]'
const field = 'block mt-1 w-full min-w-0 rounded-lg border border-slate-400 bg-white p-3 text-sm'
const action = 'rounded-xl bg-[#031660] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60'
const stamp = value => new Date(value).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})

export function Timeline({project}) {
  const value = project.status==='Complete' ? 100 : project.progress
  const steps = (project.milestones || '').split(/\r?\n/).filter(s=>s.trim()).map(s=>{
    const line=s.replace(/^\[x\] /,'')
    return {done:s!==line,date:line.slice(0,10),title:line.slice(11)}
  }).sort((a,b)=>a.date.localeCompare(b.date))
  return <div className="mt-5 space-y-3">
    {value!==undefined && value!=='' && <div>
      <div className="flex justify-between text-sm font-bold"><span>Progress</span><span>{value}%</span></div>
      <progress className="mt-2 h-2 w-full accent-emerald-700" aria-label="Project progress" value={value} max="100"/>
    </div>}
    {!!steps.length && <ol className="space-y-3 border-l border-slate-200 pl-4">
      {steps.map((s,i)=><li key={i}>
        <p className={'text-xs font-bold '+(s.done?'text-emerald-800':'text-slate-600')}>{s.done?'✓ Complete':'Scheduled'} · {s.date}</p>
        {s.title}
      </li>)}
    </ol>}
  </div>
}

export function Payments({invoices}) {
  const paid = invoices.filter(i=>i.status==='Paid').sort((a,b)=>(b.paidAt||'').localeCompare(a.paidAt||''))
  return <section className={panel}>
    <h3 className="text-lg font-bold">Payment history</h3>
    {!paid.length && <p>No invoices marked paid yet.</p>}
    {paid.map(i=><div key={i.number} className="flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-3">
      <div>Invoice #{i.number} {i.client && ' · '+i.client}<p className="text-sm text-slate-600">{i.paidAt?'Marked paid · '+stamp(i.paidAt):'Paid · Date unavailable'}</p></div>
      <strong className="text-emerald-800">{Number(i.amount).toLocaleString('en-IN',{style:'currency',currency:'INR'})}</strong>
    </div>)}
  </section>
}

function Thread({ticket,staff,send,busy}) {
  return <details className={panel}>
    <summary className="cursor-pointer font-bold">{ticket.subject} · {ticket.closed?'Closed':'Open'} <small>({ticket.messages.length})</small>
      {staff && <p className="text-sm font-normal">{ticket.email}</p>}
    </summary>
    {ticket.messages.map((m,i)=><div key={i} className={'rounded-xl p-3 '+(m.staff?'bg-emerald-50':'bg-slate-100')}>
      <strong className="text-xs">{m.staff?'OptiMedia':'Customer'} · {stamp(m.at)}</strong>
      <p className="whitespace-pre-wrap">{m.text}</p>
    </div>)}
    {ticket.messages.length>=100 ? <p>Thread full. Please open a new ticket.</p> :
      (!ticket.closed || staff) && <form className="space-y-3" onSubmit={e=>send(e,ticket)}>
        <label>Reply<textarea className={field} name="message" required maxLength={2000}/></label>
        {staff && <label className="block"><input type="checkbox" name="closed" defaultChecked={ticket.closed}/> Close after reply</label>}
        <button className={action} disabled={busy}>Send reply</button>
      </form>}
  </details>
}

export default function Portal({section,projects=[],email,staff=false}) {
  const [data,set] = useState(null)
  const [busy,wait] = useState(false)
  const [message,show] = useState('')
  const [selected,choose] = useState('')
  const project=projects.find(p=>(p.id||p.ref)===selected)||projects[0]
  const id=project?.id||project?.ref
  useEffect(()=>{
    let live=true
    api('portal').then(d=>{
      if (!live) return
      if ((email && d.actor!==email) || (staff && !d.staff)) return location.reload()
      set(d)
    }).catch(()=>{if(live) show('Unable to load. Refresh and sign in again.')})
    return ()=>{live=false}
  },[email,staff])
  async function run(fn,form,refresh=!!form) {
    if (busy) return
    wait(true)
    show('')
    try {
      await fn()
      form?.reset()
      if(refresh) {
        try {
          const next=await api('portal')
          if(next.actor!==data.actor) return location.reload()
          set(next)
          show('Saved.')
        } catch {show('Saved. Refresh the page to see changes.')}
      }
    } catch(e) {
      show(e.status===409?'Data changed or file limit reached. Refresh and check before retrying.':
        e.status===401?'Please sign in again.':e.status===429?'Too many requests. Try again later.':
        e.message==='size'?'Choose a PDF, JPG or PNG up to 1 MB.':'Could not complete this request. Check your input and try again.')
    } finally {wait(false)}
  }
  function send(e,ticket) {
    e.preventDefault()
    const form=e.currentTarget
    const values=Object.fromEntries(new FormData(form))
    run(()=>api('portal/ticket',{...values,id:ticket?.id,revision:ticket?.revision,closed:!!values.closed,actor:data.actor}),form)
  }
  function upload(e) {
    e.preventDefault()
    const form=e.currentTarget
    const file=form.elements.asset.files[0]
    run(async()=>{
      if(!file.size || file.size>1048576 || !/\.(pdf|png|jpe?g)$/i.test(file.name)) throw Error('size')
      const content=await new Promise((resolve,reject)=>{
        const reader=new FileReader()
        reader.onload=()=>resolve(reader.result.split(',')[1])
        reader.onerror=reject
        reader.readAsDataURL(file)
      })
      await api('portal/upload',{actor:data.actor,project:id,email:project.email||email,name:file.name,content})
    },form)
  }
  function download(f) {
    run(async()=>{
      const response=await fetch('/api/portal/download/'+encodeURIComponent(f.id),{headers:{'X-Optimedia':'1','X-Portal-Actor':data.actor},cache:'no-store'})
      if(!response.ok || !response.headers.get('content-disposition')) throw Error()
      const a=document.createElement('a')
      a.href=URL.createObjectURL(await response.blob())
      a.download=f.name
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),60000)
    })
  }
  if(!data) return <p role="status">{message||'Loading…'}</p>
  if(data.staff && !staff) return <a className="underline" href="/admin">Manage files and support in the admin panel</a>
  const files=data.files.filter(f=>f.project===id)
  return <div className="max-w-3xl space-y-4">
    <p role="status" className="font-semibold">{busy?'Working…':message}</p>
    {section==='support'?<>
      {!staff && <form className={panel} onSubmit={e=>send(e)}>
        <h3 className="text-lg font-bold">New support ticket</h3>
        <label className="block">Subject<input className={field} name="subject" required maxLength={120}/></label>
        <label className="block">Message<textarea className={field} name="message" rows={3} required maxLength={2000}/></label>
        <button className={action} disabled={busy}>Create ticket</button>
      </form>}
      {!data.tickets.length && <p>No support tickets yet.</p>}
      {data.tickets.map(ticket=><Thread key={ticket.id} {...{ticket,staff,send,busy}}/>)}
    </>:!project?<p className={panel}>Files will be available once a project is linked.</p>:
    <section className={panel}>
      <label className="block font-bold">Project<select value={id} className={field} disabled={busy} onChange={e=>{choose(e.target.value);show('')}}>
        {projects.map(p=><option key={p.id||p.ref} value={p.id||p.ref}>{p.title}{staff?' · '+p.email:''}</option>)}
      </select></label>
      <form key={id} onSubmit={upload} className="space-y-3">
        <label className="block text-sm">PDF, JPG or PNG · 1 MB each · {files.length}/20 files
          <input className={field} type="file" name="asset" required accept=".pdf,.jpg,.jpeg,.png"/>
        </label>
        <button className={action} disabled={busy||files.length>=20}>Upload file</button>
      </form>
      {files.map(f=><div key={f.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
        <div><strong>{f.name}</strong><p className="text-xs text-slate-600">{f.staff?'OptiMedia':'Customer'} · {stamp(f.at)} · {Math.ceil(f.size/1024)} KB</p></div>
        <div className="flex gap-3">
          <button className="py-3 font-bold text-emerald-800" disabled={busy} onClick={()=>download(f)}>Download</button>
          {(staff||!f.staff) && <button className="py-3 text-red-800" disabled={busy} onClick={()=>{
            if(confirm('Permanently remove '+f.name+'?')) run(()=>api('portal/remove',{actor:data.actor,id:f.id}),null,true)
          }}>Remove</button>}
        </div>
      </div>)}
    </section>}
  </div>
}
