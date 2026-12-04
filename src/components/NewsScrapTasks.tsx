import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/useAuth'
import { useDialog } from './dialog-context'
import { useLayoutContext } from './layout-context'
import { mondayOf, todayKst } from '../lib/contentPlanner'
import { addDays } from '../lib/calendar'

interface Task {
  id: string
  title: string
  description: string
  assignee_id: string | null
  week_start: string
  submission_post_id: string | null
  submitted_at: string | null
}

interface Person {
  id: string
  name: string
}

interface Props {
  onSubmitTask: (id: string) => void
  onViewPost: (id: string) => void
  refreshKey: number
  disabled: boolean
}

export default function NewsScrapTasks({
  onSubmitTask,
  onViewPost,
  refreshKey,
  disabled,
}: Props) {
  const { profile } = useAuth()
  const { alumni } = useLayoutContext()
  const dialog = useDialog()

  const requestId = useRef(0)
  const actionLock = useRef(false)
  const [week, setWeek] = useState(() => mondayOf(todayKst()))
  const [tasks, setTasks] = useState<Task[]>([])
  const [people, setPeople] = useState<Person[]>([])
  const [assignable, setAssignable] = useState<Person[]>([])
  const [canView, setCanView] = useState(false)
  const [canManage, setCanManage] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [onlyMine, setOnlyMine] = useState(false)
  const [form, setForm] = useState<{
    id: string | null
    title: string
    description: string
    assignee: string
    week: string
    submitted: boolean
  } | null>(null)

  const load = useCallback(async () => {
    if (alumni || !profile?.id) return
    const current = ++requestId.current
    setLoading(true)
    setError('')

    try {
      const [view, manage] = await Promise.all([
        supabase.rpc('can_view_news_scrap_tasks'),
        supabase.rpc('can_manage_news_scrap_tasks'),
      ])

      if (current !== requestId.current) return
      if (view.error || manage.error) {
        throw new Error('업무 권한을 확인하지 못했습니다.')
      }

      setCanView(view.data === true)
      setCanManage(manage.data === true)

      if (view.data !== true) {
        setTasks([])
        return
      }

      const [t, p, a] = await Promise.all([
        supabase.from('news_scrap_tasks')
          .select('id,title,description,assignee_id,week_start,submission_post_id,submitted_at')
          .eq('week_start', week)
          .order('created_at'),
        supabase.from('profiles')
          .select('id,name')
          .eq('status', 'approved')
          .order('name'),
        supabase.from('member_alumni').select('user_id'),
      ])

      if (current !== requestId.current) return
      if (t.error || p.error || a.error) {
        throw new Error('뉴스 스크랩 업무를 불러오지 못했습니다.')
      }

      const members = (p.data ?? []) as Person[]
      const alumniIds = new Set((a.data ?? []).map(x => x.user_id))

      setTasks((t.data ?? []) as Task[])
      setPeople(members)
      setAssignable(members.filter(x => !alumniIds.has(x.id)))
    } catch (err) {
      if (current !== requestId.current) return
      setTasks([])
      setCanManage(false)
      setError(err instanceof Error ? err.message : '조회에 실패했습니다.')
    } finally {
      if (current === requestId.current) setLoading(false)
    }
  }, [alumni, profile?.id, week])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load, refreshKey])

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!form || busy || disabled || loading || actionLock.current || !canManage) return

    if (!form.title.trim() || (!form.assignee && !form.submitted)) {
      setError('업무 제목과 담당자를 입력해 주세요.')
      return
    }

    if (actionLock.current) return
    actionLock.current = true
    setBusy(true)
    setError('')

    try {
      const values = {
        p_title: form.title.trim(),
        p_description: form.description.trim(),
        p_assignee_id: form.assignee || null,
        p_week_start: form.week,
      }

      const result = form.id
        ? await supabase.rpc('update_news_scrap_task', {
            ...values,
            p_task_id: form.id,
          })
        : await supabase.rpc('create_news_scrap_task', values)

      if (result.error || !result.data) {
        throw new Error(result.error?.message ?? '업무 저장 실패')
      }

      setForm(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : '저장 실패')
    } finally {
      actionLock.current = false
      setBusy(false)
    }
  }

  async function remove(task: Task) {
    if (busy || disabled || loading || actionLock.current || !canManage || task.submission_post_id) return

    if (!await dialog.confirm({
      title: '업무 삭제',
      message: `"${task.title}" 업무를 삭제할까요?`,
      danger: true,
    })) return

    if (actionLock.current) return
    actionLock.current = true
    setBusy(true)
    setError('')

    try {
      const result = await supabase.rpc('delete_news_scrap_task', {
        p_task_id: task.id,
      })

      if (result.error || !result.data) {
        throw new Error(result.error?.message ?? '삭제 실패')
      }

      setForm(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : '삭제 실패')
    } finally {
      actionLock.current = false
      setBusy(false)
    }
  }

  function moveWeek(next: string) {
    if (busy || disabled || actionLock.current) return
    if (next === week) return
    requestId.current++
    setLoading(true)
    setForm(null)
    setTasks([])
    setWeek(next)
  }

  if (alumni) return null

  if (!loading && !canView && !error) return null

  const completed = tasks.filter(t => t.submission_post_id).length
  const shown = onlyMine
    ? tasks.filter(t => t.assignee_id === profile?.id)
    : tasks

  const nameOf = (id: string | null) =>
    id ? people.find(p => p.id === id)?.name ?? '이전 부원' : '담당자 없음'

  return (
    <section className="card" style={{ marginBottom: 12 }}>
      <div className="section-head">
        <h2>주간 뉴스 스크랩 업무</h2>
        {canManage && !form && (
          <button className="btn btn-sm" disabled={busy || loading || disabled}
            onClick={() => setForm({
              id: null,
              title: '',
              description: '',
              assignee: '',
              week,
              submitted: false,
            })}>
            + 업무 배정
          </button>
        )}
      </div>

      <p className="hint">주차별 담당 업무와 제출 현황을 확인하세요.</p>

      <div className="section-head" style={{ flexWrap: 'wrap' }}>
        <strong>{week} ~ {addDays(week, 6)}</strong>
        <div className="cal-nav">
          <button className="btn btn-sm btn-ghost" disabled={busy || disabled}
            onClick={() => moveWeek(addDays(week, -7))}>‹</button>
          <button className="btn btn-sm btn-ghost" disabled={busy || disabled}
            onClick={() => moveWeek(mondayOf(todayKst()))}>이번 주</button>
          <button className="btn btn-sm btn-ghost" disabled={busy || disabled}
            onClick={() => moveWeek(addDays(week, 7))}>›</button>
        </div>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3,minmax(0,1fr))',
        gap: 8,
        margin: '12px 0',
      }}>
        {[
          ['전체 업무', tasks.length],
          ['제출 완료', completed],
          ['미제출', tasks.length - completed],
        ].map(([label, count]) => (
          <div className="card" style={{ padding: 10 }} key={label}>
            <p className="hint">{label}</p>
            <h2>{count}</h2>
          </div>
        ))}
      </div>

      {error && <p className="msg error" role="alert">{error}</p>}

      {error && !form && (
        <button className="btn btn-sm" onClick={() => void load()}>
          다시 불러오기
        </button>
      )}

      {form && canManage && (
        <form className="form" onSubmit={save}>
          <label>업무 제목
            <input required maxLength={200} value={form.title}
              onChange={e => setForm({ ...form, title: e.target.value })} />
          </label>

          <label>업무 설명
            <textarea rows={3} maxLength={2000} value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })} />
          </label>

          <label>담당자
            <select required={!form.submitted}
              disabled={form.submitted}
              value={form.assignee}
              onChange={e => setForm({ ...form, assignee: e.target.value })}>
              <option value="">담당자 선택</option>
              {form.assignee && !assignable.some(p => p.id === form.assignee) && (
                <option value={form.assignee} disabled>
                  {nameOf(form.assignee)}
                </option>
              )}
              {assignable.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </label>

          <label>해당 주차 (월요일)
            <input type="date" required value={form.week}
              onChange={e => setForm({
                ...form,
                week: e.target.value ? mondayOf(e.target.value) : '',
              })} />
          </label>

          <div className="actions">
            <button className="btn" disabled={busy || disabled}>
              {busy ? '저장 중...' : '저장'}
            </button>
            <button type="button" className="btn btn-ghost"
              disabled={busy || disabled} onClick={() => setForm(null)}>취소</button>
          </div>
        </form>
      )}

      <button className={onlyMine ? 'chip on' : 'chip'}
        aria-pressed={onlyMine}
        onClick={() => setOnlyMine(v => !v)}>
        내 업무만 보기
      </button>

      {loading ? <p>불러오는 중...</p> : shown.length === 0 ? (
        <p className="hint">해당 주차에 등록된 업무가 없습니다.</p>
      ) : (
        <div className="post-list">
          {shown.map(task => (
            <div className="post-item" key={task.id}>
              <div className="section-head">
                <h3 className="post-title">{task.title}</h3>
                <span className={task.submission_post_id ? 'badge ok' : 'badge warn'}>
                  {task.submission_post_id ? '제출 완료' : '미제출'}
                </span>
              </div>

              <p className="hint">담당자: {nameOf(task.assignee_id)}</p>

              {task.description && (
                <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {task.description}
                </p>
              )}

              <div className="actions" style={{ flexWrap: 'wrap' }}>
                {task.submission_post_id ? (
                  <button className="btn btn-sm" disabled={busy || disabled}
                    onClick={() => onViewPost(task.submission_post_id!)}>
                    제출 게시물 보기
                  </button>
                ) : task.assignee_id === profile?.id && (
                  <button className="btn btn-sm" disabled={busy || disabled}
                    onClick={() => onSubmitTask(task.id)}>
                    스크랩 제출
                  </button>
                )}

                {canManage && (
                  <>
                    <button className="btn btn-sm btn-ghost"
                      disabled={busy || disabled}
                      onClick={() => setForm({
                        id: task.id,
                        title: task.title,
                        description: task.description,
                        assignee: task.assignee_id ?? '',
                        week: task.week_start,
                        submitted: Boolean(task.submission_post_id),
                      })}>수정</button>

                    {!task.submission_post_id && (
                      <button className="btn btn-sm btn-ghost btn-danger"
                        disabled={busy || disabled}
                        onClick={() => void remove(task)}>삭제</button>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}