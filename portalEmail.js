import { readFileSync } from 'node:fs'
import { siteOrigin } from './seoRoutes.js'

// Only the public, bundled brand asset is embedded. Never read customer files.
let logo
try { logo = readFileSync(new URL('./dist/optimedia_logo.jpeg', import.meta.url)) }
catch { /* The hosted image remains available on separate frontend deployments. */ }

const sections = {
  Projects: ['projects', 'Your project has an update', 'Open Projects to see the latest progress, milestones and delivery dates.'],
  Invoices: ['invoices', 'Your invoice has an update', 'Open Invoices to review the latest details or download a PDF.'],
  'Project files': ['files', 'A new project file is ready', 'Open Files and select your project to review the upload.'],
  Support: ['support', 'Your support ticket has an update', 'Open Support to read the latest message and check the ticket status.'],
}

export function portalEmail(env, to, section) {
  const [tab, title, description] = sections[section]
  const staff = to.toLowerCase() === env.ADMIN_EMAIL?.trim().toLowerCase()
  const origin = siteOrigin(env.SITE_URL)
  const url = origin + (staff ? '/admin' : '/dashboard') + '?section=' + tab
  const action = staff ? 'View Admin Panel' : 'View Dashboard'
  const heading = staff && tab==='support' ? 'A customer sent a support message' : title
  const body = staff && tab==='files' ? 'Open Files to review the new customer upload.' :
    staff && tab==='support' ? 'Open Support to read the conversation and reply.' : description
  const cid = 'logo@optimedia'
  const image = logo ? 'cid:'+cid : origin+'/optimedia_logo.jpeg'
  const footer = 'Sign in with the email address linked to your OptiMedia account.'
  return {
    from:env.SMTP_USER, to, subject:'OptiMedia Solutions | '+section+' update',
    text:[heading,body,action+' — '+url,footer,'OptiMedia Solutions'].join('\n\n'),
    attachments:logo ? [{filename:'optimedia.jpeg',content:logo,contentType:'image/jpeg',cid,contentDisposition:'inline'}] : [],
    html:`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f3f6fa;color:#132444;font-family:Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:552px;background:#ffffff;border-radius:16px;text-align:left">
<tr><td bgcolor="#031660" style="padding:20px 24px;border-radius:16px 16px 0 0;border-bottom:4px solid #23c796">
<table role="presentation" cellspacing="0" cellpadding="0"><tr>
<td><img src="${image}" alt="" width="44" height="44" style="display:block;border-radius:50%"></td>
<td style="padding-left:12px;font-size:18px;font-weight:bold;color:#ffffff">OptiMedia Solutions</td>
</tr></table></td></tr>
<tr><td style="padding:32px 24px">
<div style="color:#006647;font-size:12px;font-weight:bold;text-transform:uppercase;letter-spacing:1.4px">${section}</div>
<h1 style="margin:10px 0 14px;font-size:25px;line-height:31px;color:#031660">${heading}</h1>
<p style="font-size:16px;line-height:25px;margin:0 0 24px">${body}</p>
<table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="#006647" style="border-radius:9px">
<a href="${url}" style="display:inline-block;padding:15px 22px;font-size:15px;font-weight:bold;text-decoration:none;color:#ffffff">${action}</a>
</td></tr></table>
<p style="margin:24px 0 0;color:#435470;font-size:14px;line-height:21px">${footer}</p>
</td></tr>
<tr><td style="border-top:1px solid #e0e7ef;padding:18px 24px;font-size:12px;line-height:19px;color:#52647b">
OptiMedia Solutions &middot; Churu, Rajasthan
</td></tr></table></td></tr></table></body></html>`
  }
}
