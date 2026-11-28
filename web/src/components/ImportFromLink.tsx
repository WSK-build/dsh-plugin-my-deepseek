/**
 * 从导出链接导入历史。
 *
 * 官方数据导出只给一个带签名的下载地址，过去要先在浏览器里下载再回到这里选文件。
 * 这一行把两步并成一步：粘贴地址，原生侧直接把归档拉进应用并导入。
 * 没有原生桥的形态（插件面板、网页体验版）不渲染本行。
 */
import { useRef, useState } from 'react'
import clsx from 'clsx'
import styles from '../../../vendor/chat-demo-src/components/settings/Settings.module.css'
import { useTranslate } from '../../../vendor/chat-demo-src/i18n/index.js'
import { importHistory } from '../../../vendor/chat-demo-src/services/chat/backup.js'
import { ImportLinkError, downloadArchive } from '../shared/import-download.js'

type Status =
  | { kind: 'imported'; count: number }
  | { kind: 'empty' }
  | { kind: 'scheme' }
  | { kind: 'host' }
  | { kind: 'unsupported' }
  | { kind: 'failed' }

export const ImportFromLink = () => {
  const t = useTranslate()
  const [url, setUrl] = useState('')
  const [status, setStatus] = useState<Status | null>(null)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)

  const start = async () => {
    if (running.current) {
      return
    }
    running.current = true
    setBusy(true)
    setStatus(null)
    try {
      const file = await downloadArchive(url)
      const count = await importHistory(file)
      setStatus({ kind: 'imported', count })
      setUrl('')
    } catch (error) {
      if (error instanceof ImportLinkError) {
        setStatus({ kind: error.reason })
      } else {
        setStatus({ kind: 'failed' })
      }
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  const message = (() => {
    if (!status) {
      return null
    }
    if (status.kind === 'imported') {
      return t(status.count === 1 ? 'historyImportedOne' : 'historyImported', { count: status.count })
    }
    const keys = {
      empty: 'importLinkBadUrl',
      scheme: 'importLinkNeedsHttps',
      host: 'importLinkNotOfficial',
      unsupported: 'importLinkUnsupported',
      failed: 'importLinkFailed',
    } as const
    return t(keys[status.kind])
  })()

  const failed = status !== null && status.kind !== 'imported'

  return (
    <div className={styles.cell}>
      <div className={styles.apiKey}>
        <div className={styles.label}>{t('importFromLink')}</div>
        <div className={styles.description}>{t('importFromLinkDescription')}</div>
        <div className={styles.apiKeyInput}>
          <input
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder={t('importFromLinkPlaceholder')}
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                void start()
              }
            }}
          />
          <span className={styles.divider} />
          <button
            type="button"
            className={styles.confirm}
            disabled={busy || url.trim() === ''}
            onClick={() => void start()}
          >
            {busy ? t('importFromLinkBusy') : t('importFromLinkAction')}
          </button>
        </div>
        {message ? <div className={clsx(styles.description, failed && styles.error)}>{message}</div> : null}
      </div>
    </div>
  )
}
