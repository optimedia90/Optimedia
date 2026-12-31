import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'

// Keep Latin text selectable. For other scripts use the browser's shaped glyphs.
export async function downloadInvoice(invoice) {
  const doc = await PDFDocument.create()
  const regular = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const navy = rgb(0.012, 0.086, 0.376)
  const green = rgb(0,0.40,0.31)
  const white = rgb(1,1,1)
  const pale = rgb(0.94,0.97,0.99)
  doc.setTitle('OptiMedia Solutions | Invoice #'+invoice.number)
  doc.setAuthor('OptiMedia Solutions')
  let logo
  try {
    const response = await fetch('/optimedia_logo.jpeg')
    if(response.ok) logo = await doc.embedJpg(await response.arrayBuffer())
  } catch { /* The wordmark also works offline. */ }
  const canvas = document.createElement('canvas')
  canvas.width = 1500
  canvas.height = 105
  const ctx = canvas.getContext('2d')
  let page, y
  function start() {
    page = doc.addPage([595,842])
    page.drawRectangle({x:0,y:752,width:595,height:90,color:navy})
    if (logo) page.drawImage(logo,{x:494,y:772,width:50,height:50})
    page.drawRectangle({x:0,y:748,width:595,height:4,color:green})
    page.drawLine({start:{x:48,y:48},end:{x:547,y:48},thickness:1,color:pale})
    page.drawText('OptiMedia Solutions     /     Billing',{x:375,y:26,size:10,font:bold,color:green})
    page.drawText('OptiMedia Solutions',{x:48,y:799,font:bold,size:21,color:rgb(1,1,1)})
    page.drawText('Churu, Rajasthan   |   +91 90240 40691',{x:48,y:775,font:regular,size:11,color:rgb(1,1,1)})
    page.drawText('Page '+doc.getPageCount(),{x:48,y:26,size:10,font:regular,color:navy})
    y = 714
  }
  async function block(value, size=12, font=regular) {
    const text = String(value).replace(/\r\n?/g,'\n').replace(/\t/g,'    ')
    const latin = /^[\x20-\x7e\n]*$/.test(text)
    ctx.font = (font===bold?'bold ':'') + size*3 + 'px sans-serif'
    const width = s => latin ? font.widthOfTextAtSize(s,size) : ctx.measureText(s).width/3
    async function draw(s) {
      if (y < 65) start()
      if (latin) page.drawText(s,{x:48,y,font,size,color:navy})
      else if (s) {
        ctx.clearRect(0,0,1500,105)
        ctx.fillStyle = '#031660'
        ctx.fillText(s,0,78)
        const png = await doc.embedPng(canvas.toDataURL())
        page.drawImage(png,{x:48,y:y-9,width:500,height:35})
      }
      y -= size+7
    }
    for (const paragraph of text.split('\n')) {
      let line = ''
      for (const word of paragraph.split(/\s+/)) {
        if (line && width(line+' '+word)>496) { await draw(line); line='' }
        if (line) line+=' '
        for (const char of word) {
          if (width(line+char)>496) { await draw(line); line='' }
          line+=char
        }
      }
      await draw(line)
    }
    y -= 7
  }
  start()
  await block('Invoice #'+invoice.number,20,bold)
  await block('Issued: '+invoice.issued+'     Due: '+(invoice.due||'Not set'))
  page.drawRectangle({x:48,y:y-60,width:499,height:68,color:pale})
  page.drawText('INVOICE TOTAL',{x:63,y:y-15,font:bold,size:9,color:green})
  const total = Number(invoice.amount).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})
  page.drawText('INR '+total,{x:63,y:y-43,font:bold,size:20,color:navy})
  page.drawRectangle({x:430,y:y-43,width:100,height:27,color:invoice.status==='Paid'?green:navy})
  page.drawText(invoice.status,{x:480-bold.widthOfTextAtSize(invoice.status,12)/2,y:y-34,font:bold,size:12,color:white})
  y-=91
  await block('BILL TO',10,bold)
  await block(invoice.client,14,bold)
  await block(invoice.email)
  if (invoice.status==='Cancelled') await block('Cancelled invoice. No payment is due.',12,bold)
  if (invoice.status==='Paid' && invoice.paidAt) await block('Marked paid on '+new Date(invoice.paidAt).toLocaleDateString('en-GB',{timeZone:'Asia/Kolkata'}))
  if (y<120) start()
  page.drawLine({start:{x:48,y},end:{x:547,y},color:green,thickness:1})
  y-=24
  await block('Description',13,bold)
  await block(invoice.description)
  const link = document.createElement('a')
  link.download = 'OptiMedia-Invoice-'+invoice.number.replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,80)+'.pdf'
  link.href = URL.createObjectURL(new Blob([await doc.save()],{type:'application/pdf'}))
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}
