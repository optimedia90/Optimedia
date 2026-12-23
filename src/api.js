export async function api(path,body) {
  const r=await fetch('/api/'+path,{
    method:body?'POST':'GET',
    headers:{'X-Optimedia':'1',...(body?{'Content-Type':'application/json'}:{})},
    body:body?JSON.stringify(body):undefined,
    cache:'no-store',signal:AbortSignal.timeout(30000)
  })
  if(!r.ok || !r.headers.get('content-type')?.includes('application/json'))
    throw Object.assign(new Error('Request unsuccessful'),{status:r.status})
  return r.json()
}
