import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { buildMultipart, toBase64 } from './multipart.ts'

/**
 * 附件上传的请求体构造。
 *
 * 账号模式下文件不能交给 fetch 自己序列化 FormData，必须先在页面里拼成
 * multipart 再转 base64 交给原生壳，因此这里的字节布局需要固定住：
 * 服务端按字段名与头部解析，顺序或换行错一个字节就会上传失败。
 */

const decoder = new TextDecoder()

const decodeBody = (base64: string): string =>
  decoder.decode(Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)))

const file = { name: 'note.txt', type: 'text/plain', bytes: new TextEncoder().encode('hello') }

describe('buildMultipart', () => {
  it('声明 multipart 类型并带上同一个 boundary', () => {
    const body = buildMultipart(file, { purpose: 'user_data' }, '----test')
    assert.equal(body.contentType, 'multipart/form-data; boundary=----test')
  })

  it('字段排在文件之前，文件内容按原字节写入', () => {
    const text = decodeBody(buildMultipart(file, { purpose: 'user_data' }, '----test').base64)
    const purposeAt = text.indexOf('name="purpose"')
    const fileAt = text.indexOf('name="file"')
    assert.ok(purposeAt >= 0 && fileAt > purposeAt, '字段顺序应为 purpose 在 file 之前')
    assert.ok(text.endsWith('hello\r\n------test--\r\n'))
  })

  it('没有字段时只包含文件段', () => {
    const text = decodeBody(buildMultipart(file, {}, '----test').base64)
    assert.ok(!text.includes('name="purpose"'))
    assert.ok(text.includes('name="file"; filename="note.txt"'))
  })

  it('文件名里的引号与换行被替换，不会破坏头部', () => {
    const text = decodeBody(
      buildMultipart({ ...file, name: 'a"b\r\nc.txt' }, {}, '----test').base64
    )
    assert.ok(text.includes('filename="a_b__c.txt"'))
  })

  it('缺少 MIME 时按二进制流声明', () => {
    const text = decodeBody(buildMultipart({ ...file, type: '' }, {}, '----test').base64)
    assert.ok(text.includes('Content-Type: application/octet-stream'))
  })
})

describe('toBase64', () => {
  it('超过一个分块长度的字节也能正确编码', () => {
    const bytes = new Uint8Array(0x8000 * 2 + 17).fill(0x41)
    const decoded = Uint8Array.from(atob(toBase64(bytes)), (char) => char.charCodeAt(0))
    assert.equal(decoded.length, bytes.length)
    assert.equal(decoded[decoded.length - 1], 0x41)
  })
})
