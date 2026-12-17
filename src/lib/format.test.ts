import { test } from 'node:test'
import assert from 'node:assert/strict'
import { safeUrl } from './format.ts'

test('safeUrl keeps real links and drops CMS junk', () => {
  assert.equal(safeUrl('https://cdo2.efun.vn/'), 'https://cdo2.efun.vn/')
  assert.equal(safeUrl('https://play.google.com/store/apps/details?id=x'), 'https://play.google.com/store/apps/details?id=x')
  assert.equal(safeUrl('https:///jjj/android'), null)
  assert.equal(safeUrl('/android'), null)
  assert.equal(safeUrl('javascript:alert(1)'), null)
  assert.equal(safeUrl(null), null)
})
