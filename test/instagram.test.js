import test from 'node:test'
import assert from 'node:assert/strict'
import { instagramLink, profile } from '../src/instagram.js'

test('Instagram links retain shortcode case and strip sharing parameters', () => {
  for (const kind of ['p','reel']) {
    const path = kind + '/Ab_c-De02/'
    assert.equal(instagramLink(profile + path + '?igsh=abc'), 'https://www.instagram.com/' + path)
  }
  assert.equal(instagramLink('https://instagram.com/reels/AbCd123'), 'https://www.instagram.com/reel/AbCd123/')
})
test('Only direct Instagram media links are embedded', () => {
  for (const s of [profile, 'https://instagram.com/other/reel/abc123/', 'https://instagram.com.example.org/p/abc123/', 'javascript:alert(0)', 'https://instagram.com/p/abc123/embed/']) {
    assert.equal(instagramLink(s), '')
  }
})
