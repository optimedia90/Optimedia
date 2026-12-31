// Only the site bundle runs scripts. Keep external images and the map iframe available.
export function securityHeaders(req, res, next) {
  res.set({
    'Content-Security-Policy': "script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'SAMEORIGIN',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  })
  next()
}

export function apiHeaders(req, res, next) {
  res.set('X-Robots-Tag', 'noindex').set('Cache-Control', 'private, no-store')
  const site = req.get('Sec-Fetch-Site')
  // Older clients may omit Fetch Metadata. All app requests carry the custom header.
  if (req.get('X-Optimedia') !== '1' || (site && site !== 'same-origin'))
    return res.status(403).json({ok: false})
  if (req.method === 'POST' && !req.is('application/json'))
    return res.status(415).json({ok: false})
  next()
}
