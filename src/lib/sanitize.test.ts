import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clean } from './sanitize.ts'

test('clean keeps CKEditor 4 formatting and drops unsafe bits', () => {
  const ck =
    '<p style="text-align:center"><span style="font-size:18px">A</span></p>' +
    '<img alt="" src="https://x.vn/a.jpg" style="float:left; height:300px; margin:10px; width:400px" />' +
    '<table border="1" style="width:500px"><tbody><tr><td colspan="2" rowspan="2">c</td></tr></tbody></table>' +
    '<iframe src="https://www.youtube.com/embed/abc" width="560" height="315" frameborder="0" allowfullscreen></iframe>'
  const out = clean(ck)
  assert.match(out, /text-align:center/)
  assert.match(out, /font-size:18px/)
  assert.match(out, /float:left;height:300px;margin:10px;width:400px/)
  assert.match(out, /colspan="2" rowspan="2"/)
  assert.match(out, /youtube\.com\/embed\/abc/)
  const bad = clean('<p style="position:fixed;inset:0;z-index:9">x</p><script>alert(1)</script><img src="x" onerror="alert(1)"><iframe src="https://evil.com"></iframe>')
  assert.doesNotMatch(bad, /position|z-index|script|onerror|evil/)
})
