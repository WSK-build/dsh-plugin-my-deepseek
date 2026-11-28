/**
 * 附件上传的 multipart 请求体构造。
 *
 * 账号模式的请求由原生壳代发，桥只接受字符串，因此文件字节要先按
 * multipart/form-data 拼好再转成 base64，而不是交给 fetch 自己序列化 FormData。
 * 服务端只接受一个文件字段与一个可选的 purpose 字段，这里按固定顺序拼接。
 */

export type MultipartFile = {
  /** 原始文件名，会写进 Content-Disposition。 */
  name: string
  /** 文件 MIME，缺省按二进制流处理。 */
  type: string
  bytes: Uint8Array
}

export type MultipartBody = {
  contentType: string
  /** 整个请求体的 base64，交给原生桥按原样写出。 */
  base64: string
}

const CRLF = '\r\n'

/** 文件名里的引号与换行会破坏头部结构，替换掉而不是转义。 */
const safeName = (name: string): string => name.replace(/["\r\n]/g, '_')

const encodeText = (text: string): Uint8Array => new TextEncoder().encode(text)

const concat = (parts: Uint8Array[]): Uint8Array => {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const merged = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    merged.set(part, offset)
    offset += part.length
  }
  return merged
}

/** 分块转换，避免把整个字节数组摊进函数参数导致栈溢出。 */
export const toBase64 = (bytes: Uint8Array): string => {
  const chunkSize = 0x8000
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
  }
  return btoa(binary)
}

export const buildMultipart = (
  file: MultipartFile,
  fields: Record<string, string> = {},
  boundary = `----dsh${Math.random().toString(16).slice(2)}${Date.now().toString(16)}`
): MultipartBody => {
  const parts: Uint8Array[] = []
  for (const [name, value] of Object.entries(fields)) {
    parts.push(
      encodeText(`--${boundary}${CRLF}Content-Disposition: form-data; name="${name}"${CRLF}${CRLF}${value}${CRLF}`)
    )
  }
  parts.push(
    encodeText(
      `--${boundary}${CRLF}Content-Disposition: form-data; name="file"; filename="${safeName(file.name)}"${CRLF}` +
        `Content-Type: ${file.type || 'application/octet-stream'}${CRLF}${CRLF}`
    )
  )
  parts.push(file.bytes)
  parts.push(encodeText(`${CRLF}--${boundary}--${CRLF}`))

  return {
    contentType: `multipart/form-data; boundary=${boundary}`,
    base64: toBase64(concat(parts)),
  }
}
