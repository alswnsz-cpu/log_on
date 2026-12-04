import { useCallback, useEffect, useRef, useState } from 'react'
import { useDialog } from './dialog-context'
import {
  ACCEPT,
  loadAttachments,
  uploadAttachments,
  removeAttachment,
  downloadAttachment,
  getPreviewUrl,
  validateFiles,
  formatSize,
  isImage,
  type InsightAttachment,
} from '../lib/insightAttachments'

type Props = {
  postId: string
  uid: string
  own: boolean
  officer: boolean
  disabled?: boolean
  onBusyChange: (busy: boolean) => void
}

function AttachmentImage({ file }: { file: InsightAttachment }) {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true

    async function refresh() {
      try {
        const next = await getPreviewUrl(file)
        if (active) {
          setUrl(next)
          setFailed(false)
        }
      } catch {
        if (active) setFailed(true)
      }
    }

    void refresh()
    const timer = window.setInterval(refresh, 480000)

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [file])

  if (failed) return <p className="hint">이미지를 불러오지 못했습니다.</p>
  if (!url) return <p className="hint">이미지 불러오는 중...</p>

  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      <img
        src={url}
        alt={file.file_name}
        loading="lazy"
        style={{
          display: 'block',
          maxWidth: '100%',
          maxHeight: 280,
          objectFit: 'contain',
          borderRadius: 10,
          marginBottom: 8,
        }}
      />
    </a>
  )
}

export default function InsightAttachments({
  postId, uid, own, officer, disabled, onBusyChange,
}: Props) {
  const dialog = useDialog()
  const [items, setItems] = useState<InsightAttachment[]>([])
  const [files, setFiles] = useState<File[]>([])
  const [fileKey, setFileKey] = useState(0)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [open, setOpen] = useState(false)

  const actionLock = useRef(false)
  const locked = busy || disabled

  const load = useCallback(async () => {
    try {
      setItems(await loadAttachments(postId))
      setReady(true)
    } catch {
      setReady(false)
      setError('첨부파일 목록을 불러오지 못했습니다.')
    }
  }, [postId])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load])

  async function upload() {
    if (!own || locked || actionLock.current || !ready || !files.length) return

    const invalid = validateFiles(files, items.length)
    if (invalid) {
      setError(invalid)
      return
    }

    if (actionLock.current) return
    actionLock.current = true
    onBusyChange(true)
    setBusy(true)
    setError('')
    setNotice('')

    try {
      const failed = await uploadAttachments(uid, postId, files)

      setFiles([])
      setFileKey(v => v + 1)

      if (failed.length) {
        setError('일부 파일 등록 실패. 등록된 목록을 확인하고 실패한 파일만 다시 선택해 주세요. ' + failed.join(' / '))
      } else {
        setNotice('첨부파일 등록 완료')
        setOpen(false)
      }
    } catch {
      setError('첨부파일 등록에 실패했습니다. 목록을 확인해 주세요.')
    } finally {
      await load()
      actionLock.current = false
      onBusyChange(false)
      setBusy(false)
    }
  }

  async function remove(file: InsightAttachment) {
    if ((!own && !officer) || locked || actionLock.current) return

    if (!await dialog.confirm({
      message: `${file.file_name} 파일을 삭제할까요?`,
      danger: true,
    })) return

    if (actionLock.current) return
    actionLock.current = true
    onBusyChange(true)
    setBusy(true)
    setError('')
    setNotice('')

    try {
      await removeAttachment(file)
      setNotice('첨부파일을 삭제했습니다.')
    } catch (err) {
      setError(err instanceof Error ? err.message : '파일 삭제 실패')
    } finally {
      await load()
      actionLock.current = false
      onBusyChange(false)
      setBusy(false)
    }
  }

  async function download(file: InsightAttachment) {
    setError('')
    try {
      await downloadAttachment(file)
    } catch {
      setError('첨부파일 다운로드에 실패했습니다.')
    }
  }

  return (
    <div style={{
      marginTop: 16,
      paddingTop: 12,
      borderTop: '1px solid #dce4ef',
    }}>
      <div className="section-head">
        <strong>첨부파일 ({items.length}/5)</strong>

        {own && ready && items.length < 5 && (
          <button
            type="button"
            className="btn btn-sm"
            disabled={locked}
            onClick={() => setOpen(v => !v)}
          >
            {open ? '닫기' : '+ 파일 추가'}
          </button>
        )}
      </div>

      {error && <p className="msg error" role="alert">{error}</p>}
      {notice && <p className="hint">{notice}</p>}

      {!ready && (
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => void load()}
        >
          다시 불러오기
        </button>
      )}

      {open && own && ready && (
        <div className="form" style={{ margin: '12px 0' }}>
          <label>
            이미지 및 문서 (최대 5개, 파일당 10MB)
            <input
              key={fileKey}
              type="file"
              accept={ACCEPT}
              multiple
              disabled={locked}
              onChange={e => {
                const selected = Array.from(e.target.files ?? [])
                const invalid = validateFiles(selected, items.length)

                setError(invalid ?? '')
                setFiles(invalid ? [] : selected)

                if (invalid) setFileKey(v => v + 1)
              }}
            />
          </label>

          {files.map((file, i) => (
            <p className="hint" key={i}>
              {file.name} ({formatSize(file.size)})
            </p>
          ))}

          <button
            type="button"
            className="btn"
            disabled={locked || !files.length}
            onClick={() => void upload()}
          >
            {busy ? '처리 중...' : '첨부파일 등록'}
          </button>
        </div>
      )}

      {ready && !items.length && (
        <p className="hint">등록된 첨부파일이 없습니다.</p>
      )}

      {items.map(file => (
        <div
          key={file.id}
          style={{
            padding: 12,
            marginTop: 8,
            border: '1px solid #dce4ef',
            borderRadius: 10,
            overflowWrap: 'anywhere',
          }}
        >
          {isImage(file) && <AttachmentImage file={file} />}

          <strong>{file.file_name}</strong>
          <p className="hint">{formatSize(file.size_bytes)}</p>

          <div className="actions">
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              disabled={locked}
              onClick={() => void download(file)}
            >
              다운로드
            </button>

            {(own || officer) && (
              <button
                type="button"
                className="btn btn-sm btn-ghost btn-danger"
                disabled={locked}
                onClick={() => void remove(file)}
              >
                삭제
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}