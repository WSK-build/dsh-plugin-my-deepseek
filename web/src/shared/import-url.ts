/**
 * 官方历史导出链接的校验。
 *
 * 导出地址是华为云 OBS 的预签名直链（带过期时间），指向一个 ZIP 归档。
 * 规则与 Android 侧的 ExportLinks 保持一致：只允许 https 与 DeepSeek 的存储域名。
 */

/** 单个归档的上限，与原生侧一致。 */
export const MAX_ARCHIVE_BYTES = 256 * 1024 * 1024

export type ExportUrlCheck = { ok: true; url: string } | { ok: false; reason: 'empty' | 'scheme' | 'host' }

const isAllowedHost = (host: string): boolean => {
  const name = host.toLowerCase()
  if (name === 'deepseek.com' || name.endsWith('.deepseek.com')) {
    return true
  }
  return name.startsWith('deepseek-') && name.endsWith('.myhuaweicloud.com')
}

export const checkExportUrl = (input: string): ExportUrlCheck => {
  const trimmed = input.trim()
  if (trimmed === '') {
    return { ok: false, reason: 'empty' }
  }
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return { ok: false, reason: 'empty' }
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, reason: 'scheme' }
  }
  if (!isAllowedHost(parsed.hostname)) {
    return { ok: false, reason: 'host' }
  }
  return { ok: true, url: parsed.toString() }
}
