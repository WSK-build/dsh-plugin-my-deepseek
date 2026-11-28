/**
 * 由导出链接下载归档。
 *
 * 官方导出的下载地址不带跨域头，页面里的 fetch 会被拦，因此交给原生侧下载到
 * 应用缓存，再按本地文件地址读回内存、包装成 File，交给现有的导入流程。
 * 缓存文件在导入结束后由页面删除，不占空间。
 */
import { accountBridge } from './account.js'
import { checkExportUrl } from './import-url.js'

export type ImportLinkFailure = 'unsupported' | 'empty' | 'scheme' | 'host' | 'failed'

/** 链接导入的失败原因，界面据此选择文案。 */
export class ImportLinkError extends Error {
  readonly reason: ImportLinkFailure

  constructor(reason: ImportLinkFailure) {
    super(reason)
    this.name = 'ImportLinkError'
    this.reason = reason
  }
}

type CapacitorGlobal = {
  convertFileSrc?: (path: string) => string
  Plugins?: { DeepSeekAccount?: { deleteCachedFile?: (input: { path: string }) => Promise<void> } }
}

const capacitor = (): CapacitorGlobal | undefined =>
  (globalThis as { Capacitor?: CapacitorGlobal }).Capacitor

/** 原生侧是否具备链接导入能力；没有原生桥的形态不显示入口。 */
export const canImportFromLink = (): boolean => {
  const bridge = accountBridge()
  return Boolean(bridge?.downloadToCache && capacitor()?.convertFileSrc)
}

/** 下载并读成 File；失败一律归类，交由界面显示对应文案。 */
export const downloadArchive = async (input: string): Promise<File> => {
  const check = checkExportUrl(input)
  if (!check.ok) {
    throw new ImportLinkError(check.reason)
  }
  const bridge = accountBridge()
  const convertFileSrc = capacitor()?.convertFileSrc
  if (!bridge?.downloadToCache || !convertFileSrc) {
    throw new ImportLinkError('unsupported')
  }

  let cached: { path: string; size: number; filename: string }
  try {
    cached = await bridge.downloadToCache({ url: check.url })
  } catch {
    throw new ImportLinkError('failed')
  }

  try {
    const response = await fetch(convertFileSrc(cached.path))
    if (!response.ok) {
      throw new ImportLinkError('failed')
    }
    const blob = await response.blob()
    return new File([blob], cached.filename || 'deepseek-import.zip', { type: 'application/zip' })
  } finally {
    // 读进内存后缓存文件就没用了，失败也删。
    void capacitor()
      ?.Plugins?.DeepSeekAccount?.deleteCachedFile?.({ path: cached.path })
      ?.catch(() => undefined)
  }
}
