import test from 'node:test'
import assert from 'node:assert/strict'
import { validPhone } from '../src/contactFields.js'

test('phone is optional and accepts formatted international numbers', () => {
  for (const value of ['', '  ', '+91 98765 43210', '(123) 456-7890', '12345678 ext 123']) {
    assert.equal(validPhone(value), true, value)
  }
})

test('rejects invalid characters and malformed phone lengths', () => {
  for (const value of ['abc', '   -', '12345', '++91 1234567890', '1234567890123456']) {
    assert.equal(validPhone(value), false, value)
  }
})
