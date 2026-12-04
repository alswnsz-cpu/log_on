import { useState, useEffect, useCallback, useRef, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/useAuth'
import { useDialog } from '../components/dialog-context'
import NewsScrapTasks from '../components/NewsScrapTasks'
import InsightAttachments from '../components/InsightAttachments'
import { ACCEPT, validateFiles, uploadAttachments, removePostAttachments } from '../lib/insightAttachments'

const categories = ['해운·항만', '항공', 'SCM', '유통', '무역', '물류기술', '기타']
type Comment = { id: string; author: string; content: string; own: boolean }
type Insight = { id: string; title: string; category: string; source: string; url: string; summary: string; implication: string; author: string; date: string; liked: boolean; likes: number; saved: boolean; comments: Comment[]; own: boolean }
const empty = { title: '', category: categories[0], source: '', url: '', summary: '', implication: '', date: new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }) }
export default function LogisticsInsight() {
  const { profile } = useAuth()
  const dialog = useDialog()
  const uid = profile?.id
  const officer = profile?.role === 'officer'
  const actionLock = useRef(false)
  const [attachmentBusy, setAttachmentBusy] = useState(false)
  const [attachmentRefresh, setAttachmentRefresh] = useState(0)
  const [items, setItems] = useState<Insight[]>([])
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [commentEdit, setCommentEdit] = useState<string | null>(null)
  const [commentText, setCommentText] = useState('')
  const [selectedPost, setSelectedPost] = useState<string | null>(null)
  const load = useCallback(async (target: string | null = selectedPost) => {
    if (!uid || profile?.status !== 'approved') return false
    const [p,c,l,b,n] = await Promise.all([
      target
        ? supabase.from('insight_posts').select('*').eq('id', target)
        : supabase.from('insight_posts').select('*').order('created_at',{ascending:false}).limit(100),
      target
        ? supabase.from('insight_comments').select('*').eq('post_id', target).order('created_at').limit(1000)
        : supabase.from('insight_comments').select('*').order('created_at').limit(1000),
      target
        ? supabase.from('insight_likes').select('post_id,user_id').eq('post_id', target).limit(1000)
        : supabase.from('insight_likes').select('post_id,user_id').limit(1000),
      target
        ? supabase.from('insight_bookmarks').select('post_id').eq('user_id',uid).eq('post_id',target).limit(1000)
        : supabase.from('insight_bookmarks').select('post_id').eq('user_id',uid).limit(1000),
      supabase.from('profiles').select('id,name').limit(1000),
    ])
    if (p.error || c.error || l.error || b.error || n.error) {
      setReady(false); setNotice('데이터를 불러오지 못했습니다. SQL 적용 여부와 권한을 확인해 주세요.'); return false
    }
    const names = new Map((n.data ?? []).map(x => [x.id,x.name]))
    setItems((p.data ?? []).map(x => ({id:x.id,title:x.title,category:x.category,source:x.source,url:x.source_url,summary:x.summary,implication:x.takeaway,author:names.get(x.user_id) ?? '이름 미확인',date:x.article_date,own:x.user_id===uid,liked:(l.data ?? []).some(y=>y.post_id===x.id&&y.user_id===uid),likes:(l.data ?? []).filter(y=>y.post_id===x.id).length,saved:(b.data ?? []).some(y=>y.post_id===x.id),comments:(c.data ?? []).filter(y=>y.post_id===x.id).map(y=>({id:y.id,author:names.get(y.user_id) ?? '이름 미확인',content:y.content,own:y.user_id===uid}))})))
    setReady(true); setNotice(''); return true
  }, [uid, profile?.status, selectedPost])
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load])
  async function mutate(run: () => PromiseLike<{error: unknown; data: unknown}>) {
    if (!ready || busy || attachmentBusy || actionLock.current || !uid) return false
    actionLock.current = true
    setBusy(true); setNotice('')
    try {
      const result = await run()
      if (result.error || !Array.isArray(result.data) || !result.data.length) {setNotice('저장하지 못했습니다. 권한 또는 입력값을 확인해 주세요.'); return false}
      await load(); setTaskRefresh(v => v + 1); return true
    } catch {setNotice('요청에 실패했습니다. 다시 확인해 주세요.');return false}
    finally {actionLock.current = false; setBusy(false)}
  }
  async function toggle(item: Insight, table: 'insight_likes' | 'insight_bookmarks', active: boolean) {
    await mutate(() => active ? supabase.from(table).delete().eq('post_id',item.id).eq('user_id',uid!).select('post_id') : supabase.from(table).insert({post_id:item.id}).select('post_id'))
  }
  async function remove(table: 'insight_posts' | 'insight_comments', id: string) {
    if (!ready || busy || attachmentBusy || actionLock.current || !uid) return
    if (!await dialog.confirm({message:'정말 삭제할까요?',danger:true})) return

    if (table === 'insight_comments') {
      await mutate(() => supabase.from(table).delete().eq('id',id).select('id'))
      return
    }

    if (actionLock.current) return
    actionLock.current = true
    setBusy(true)
    setNotice('')

    try {
      await removePostAttachments(id)

      const result = await supabase.from('insight_posts').delete().eq('id',id).select('id')
      if (result.error || !result.data?.length) {
        throw new Error('게시물 삭제에 실패했습니다.')
      }

      setSelectedPost(null)
      await load()
      setTaskRefresh(v => v + 1)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '첨부파일 또는 게시물 삭제에 실패했습니다.')
      setAttachmentRefresh(v => v + 1)
    } finally {
      actionLock.current = false
      setBusy(false)
    }
  }
  const [sort, setSort] = useState('latest')
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('전체')
  const [onlySaved, setOnlySaved] = useState(false)
  const [form, setForm] = useState(empty)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [taskId, setTaskId] = useState<string | null>(null)
  const [attachmentFiles, setAttachmentFiles] = useState<File[]>([])
  const [attachmentKey, setAttachmentKey] = useState(0)
  const [taskRefresh, setTaskRefresh] = useState(0)
  const [error, setError] = useState('')
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const shown = items.filter(item => selectedPost ? item.id === selectedPost : (category === '전체' || item.category === category) && (!onlySaved || item.saved) && [item.title, item.author, item.summary, item.source, item.implication].join(' ').toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => sort === 'likes' ? b.likes - a.likes || b.date.localeCompare(a.date) : b.date.localeCompare(a.date))
  async function submit(e: FormEvent) {
    e.preventDefault()
    const invalidFiles = validateFiles(attachmentFiles)
    if (invalidFiles) return setError(invalidFiles)
    let savedPostId: string | null = editing
    const values = { ...form, title: form.title.trim(), source: form.source.trim(), url: form.url.trim(), summary: form.summary.trim(), implication: form.implication.trim() }
    if (!values.title || !values.source || !values.summary || !values.url) return setError('제목, 출처, 원문 링크, 요약을 입력해 주세요.')
    try { if (!['http:', 'https:'].includes(new URL(values.url).protocol)) throw new Error() } catch { return setError('http 또는 https 원문 링크를 입력해 주세요.') }
    const payload = {title:values.title,category:values.category,source:values.source,source_url:values.url,summary:values.summary,takeaway:values.implication,article_date:values.date}
    if (busy || attachmentBusy || actionLock.current || !ready) return
    actionLock.current = true
    setBusy(true)
    try {
    if (taskId && !editing) {
      try {
        const result = await supabase.rpc('submit_news_scrap_task', {
          p_task_id: taskId,
          p_title: values.title,
          p_category: values.category,
          p_source: values.source,
          p_source_url: values.url,
          p_article_date: values.date,
          p_summary: values.summary,
          p_takeaway: values.implication,
        })
        if (result.error || !result.data) {
          setError(result.error?.message ?? '업무 제출에 실패했습니다.')
          return
        }
        savedPostId = String(result.data)
        await load()
        setTaskRefresh(v => v + 1)
      } catch {
        setError('업무 제출 요청에 실패했습니다.')
        return
      }
    } else {
      try {
        const result = editing
          ? await supabase.from('insight_posts').update(payload).eq('id', editing).select('id').single()
          : await supabase.from('insight_posts').insert(payload).select('id').single()

        if (result.error || !result.data) {
          setError('스크랩 저장에 실패했습니다.')
          return
        }

        savedPostId = result.data.id
        await load()
        setTaskRefresh(v => v + 1)
      } catch {
        setError('스크랩 저장 요청에 실패했습니다.')
        return
      }
    }
    let attachmentNotice = ''

    if (savedPostId && uid && attachmentFiles.length) {
      setBusy(true)

      try {
        const failed = await uploadAttachments(uid, savedPostId, attachmentFiles)
        if (failed.length) {
          attachmentNotice = '게시물은 저장되었습니다. 일부 파일 등록 실패: ' + failed.join(' / ')
        }
      } catch {
        attachmentNotice = '게시물은 저장되었습니다. 첨부파일은 게시물에서 다시 등록해 주세요.'
      }
    }

    setAttachmentRefresh(v => v + 1)
    await load(null)
    setAttachmentFiles([])
    setAttachmentKey(v => v + 1)
    setTaskId(null)
    setSelectedPost(null)
    if (attachmentNotice) setNotice(attachmentNotice)
    setForm(empty); setEditing(null); setOpen(false); setError('')
    } finally {
      actionLock.current = false
      setBusy(false)
    }
  }
  if (!uid || profile?.status !== 'approved') return <section className="card">승인된 회원만 이용할 수 있습니다.</section>
  return <>
    <NewsScrapTasks
      disabled={busy || attachmentBusy || !ready}
      refreshKey={taskRefresh}
      onSubmitTask={id => {
        setAttachmentFiles([])
        setAttachmentKey(v => v + 1)
        setTaskId(id)
        setEditing(null)
        setForm(empty)
        setError('')
        setOpen(true)
        requestAnimationFrame(() => document.getElementById('scrap-editor')?.scrollIntoView({ behavior: 'smooth' }))
      }}
      onViewPost={id => {
        setSelectedPost(id)
        requestAnimationFrame(() => document.getElementById('scrap-editor')?.scrollIntoView({ behavior: 'smooth' }))
      }}
    />
    <section className="card" id="scrap-editor">
      <div className="section-head"><h2>뉴스 스크랩</h2><button className="btn btn-sm" disabled={!ready || busy || attachmentBusy} onClick={() => { setAttachmentFiles([]); setAttachmentKey(v => v + 1); setOpen(!open); setTaskId(null); setEditing(null); setForm(empty); setError('') }}>{open ? '닫기' : '+ 스크랩 제출'}</button></div>
      <p>물류 산업의 흐름을 함께 읽다.</p><p className="hint">승인된 회원의 물류 지식 공유 공간입니다. 최근 게시물 최대 100건, 댓글·좋아요·북마크는 최대 1000건 조회 기준입니다.</p>
      <div style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:8,margin:'12px 0'}}>{[['전체 스크랩', items.length], ['내 제출', items.filter(i => i.own).length], ['내 북마크', items.filter(i => i.saved).length]].map(([label, count]) => <div className="card" style={{padding:10,minWidth:0,overflowWrap:'anywhere'}} key={label}><p className="hint">{label}</p><h2>{count}</h2></div>)}</div>
      {notice && <p className="msg error" role="alert">{notice}</p>}
      {!ready && <button className="btn btn-sm" onClick={() => void load()}>다시 불러오기</button>}
            {selectedPost && <div className="actions">
        <button className="btn btn-sm" onClick={() => setSelectedPost(null)}>전체 스크랩 보기</button>
      </div>}
      {open && <form className="form" onSubmit={submit}>
        <fieldset disabled={busy || attachmentBusy} style={{border:0,padding:0,margin:0,minWidth:0}}>
        <h3>{taskId ? '지정 업무 스크랩 제출' : editing ? '스크랩 수정' : '자유 스크랩 제출'}</h3>
        <label>기사 제목<input required maxLength={200} value={form.title} onChange={e => setForm({...form,title:e.target.value})}/></label>
        <label>분야<select value={form.category} onChange={e => setForm({...form,category:e.target.value})}>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
        <label>출처<input required maxLength={100} value={form.source} onChange={e => setForm({...form,source:e.target.value})}/></label>
        <label>원문 링크<input required type="url" maxLength={2000} value={form.url} onChange={e => setForm({...form,url:e.target.value})}/></label>
        <label>기사 발행일<input type="date" required value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/></label>
        <label>핵심 내용<textarea required rows={4} maxLength={3000} value={form.summary} onChange={e => setForm({...form,summary:e.target.value})}/></label>
        <label>시사점<textarea rows={3} maxLength={2000} value={form.implication} onChange={e => setForm({...form,implication:e.target.value})}/></label>
        {!editing && (
          <label>
            첨부파일 (선택, 최대 5개 / 파일당 10MB)
            <input
              key={attachmentKey}
              type="file"
              accept={ACCEPT}
              multiple
              disabled={busy}
              onChange={e => {
                const files = Array.from(e.target.files ?? [])
                const invalid = validateFiles(files)
                setError(invalid ?? '')
                setAttachmentFiles(invalid ? [] : files)
                if (invalid) setAttachmentKey(v => v + 1)
              }}
            />
          </label>
        )}
        {attachmentFiles.map((file, i) => <p className="hint" key={i}>{file.name}</p>)}
        {editing && <p className="hint">첨부파일은 게시물 하단에서 추가하거나 삭제할 수 있습니다.</p>}
        {error && <p className="msg error" role="alert">{error}</p>}<button className="btn" disabled={!ready || busy || attachmentBusy}>{busy ? '처리 중...' : editing ? '수정 저장' : '제출'}</button>
        </fieldset>
      </form>}
      <div className="form"><label>검색<input placeholder="제목, 키워드, 작성자" value={query} onChange={e => setQuery(e.target.value)}/></label></div>
      <div className="day-picker" style={{flexWrap:'wrap',marginTop:12}}>{['전체', ...categories].map(c => <button key={c} className={category === c ? 'chip on' : 'chip'} onClick={() => setCategory(c)}>{c}</button>)}<button className={onlySaved ? 'chip on' : 'chip'} onClick={() => setOnlySaved(!onlySaved)}>내 북마크</button></div>
      <div className="form" style={{marginTop:10}}><label>정렬<select value={sort} onChange={e => setSort(e.target.value)}><option value="latest">최신순</option><option value="likes">좋아요순</option></select></label></div>
    </section>
    {shown.length === 0 && <section className="card">해당하는 스크랩이 없습니다.</section>}
    {shown.map(item => <section key={item.id} className="card" style={{overflowWrap:'anywhere',marginTop:12}}>
      <div className="section-head"><span className="badge">{item.category}</span><button className="btn btn-sm" aria-label={item.saved ? '북마크 해제' : '북마크 등록'} title={item.saved ? '북마크 해제' : '북마크 등록'} aria-pressed={item.saved} disabled={!ready || busy || attachmentBusy} onClick={() => void toggle(item,'insight_bookmarks',item.saved)}><svg width="18" height="20" viewBox="0 0 24 24" aria-hidden="true" style={{verticalAlign:'middle'}}><path d="M6 3h12v18l-6-4-6 4z" stroke="currentColor" strokeWidth="2" fill={item.saved?'currentColor':'none'}/></svg></button></div>
      <h2>{item.title}</h2><p className="hint">{item.date} · {item.author} · {item.source}</p><p style={{whiteSpace:'pre-wrap'}}>{item.summary}</p>
      <InsightAttachments
        key={item.id + ':' + attachmentRefresh}
        postId={item.id}
        uid={uid}
        own={item.own}
        officer={officer}
        disabled={busy || attachmentBusy}
        onBusyChange={setAttachmentBusy}
      />
      {item.implication && <div className="card" style={{padding:12,margin:'10px 0',boxShadow:'none'}}><strong>핵심 시사점</strong><p style={{whiteSpace:'pre-wrap'}}>{item.implication}</p></div>}
      {/^https?:\/\//i.test(item.url) && <p><a href={item.url} target="_blank" rel="noopener noreferrer">원문 보기 ↗</a></p>}
      <div className="actions" style={{flexWrap:'wrap'}}><button className="btn btn-sm" aria-pressed={item.liked} disabled={!ready || busy || attachmentBusy} onClick={() => void toggle(item,'insight_likes',item.liked)}>{item.liked?'♥':'♡'} 좋아요 {item.likes}</button><button className="btn btn-sm" aria-expanded={!!expanded[item.id]} onClick={() => setExpanded(old => ({...old,[item.id]:!old[item.id]}))}>댓글 {item.comments.length} {expanded[item.id]?'▴':'▾'}</button>{item.own && <><button className="btn btn-sm" disabled={busy || attachmentBusy} onClick={() => {setForm({title:item.title,category:item.category,source:item.source,url:item.url,summary:item.summary,implication:item.implication,date:item.date});setAttachmentFiles([]);setAttachmentKey(v => v + 1);setTaskId(null);setEditing(item.id);setOpen(true);setError('');window.scrollTo(0,0)}}>스크랩 수정</button></>}{(item.own || officer) && <button className="btn btn-sm" disabled={!ready || busy || attachmentBusy} onClick={() => void remove('insight_posts',item.id)}>스크랩 삭제</button>}</div>
      {expanded[item.id] && <>
      {item.comments.map(c => <div key={c.id} style={{marginTop:8}}><strong>{c.author}</strong><p style={{whiteSpace:'pre-wrap'}}>{c.content}</p>{c.own && <button className="btn btn-sm" onClick={()=>{setCommentEdit(c.id);setCommentText(c.content)}}>수정</button>} {(c.own || officer) && <button className="btn btn-sm" disabled={!ready || busy || attachmentBusy} onClick={()=>void remove('insight_comments',c.id)}>삭제</button>}{commentEdit===c.id && <form className="form" onSubmit={async e=>{e.preventDefault();if(await mutate(()=>supabase.from('insight_comments').update({content:commentText.trim()}).eq('id',c.id).select('id')))setCommentEdit(null)}}><textarea required maxLength={1000} value={commentText} onChange={e=>setCommentText(e.target.value)}/><button className="btn btn-sm" disabled={!ready || busy || attachmentBusy || !commentText.trim()}>저장</button><button type="button" className="btn btn-sm" onClick={()=>setCommentEdit(null)}>취소</button></form>}</div>)}
      <form className="form" onSubmit={async e => {e.preventDefault();const content=(drafts[item.id]??'').trim();if(!content)return;if(await mutate(()=>supabase.from('insight_comments').insert({post_id:item.id,content}).select('id')))setDrafts(old=>({...old,[item.id]:''}))}}><label>의견 남기기<textarea rows={2} maxLength={1000} value={drafts[item.id]??''} onChange={e=>setDrafts(old=>({...old,[item.id]:e.target.value}))}/></label><button className="btn btn-sm" disabled={!ready || busy || attachmentBusy || !(drafts[item.id]??'').trim()}>댓글 등록</button></form>
      </>}
    </section>)}
  </>
}
