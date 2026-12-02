import { useCallback, useEffect, useRef, useState } from 'react'
import { useEditorStore, type Tab } from '@/stores/editorStore'
import { beginDocumentRefresh } from '@/services/documentSave'
import { canRefreshBrowserFile } from '@/services/browserFileSystem'
import { readMarkdownFileForOpen } from '@/services/markdownFileOpenPolicy'
import { describeFileOperationError } from '@/services/fileOperationErrors'
import { isWebRuntime } from '@/services/runtimeCapabilities'
import { toast } from '@/services/toast'

const DIALOG_FADE_DURATION = 160

export function useDocumentRefresh(activeTabId: string | null, activeFilePath: string | null | undefined) {
  const [refreshTarget, setRefreshTarget] = useState<Tab | null>(null)
  const [refreshClosing, setRefreshClosing] = useState(false)
  const refreshCloseTimer = useRef<number | null>(null)
  const refreshRelease = useRef<NonNullable<ReturnType<typeof beginDocumentRefresh>> | null>(null)

  const releaseRefresh = useCallback((refreshed = false) => {
    const release = refreshRelease.current
    refreshRelease.current = null
    release?.(refreshed)
  }, [])

  useEffect(() => () => {
    if (refreshCloseTimer.current !== null) window.clearTimeout(refreshCloseTimer.current)
    releaseRefresh()
  }, [releaseRefresh])

  useEffect(() => {
    if (!refreshTarget || refreshClosing) return
    if (refreshTarget.id === activeTabId && refreshTarget.filePath === activeFilePath) return
    releaseRefresh()
    setRefreshTarget(null)
  }, [activeTabId, activeFilePath, refreshClosing, refreshTarget, releaseRefresh])

  const refreshDocument = async (target: Tab) => {
    const release = refreshRelease.current
    if (!target.filePath || !release) return
    let refreshed = false
    try {
      const content = await readMarkdownFileForOpen(target.filePath)
      if (refreshRelease.current !== release) return
      window.dispatchEvent(new Event('cm-flush'))
      const state = useEditorStore.getState()
      const current = state.tabs.find((tab) => tab.id === target.id)
      if (state.activeTabId !== target.id || !current || current.filePath !== target.filePath || current.content !== target.content || current.savedContent !== target.savedContent) {
        toast.error('文档已发生变化，请重新刷新')
        return
      }
      state.replaceTabContentWithSaved(target.id, content)
      refreshed = true
      toast.success('文档已刷新')
    } catch (error) {
      if (refreshRelease.current === release) toast.error(describeFileOperationError(error, '刷新文档失败'))
    } finally {
      if (refreshRelease.current === release) releaseRefresh(refreshed)
    }
  }

  const requestRefresh = () => {
    if (refreshRelease.current || refreshCloseTimer.current !== null) return
    const beforeFlush = useEditorStore.getState()
    const path = beforeFlush.tabs.find((tab) => tab.id === beforeFlush.activeTabId)?.filePath
    if (!path || (isWebRuntime() && !canRefreshBrowserFile(path))) return

    const release = beginDocumentRefresh(path)
    if (!release) {
      toast.warning('文档正在保存，请稍后刷新')
      return
    }
    refreshRelease.current = release
    window.dispatchEvent(new Event('cm-flush'))
    const state = useEditorStore.getState()
    const target = state.tabs.find((tab) => tab.id === state.activeTabId)
    if (!target || target.id !== beforeFlush.activeTabId || target.filePath !== path) {
      releaseRefresh()
      return
    }
    if (target.modified) setRefreshTarget(target)
    else void refreshDocument(target)
  }

  const closeRefreshDialog = (confirmed = false) => {
    if (!refreshTarget || refreshCloseTimer.current !== null) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setRefreshTarget(null)
    } else {
      setRefreshClosing(true)
      refreshCloseTimer.current = window.setTimeout(() => {
        refreshCloseTimer.current = null
        setRefreshTarget(null)
        setRefreshClosing(false)
      }, DIALOG_FADE_DURATION)
    }
    if (confirmed) void refreshDocument(refreshTarget)
    else releaseRefresh()
  }

  const showRefresh = !isWebRuntime() || Boolean(activeFilePath && canRefreshBrowserFile(activeFilePath))
  const canRefresh = showRefresh && Boolean(activeFilePath)
  const refreshDialog = refreshTarget && (
    <div
      className={`gm-settings-mask gm-ai-shortcut-dialog-mask fixed inset-0 z-[1100] flex items-center justify-center p-4 motion-reduce:!animate-none ${refreshClosing ? 'is-closing' : ''}`}
      onMouseDown={(event) => { if (event.target === event.currentTarget) closeRefreshDialog() }}
    >
      <div className={`gm-settings-modal gm-ai-shortcut-dialog-panel w-full max-w-md motion-reduce:!animate-none ${refreshClosing ? 'is-closing' : ''}`}>
        <div
          role="dialog"
          aria-modal="true"
          data-document-refresh-dialog=""
          aria-labelledby="refresh-document-title"
          className="max-h-[calc(100vh-32px)] overflow-y-auto"
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return
            event.preventDefault()
            event.stopPropagation()
            closeRefreshDialog()
          }}
        >
          <h2 id="refresh-document-title" className="border-b border-gm-border-subtle pb-3 text-heading font-bold">刷新文档？</h2>
          <p className="py-4 text-gm-text-secondary">当前文档有未保存的修改。刷新将放弃这些修改并重新读取磁盘文件。</p>
          <div className="flex justify-end gap-2 border-t border-gm-border-subtle pt-3">
            <button autoFocus type="button" disabled={refreshClosing} className="rounded-lg px-4 py-2 text-gm-text hover:bg-gm-surface-hover" onClick={() => closeRefreshDialog()}>取消</button>
            <button type="button" disabled={refreshClosing} className="rounded-lg px-4 py-2 text-gm-error hover:bg-gm-surface-hover" onClick={() => closeRefreshDialog(true)}>刷新并放弃修改</button>
          </div>
        </div>
      </div>
    </div>
  )

  return { showRefresh, canRefresh, requestRefresh, refreshDialog }
}
