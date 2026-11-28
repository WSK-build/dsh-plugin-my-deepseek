import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { checkExportUrl } from './import-url.ts'

/**
 * 导出链接的准入规则。
 *
 * 粘贴进来的地址会被原生侧真实发起下载，因此必须先把范围收紧：
 * 只允许 https，只允许 DeepSeek 自己的导出存储。
 */
describe('checkExportUrl', () => {
  const signed =
    'https://deepseek-chat-history-exports-prod.obs.cn-east-3.myhuaweicloud.com/00000000-0000-0000-0000-000000000000.zip' +
    '?Expires=1800000000&AccessKeyId=EXAMPLEKEYIDEXAMPLE&Signature=EXAMPLE%2BSIGNATURE%3D'

  it('官方导出直链通过', () => {
    const result = checkExportUrl(signed)
    assert.equal(result.ok, true)
  })

  it('deepseek.com 下的地址通过', () => {
    assert.equal(checkExportUrl('https://platform.deepseek.com/export/abc.zip').ok, true)
  })

  it('前后空白被忽略', () => {
    assert.equal(checkExportUrl(`  ${signed}  `).ok, true)
  })

  it('空串被拒绝', () => {
    const result = checkExportUrl('   ')
    assert.equal(result.ok, false)
    if (!result.ok) assert.equal(result.reason, 'empty')
  })

  it('http 被拒绝', () => {
    const result = checkExportUrl(signed.replace('https://', 'http://'))
    assert.equal(result.ok, false)
    if (!result.ok) assert.equal(result.reason, 'scheme')
  })

  it('其它存储域名被拒绝', () => {
    const result = checkExportUrl('https://example.com/export.zip')
    assert.equal(result.ok, false)
    if (!result.ok) assert.equal(result.reason, 'host')
  })

  it('伪装成华为云的域名被拒绝', () => {
    assert.equal(checkExportUrl('https://evil.myhuaweicloud.com/export.zip').ok, false)
  })

  it('不是链接的文本被拒绝', () => {
    assert.equal(checkExportUrl('deepseek_data-2026-11-29.zip').ok, false)
  })
})
