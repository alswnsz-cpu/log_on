-- LOG:ON 뉴스 스크랩 업무 배정 및 제출 연결
-- SQL 39번 예정
-- 작성 중: 전체 검토 완료 전 실행 금지.
--
-- 선행 조건:
-- schema.sql
-- add_member_alumni.sql
-- add_content_permissions.sql
-- add_logistics_insight.sql
--
-- 기존 SQL 및 기존 뉴스 게시물 데이터는 변경하지 않는다.
-- 개인 테스트 DB에서 먼저 검증한다.
-- 운영 적용은 관리자 검토 및 백업 이후에만 수행한다.

begin;

-- ============================================================
-- [1] 뉴스 스크랩 업무 테이블
-- ============================================================

create table public.news_scrap_tasks (
  id uuid primary key default gen_random_uuid(),

  title text not null
    check (char_length(btrim(title)) between 1 and 200),

  description text not null default ''
    check (char_length(description) <= 2000),

  assignee_id uuid
    references public.profiles(id) on delete set null,

  week_start date not null
    check (extract(isodow from week_start) = 1),

  created_by uuid default auth.uid()
    references public.profiles(id) on delete set null,

  submission_post_id uuid unique
    references public.insight_posts(id) on delete set null,

  submitted_at timestamptz,

  created_at timestamptz not null default now(),

  updated_at timestamptz not null default now()
);

-- 주차별 업무 조회
create index news_scrap_tasks_week_idx
  on public.news_scrap_tasks(week_start);

-- 담당자별 업무 조회
create index news_scrap_tasks_assignee_idx
  on public.news_scrap_tasks(assignee_id, week_start);

-- 수정 시각 자동 갱신
create trigger news_scrap_tasks_touch
  before update on public.news_scrap_tasks
  for each row
  execute function public.touch_updated_at();

-- 권한 정책이 완성되기 전까지 모든 일반 접근 차단
alter table public.news_scrap_tasks
  enable row level security;

revoke all on public.news_scrap_tasks
  from public, anon, authenticated;

-- ============================================================
-- [2] 권한 함수 및 RLS 정책
-- 승인된 현재 부원만 업무 현황 열람 가능
create function public.can_view_news_scrap_tasks()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.can_view_content(), false);
$$;

-- 기존 관리자 권한과 현재 부원 여부를 함께 확인
create function public.can_manage_news_scrap_tasks()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.can_view_news_scrap_tasks()
    and coalesce(public.can_manage_content(), false);
$$;

-- 승인된 현재 부원만 업무 배정 대상이 될 수 있다.
create function public.is_news_scrap_assignee(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    p_user_id is not null
    and coalesce(
      public.is_content_assignee(p_user_id),
      false
    );
$$;

-- 기본 함수 실행 권한 제거
revoke all on function
  public.can_view_news_scrap_tasks()
  from public, anon, authenticated;

revoke all on function
  public.can_manage_news_scrap_tasks()
  from public, anon, authenticated;

revoke all on function
  public.is_news_scrap_assignee(uuid)
  from public, anon, authenticated;

-- 열람 및 관리 권한 확인 함수만 인증 회원에게 공개
grant execute on function
  public.can_view_news_scrap_tasks()
  to authenticated;

grant execute on function
  public.can_manage_news_scrap_tasks()
  to authenticated;

-- 담당자 검증 함수는 이후 내부 RPC에서만 사용한다.

-- 테이블 직접 조회만 허용한다.
grant select on public.news_scrap_tasks
  to authenticated;

-- 실제 조회 가능 여부는 RLS에서 확인한다.
create policy news_scrap_tasks_select
  on public.news_scrap_tasks
  for select
  to authenticated
  using (public.can_view_news_scrap_tasks());

-- INSERT, UPDATE, DELETE 권한과 정책은 부여하지 않는다.
-- 모든 업무 변경은 권한을 검증하는 RPC로만 처리한다.
-- ============================================================

-- ============================================================
-- [3] 업무 생성, 수정, 삭제 RPC
-- ------------------------------------------------------------
-- [3-A] 신규 뉴스 스크랩 업무 생성
-- ------------------------------------------------------------

create function public.create_news_scrap_task(
  p_title text,
  p_description text,
  p_assignee_id uuid,
  p_week_start date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_task_id uuid;
begin
  if not public.can_manage_news_scrap_tasks() then
    raise exception 'News scrap management permission required'
      using errcode = '42501';
  end if;

  if p_title is null
     or char_length(btrim(p_title)) not between 1 and 200 then
    raise exception 'Task title must contain 1 to 200 characters'
      using errcode = '22023';
  end if;

  if char_length(coalesce(p_description, '')) > 2000 then
    raise exception 'Task description exceeds 2000 characters'
      using errcode = '22023';
  end if;

  if not public.is_news_scrap_assignee(p_assignee_id) then
    raise exception 'Invalid news scrap assignee'
      using errcode = '22023';
  end if;

  if p_week_start is null
     or extract(isodow from p_week_start) <> 1 then
    raise exception 'Week start must be a Monday'
      using errcode = '22023';
  end if;

  insert into public.news_scrap_tasks (
    title,
    description,
    assignee_id,
    week_start,
    created_by
  )
  values (
    btrim(p_title),
    coalesce(p_description, ''),
    p_assignee_id,
    p_week_start,
    auth.uid()
  )
  returning id into v_task_id;

  return v_task_id;
end;
$$;

-- ------------------------------------------------------------
-- [3-B] 기존 뉴스 스크랩 업무 수정
-- ------------------------------------------------------------

create function public.update_news_scrap_task(
  p_task_id uuid,
  p_title text,
  p_description text,
  p_assignee_id uuid,
  p_week_start date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_task public.news_scrap_tasks%rowtype;
begin
  if not public.can_manage_news_scrap_tasks() then
    raise exception 'News scrap management permission required'
      using errcode = '42501';
  end if;

  select *
    into v_task
    from public.news_scrap_tasks
    where id = p_task_id
    for update;

  if not found then
    raise exception 'News scrap task not found'
      using errcode = 'P0002';
  end if;

  if v_task.submission_post_id is not null
     and p_assignee_id is distinct from v_task.assignee_id then
    raise exception 'Cannot change assignee after submission'
      using errcode = '22023';
  end if;

  if p_title is null
     or char_length(btrim(p_title)) not between 1 and 200 then
    raise exception 'Task title must contain 1 to 200 characters'
      using errcode = '22023';
  end if;

  if char_length(coalesce(p_description, '')) > 2000 then
    raise exception 'Task description exceeds 2000 characters'
      using errcode = '22023';
  end if;

  -- 미제출 업무는 유효한 현재 부원에게 배정해야 한다.
  -- 제출 완료 업무는 기존 담당자를 그대로 보존한다.
  if v_task.submission_post_id is null
     and not public.is_news_scrap_assignee(p_assignee_id) then
    raise exception 'Invalid news scrap assignee'
      using errcode = '22023';
  end if;

  if p_week_start is null
     or extract(isodow from p_week_start) <> 1 then
    raise exception 'Week start must be a Monday'
      using errcode = '22023';
  end if;

  update public.news_scrap_tasks
    set title = btrim(p_title),
        description = coalesce(p_description, ''),
        assignee_id = p_assignee_id,
        week_start = p_week_start
    where id = p_task_id;

  return p_task_id;
end;
$$;

-- ------------------------------------------------------------
-- [3-C] 미제출 뉴스 스크랩 업무 삭제
-- ------------------------------------------------------------

create function public.delete_news_scrap_task(
  p_task_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_task public.news_scrap_tasks%rowtype;
begin
  if not public.can_manage_news_scrap_tasks() then
    raise exception 'News scrap management permission required'
      using errcode = '42501';
  end if;

  select *
    into v_task
    from public.news_scrap_tasks
    where id = p_task_id
    for update;

  if not found then
    raise exception 'News scrap task not found'
      using errcode = 'P0002';
  end if;

  if v_task.submission_post_id is not null then
    raise exception 'Cannot delete a submitted news scrap task'
      using errcode = '22023';
  end if;

  delete from public.news_scrap_tasks
    where id = p_task_id;

  return p_task_id;
end;
$$;

-- ------------------------------------------------------------
-- 관리 RPC 실행 권한
-- ------------------------------------------------------------

revoke all on function
  public.create_news_scrap_task(text, text, uuid, date)
  from public, anon, authenticated;

revoke all on function
  public.update_news_scrap_task(uuid, text, text, uuid, date)
  from public, anon, authenticated;

revoke all on function
  public.delete_news_scrap_task(uuid)
  from public, anon, authenticated;

grant execute on function
  public.create_news_scrap_task(text, text, uuid, date)
  to authenticated;

grant execute on function
  public.update_news_scrap_task(uuid, text, text, uuid, date)
  to authenticated;

grant execute on function
  public.delete_news_scrap_task(uuid)
  to authenticated;

-- authenticated 실행 권한은 RPC 호출에 필요한 권한이다.
-- 실제 업무 변경은 각 RPC 내부 관리자 검증을 통과해야 한다.
-- ============================================================

-- ============================================================
-- [4] 지정 업무 스크랩 제출 RPC
-- ------------------------------------------------------------
-- [4-A] 지정 업무 스크랩 제출
-- ------------------------------------------------------------

create function public.submit_news_scrap_task(
  p_task_id uuid,
  p_title text,
  p_category text,
  p_source text,
  p_source_url text,
  p_article_date date,
  p_summary text,
  p_takeaway text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_task public.news_scrap_tasks%rowtype;
  v_post_id uuid;
begin
  -- 승인된 현재 부원만 지정 업무를 제출할 수 있다.
  if v_uid is null
     or not public.can_view_news_scrap_tasks()
     or not coalesce(public.is_approved(), false)
     or not public.is_news_scrap_assignee(v_uid) then
    raise exception 'News scrap submission permission required'
      using errcode = '42501';
  end if;

  -- 업무 수정, 삭제, 중복 제출 요청을 직렬화한다.
  select *
    into v_task
    from public.news_scrap_tasks
    where id = p_task_id
    for update;

  if not found then
    raise exception 'News scrap task not found'
      using errcode = 'P0002';
  end if;

  -- 관리자도 다른 담당자의 업무를 대신 제출할 수 없다.
  if v_task.assignee_id is distinct from v_uid then
    raise exception 'Only the assigned member can submit'
      using errcode = '42501';
  end if;

  -- 이미 제출된 업무는 신규 게시물을 생성하지 않는다.
  if v_task.submission_post_id is not null then
    raise exception 'News scrap task already submitted'
      using errcode = '22023';
  end if;

  -- 지난 주차의 업무도 제출 가능하다.
  -- 주차 종료에 따른 제출 제한은 적용하지 않는다.

  -- 기존 insight_posts 입력 제약조건을 유지한다.
  if p_title is null
     or char_length(btrim(p_title)) not between 1 and 200 then
    raise exception 'Article title must contain 1 to 200 characters'
      using errcode = '22023';
  end if;

  if p_category is null
     or p_category not in (
       '해운·항만',
       '항공',
       'SCM',
       '유통',
       '무역',
       '물류기술',
       '기타'
     ) then
    raise exception 'Invalid article category'
      using errcode = '22023';
  end if;

  if p_source is null
     or char_length(btrim(p_source)) not between 1 and 200 then
    raise exception 'Article source must contain 1 to 200 characters'
      using errcode = '22023';
  end if;

  if p_source_url is null
     or char_length(btrim(p_source_url)) > 2048
     or btrim(p_source_url) !~* '^https?://[^[:space:]]+$' then
    raise exception 'Invalid article source URL'
      using errcode = '22023';
  end if;

  if p_article_date is null then
    raise exception 'Article date is required'
      using errcode = '22023';
  end if;

  if p_summary is null
     or char_length(btrim(p_summary)) not between 1 and 3000 then
    raise exception 'Article summary must contain 1 to 3000 characters'
      using errcode = '22023';
  end if;

  if char_length(btrim(coalesce(p_takeaway, ''))) > 2000 then
    raise exception 'Article takeaway exceeds 2000 characters'
      using errcode = '22023';
  end if;

  -- 행 잠금 대기 이후에도 제출 권한을 다시 확인한다.
  if not public.can_view_news_scrap_tasks()
     or not coalesce(public.is_approved(), false)
     or not public.is_news_scrap_assignee(v_uid) then
    raise exception 'News scrap submission permission required'
      using errcode = '42501';
  end if;

  -- 기존 뉴스 게시물 테이블에 신규 게시물을 저장한다.
  insert into public.insight_posts (
    user_id,
    title,
    category,
    source,
    source_url,
    article_date,
    summary,
    takeaway
  )
  values (
    v_uid,
    btrim(p_title),
    p_category,
    btrim(p_source),
    btrim(p_source_url),
    p_article_date,
    btrim(p_summary),
    btrim(coalesce(p_takeaway, ''))
  )
  returning id into v_post_id;

  -- 같은 트랜잭션 안에서 업무와 게시물을 연결한다.
  update public.news_scrap_tasks
    set submission_post_id = v_post_id,
        submitted_at = clock_timestamp()
    where id = p_task_id
      and assignee_id = v_uid
      and submission_post_id is null;

  if not found then
    raise exception 'Failed to link news scrap submission'
      using errcode = 'P0001';
  end if;

  -- 프런트엔드에서 게시물 상세 조회에 사용할 ID를 반환한다.
  return v_post_id;
end;
$$;

-- ------------------------------------------------------------
-- [4-B] 제출 RPC 실행 권한
-- ------------------------------------------------------------

revoke all on function
  public.submit_news_scrap_task(
    uuid, text, text, text, text, date, text, text
  )
  from public, anon, authenticated;

grant execute on function
  public.submit_news_scrap_task(
    uuid, text, text, text, text, date, text, text
  )
  to authenticated;

-- 실제 제출 가능 여부는 RPC 내부에서 검증한다.
-- 기존 자유 스크랩 작성 및 수정 정책은 변경하지 않는다.
-- ============================================================

-- ============================================================
-- [5] 제출 게시물 삭제 및 연결 무결성
-- ------------------------------------------------------------
-- [5-A] 게시물 삭제 시 제출 시각 자동 초기화
-- ------------------------------------------------------------

create function public.sync_news_scrap_submission()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- insight_posts 삭제 시 외래키의 ON DELETE SET NULL이
  -- submission_post_id를 NULL로 변경한다.
  -- 같은 행의 제출 시각도 함께 초기화한다.

  if old.submission_post_id is not null
     and new.submission_post_id is null then
    new.submitted_at := null;
  end if;

  return new;
end;
$$;

revoke all on function
  public.sync_news_scrap_submission()
  from public, anon, authenticated;

create trigger news_scrap_tasks_sync_submission
  before update of submission_post_id
  on public.news_scrap_tasks
  for each row
  execute function public.sync_news_scrap_submission();

-- ------------------------------------------------------------
-- [5-B] 게시물 연결과 제출 시각의 일치 보장
-- ------------------------------------------------------------

alter table public.news_scrap_tasks
  add constraint news_scrap_tasks_submission_consistency
  check (
    (submission_post_id is null and submitted_at is null)
    or
    (submission_post_id is not null and submitted_at is not null)
  );

-- 미제출: 연결 게시물과 제출 시각 모두 NULL
-- 제출 완료: 연결 게시물과 제출 시각 모두 존재
--
-- 기존 게시물 삭제 권한과 RLS 정책은 변경하지 않는다.
-- 게시물 삭제 후에도 업무 자체는 보존한다.
-- 담당자, 업무 제목, 설명, 주차는 유지한다.
-- 기존 자유 스크랩 삭제에는 영향을 주지 않는다.
-- ============================================================

-- ============================================================
-- [R] 되돌리기
--
-- 주의: 아래는 실제 적용 이후 장애 발생 시 사용하는
-- 삭제형 롤백 안내이다. 일반 설치 시 실행하지 않는다.
--
-- [R-1] 롤백 전 필수 확인
--
-- 1. 신규 뉴스 스크랩 업무 사용을 중단한다.
-- 2. 프런트엔드를 이전 호환 버전으로 복구한다.
-- 3. 신규 업무 관련 RPC 및 쓰기 요청을 중단한다.
-- 4. news_scrap_tasks 전체 데이터를 CSV로 백업한다.
-- 5. 연결된 insight_posts 및 관련 데이터도 백업한다.
-- 6. 백업의 행 개수, 업무 ID, 게시물 ID를 확인한다.
-- 7. 이후 추가된 기능이 이 테이블에 의존하는지 확인한다.
-- 8. 관리자 승인 및 데이터 복구 계획을 확인한다.
--
-- 백업 확인 없이 삭제형 롤백을 실행하지 않는다.
-- 이후 첨부파일 등 의존 기능이 추가된 경우에는
-- 해당 기능의 롤백 및 데이터 보존 절차를 먼저 수행한다.
--
-- [R-2] 롤백 전 조회 및 백업 대상 확인
--
-- select *
-- from public.news_scrap_tasks
-- order by week_start, created_at;
--
-- select count(*) as total_tasks,
--        count(submission_post_id) as submitted_tasks
-- from public.news_scrap_tasks;
--
-- select p.*
-- from public.insight_posts p
-- join public.news_scrap_tasks t
--   on t.submission_post_id = p.id;
--
-- [R-3] 삭제형 롤백 SQL
--
-- 아래 구간은 관리자 승인 및 백업 확인 이후에만
-- 주석을 제거하여 별도의 SQL Editor에서 실행한다.
-- DROP CASCADE는 사용하지 않는다.
-- 예상하지 못한 의존성이 있으면 삭제를 중단한다.
--
-- begin;
--
-- drop function if exists
--   public.submit_news_scrap_task(
--     uuid, text, text, text, text, date, text, text
--   );
--
-- drop function if exists
--   public.delete_news_scrap_task(uuid);
--
-- drop function if exists
--   public.update_news_scrap_task(uuid, text, text, uuid, date);
--
-- drop function if exists
--   public.create_news_scrap_task(text, text, uuid, date);
--
-- drop table if exists public.news_scrap_tasks;
--
-- drop function if exists
--   public.sync_news_scrap_submission();
--
-- drop function if exists
--   public.can_manage_news_scrap_tasks();
--
-- drop function if exists
--   public.can_view_news_scrap_tasks();
--
-- drop function if exists
--   public.is_news_scrap_assignee(uuid);
--
-- commit;
--
-- [R-4] 롤백 이후 신규 객체 제거 확인
--
-- select to_regclass(
--   'public.news_scrap_tasks'
-- ) as remaining_task_table;
--
-- select count(*) as remaining_functions
-- from pg_catalog.pg_proc p
-- join pg_catalog.pg_namespace n
--   on n.oid = p.pronamespace
-- where n.nspname = 'public'
--   and p.proname in (
--     'can_view_news_scrap_tasks',
--     'can_manage_news_scrap_tasks',
--     'is_news_scrap_assignee',
--     'create_news_scrap_task',
--     'update_news_scrap_task',
--     'delete_news_scrap_task',
--     'submit_news_scrap_task',
--     'sync_news_scrap_submission'
--   );
--
-- 기대 결과:
-- remaining_task_table = NULL
-- remaining_functions = 0
--
-- [R-5] 기존 기능 확인
--
-- 기존 insight_posts 및 관련 테이블은 제거하지 않는다.
-- 지정 업무를 통해 작성한 게시물도 기존 게시물로 남는다.
-- 기존 댓글, 좋아요, 북마크 및 작성 권한을 확인한다.
-- 기존 콘텐츠 플래너 및 토론 기능도 확인한다.
--
-- 신규 업무 정보와 게시물 연결 정보는 백업본에 보존한다.
-- 재설치만으로 기존 업무 연결이 자동 복구되지는 않는다.
-- 데이터 복원은 별도 검증 및 승인 이후 진행한다.
-- ============================================================

-- 작성 중인 SQL의 실수 실행을 방지한다.
-- 모든 구현 및 검토가 완료되면 commit으로 변경한다.
rollback;
