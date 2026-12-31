import test from 'node:test'
import assert from 'node:assert/strict'
import { securityHeaders, apiHeaders } from '../securityHeaders.js'

function response() {
  return {
    headers: {},
    set(key, value) {
      Object.assign(this.headers, typeof key === 'string' ? {[key]: value} : key)
      return this
    },
    status(code) { this.code = code; return this },
    json(data) { this.body = data },
  }
}

test('browser headers keep scripts and form submissions local', () => {
  const res = response()
  securityHeaders({}, res, () => { res.ready = true })
  assert.equal(res.ready, true)
  const policy = res.headers['Content-Security-Policy'].split('; ')
  for (const rule of ["script-src 'self'", "form-action 'self'", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'self'"])
    assert.ok(policy.includes(rule))
  assert.equal(res.headers['X-Content-Type-Options'], 'nosniff')
})

for (const [label, site, marker, json, expected] of [
  ['app form', 'same-origin', '1', true, 200],
  ['legacy client', undefined, '1', true, 200],
  ['missing app header', 'same-origin', undefined, true, 403],
  ['other origin on same site', 'same-site', '1', true, 403],
  ['cross site', 'cross-site', '1', true, 403],
  ['wrong content type', 'same-origin', '1', false, 415],
]) {
  test(label, () => {
    const headers = {'X-Optimedia': marker, 'Sec-Fetch-Site': site}
    const res = response()
    apiHeaders({method:'POST', get:key=>headers[key], is:()=>json}, res, () => res.status(200))
    assert.equal(res.code, expected)
    assert.equal(res.headers['Cache-Control'], 'private, no-store')
    assert.equal(res.headers['X-Robots-Tag'], 'noindex')
  })
}
