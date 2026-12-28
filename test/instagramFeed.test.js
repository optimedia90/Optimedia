import test from 'node:test'
import assert from 'node:assert/strict'
import { instagramFeed } from '../instagramFeed.js'
import { handle } from '../src/instagram.js'

test('No token skips Meta, and unavailable media leaves the curated cards', async () => {
  let calls = 0
  const request = async () => { calls++; return { ok:false } }
  assert.deepEqual(await instagramFeed('',request)(), [])
  assert.equal(calls,0)
  assert.deepEqual(await instagramFeed('test',request)(), [])
  assert.equal(calls,1)
})
test('Only return account images and video covers, cache concurrent requests', async () => {
  let calls = 0
  const permalink = 'https://www.instagram.com/reel/DYluAlQRiyb/'
  const image = 'https://example.com/image.jpg'
  const feed = instagramFeed('secret', async (url,opts) => {
    calls++
    assert.equal(opts.headers.Authorization,'Bearer secret')
    return { ok:true, json:async () => ({data:[
      {username:handle, permalink, thumbnail_url:image, media_type:'VIDEO', media_url:'https://example.com/video.mp4'},
      {username:'other', permalink, media_url:image},
      {username:handle, permalink:'https://www.instagram.com/p/DReGlrAksac/', media_url:image}
    ]}) }
  })
  const [a,b] = await Promise.all([feed(),feed()])
  assert.deepEqual(a,[{permalink,image},{permalink:'https://www.instagram.com/p/DReGlrAksac/',image}])
  assert.deepEqual(b,await feed())
  assert.equal(calls,1)
})
