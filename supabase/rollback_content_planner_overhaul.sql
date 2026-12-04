-- LOG:ON SQL 42 rollback
-- Requires SQL 42.
-- Production not applied. Personal DB recovery and reinstall tests completed.
-- Stop application writes and back up the database first.
-- Preserve all posts and multiple-assignee mappings.
-- Restore the legacy content planner schema and permissions.

begin;

lock table public.content_posts in access exclusive mode;
lock table public.content_post_assignees in access exclusive mode;

-- Preserve complete data without exposing it to application users.
create schema logon_rollback_42;

revoke all on schema logon_rollback_42
from public, anon, authenticated;

create table logon_rollback_42.content_posts_backup as
select * from public.content_posts;

create table logon_rollback_42.content_post_assignees_backup as
select * from public.content_post_assignees;

revoke all on all tables in schema logon_rollback_42
from public, anon, authenticated;

-- Preserve a valid primary assignee where possible.
update public.content_posts p
set assignee_id = (
    select a.user_id
    from public.content_post_assignees a
    where a.post_id = p.id
    order by a.created_at, a.user_id
    limit 1
)
where p.assignee_id is null
   or not exists (
       select 1
       from public.content_post_assignees a
       where a.post_id = p.id
         and a.user_id = p.assignee_id
   );

-- Restore legacy-compatible content types.
-- Original types and custom names remain in the backup.
alter table public.content_posts
drop constraint content_posts_custom_type_check;

update public.content_posts
set post_type = case
    when post_type = 'ai_reels' then 'reels'
    when post_type = 'realtime' then 'live'
    else 'card_news'
end
where post_type not in ('card_news', 'reels', 'live');

alter table public.content_posts
drop constraint content_posts_post_type_check;

alter table public.content_posts
add constraint content_posts_post_type_check
check (post_type in ('card_news', 'reels', 'live'));

-- Restore the original progress RPC.

create or replace function public.set_post_progress(p_post bigint, p_status text, p_review_done boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_view_content() then
    raise exception '콘텐츠 플래너를 볼 수 있는 사람만 바꿀 수 있습니다.';
  end if;
  if p_status is null or p_status not in ('planning', 'producing', 'reviewing', 'scheduled', 'published') then
    raise exception '게시 상태가 올바르지 않습니다.';
  end if;
  if p_review_done is null then
    raise exception '검토 값이 올바르지 않습니다.';
  end if;

  update public.content_posts
     set status = p_status, review_done = p_review_done
   where id = p_post
     and (assignee_id = auth.uid() or public.can_manage_content());
  if not found then
    raise exception '내 게시물이 아니거나 게시물을 찾을 수 없습니다.';
  end if;
end;
$$;

revoke all on function
public.set_post_progress(bigint, text, boolean)
from public, anon;

grant execute on function
public.set_post_progress(bigint, text, boolean)
to authenticated;

-- Remove SQL 42 RPCs.
drop function public.save_content_post(
    bigint, text, text, text, timestamptz,
    uuid[], text, boolean, text, text
);

drop function public.set_content_assignees(bigint, uuid[]);

-- Restore original table permissions and delete policy.
grant insert, update on public.content_posts
to authenticated;

alter policy content_posts_delete
on public.content_posts
using (public.can_manage_content());

-- Remove the new structures after preserving their data.
drop table public.content_post_assignees;

alter table public.content_posts
drop column custom_type_name;

commit;
