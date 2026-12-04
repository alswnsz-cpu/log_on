import { supabase } from './supabase'

export const INSIGHT_BUCKET = 'logon-insights'
export const MAX_FILES = 5
export const MAX_BYTES = 10 * 1024 * 1024

export const MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  hwp: 'application/x-hwp',
  hwpx: 'application/hwp+zip',
}

export const ACCEPT = Object.keys(MIME)
  .map(ext => `.${ext}`).join(',')

export interface InsightAttachment {
  id: string
  post_id: string
  slot: number
  file_name: string
  storage_path: string
  size_bytes: number
  created_at: string
}

export function extension(name: string) {
  return name.split('.').pop()?.toLowerCase() ?? ''
}

export function isImage(file: InsightAttachment) {
  return ['jpg', 'jpeg', 'png', 'webp']
    .includes(extension(file.storage_path))
}

export function validateFiles(files: File[], existing = 0) {
  if (files.length + existing > MAX_FILES) {
    return '첨부파일은 최대 5개까지 가능합니다.'
  }

  for (const file of files) {
    if (!Object.prototype.hasOwnProperty.call(MIME, extension(file.name))) {
      return `지원하지 않는 파일 형식: ${file.name}`
    }

    if (file.size < 1 || file.size > MAX_BYTES) {
      return `파일당 10MB 이하만 가능합니다: ${file.name}`
    }

    if (file.name.length > 255) {
      return '파일 이름은 255자 이하여야 합니다.'
    }
  }

  return null
}

export async function loadAttachments(postId: string) {
  const result = await supabase
    .from('insight_attachments')
    .select('*')
    .eq('post_id', postId)
    .order('slot')

  if (result.error) throw result.error

  return (result.data ?? []) as InsightAttachment[]
}

export async function uploadAttachment(
  uid: string,
  postId: string,
  slot: number,
  file: File
) {
  const invalid = validateFiles([file])
  if (invalid) throw new Error(invalid)

  const ext = extension(file.name)
  const path = `${uid}/${postId}/${crypto.randomUUID()}.${ext}`

  const record = await supabase
    .from('insight_attachments')
    .insert({
      post_id: postId,
      slot,
      file_name: file.name,
      storage_path: path,
      size_bytes: file.size,
    })
    .select('*')
    .single()

  if (record.error || !record.data) {
    throw new Error('첨부파일 정보를 등록하지 못했습니다.')
  }

  const attachment = record.data as InsightAttachment

  try {
    // Normalize the multipart MIME type independently of the OS.
    const uploadFile = new File([file], file.name, {
      type: MIME[ext],
      lastModified: file.lastModified,
    })

    const uploaded = await supabase.storage
      .from(INSIGHT_BUCKET)
      .upload(path, uploadFile, {
        contentType: MIME[ext],
        upsert: false,
      })

    if (uploaded.error) throw uploaded.error

    return attachment
  } catch (error) {
    console.error('Insight upload failed', error)

    try {
      await removeAttachment(attachment)
    } catch (cleanupError) {
      console.error('Attachment cleanup failed', cleanupError)

      throw new Error(
        `${file.name}: 업로드 및 정리에 실패했습니다. 첨부 목록을 확인해 주세요.`
      )
    }

    throw new Error(`${file.name}: 업로드에 실패했습니다.`)
  }
}

export async function uploadAttachments(
  uid: string,
  postId: string,
  files: File[]
) {
  const existing = await loadAttachments(postId)
  const invalid = validateFiles(files, existing.length)

  if (invalid) throw new Error(invalid)

  const used = new Set(existing.map(file => file.slot))
  const failed: string[] = []

  for (const file of files) {
    const slot = [1, 2, 3, 4, 5].find(n => !used.has(n))

    if (!slot) {
      failed.push(`${file.name}: 첨부 공간 부족`)
      continue
    }

    try {
      await uploadAttachment(uid, postId, slot, file)
      used.add(slot)
    } catch (error) {
      failed.push(
        error instanceof Error ? error.message : file.name
      )

      const current = await loadAttachments(postId)
      used.clear()
      current.forEach(item => used.add(item.slot))
    }
  }

  return failed
}

export async function getPreviewUrl(file: InsightAttachment) {
  const result = await supabase.storage
    .from(INSIGHT_BUCKET)
    .createSignedUrl(file.storage_path, 600)

  if (result.error || !result.data) {
    throw new Error('이미지를 불러오지 못했습니다.')
  }

  return result.data.signedUrl
}

export async function downloadAttachment(file: InsightAttachment) {
  const result = await supabase.storage
    .from(INSIGHT_BUCKET)
    .download(file.storage_path)

  if (result.error || !result.data) {
    throw new Error('첨부파일을 다운로드하지 못했습니다.')
  }

  const url = URL.createObjectURL(result.data)
  const link = document.createElement('a')

  link.href = url
  link.download = file.file_name
  link.rel = 'noopener'

  document.body.appendChild(link)
  link.click()
  link.remove()

  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function removeAttachment(file: InsightAttachment) {
  const bucket = supabase.storage.from(INSIGHT_BUCKET)

  const removed = await bucket.remove([file.storage_path])

  if (removed.error) {
    throw new Error('저장소 파일 삭제에 실패했습니다.')
  }

  const absent = await supabase.rpc(
    'insight_attachment_file_absent',
    { p_path: file.storage_path }
  )

  if (absent.error || absent.data !== true) {
    throw new Error('저장소 파일 삭제 여부를 확인하지 못했습니다.')
  }

  const deleted = await supabase
    .from('insight_attachments')
    .delete()
    .eq('id', file.id)
    .select('id')

  if (deleted.error || !deleted.data?.length) {
    throw new Error('첨부파일 기록 삭제에 실패했습니다.')
  }
}

export async function removePostAttachments(postId: string) {
  const files = await loadAttachments(postId)

  for (const file of files) {
    await removeAttachment(file)
  }
}

export function formatSize(bytes: number) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  }

  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}
