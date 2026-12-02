-- LOG:ON SQL 41: Insight attachment permission hardening
-- Requires SQL 40.
-- Draft: test database only.

begin;

create or replace function public.insight_attachment_file_absent(
    p_path text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select
        public.is_approved()
        and exists (
            select 1
            from public.insight_attachments a
            join public.insight_posts p
              on p.id = a.post_id
            where a.storage_path = p_path
              and (
                  p.user_id = auth.uid()
                  or public.is_officer()
              )
        )
        and not exists (
            select 1
            from storage.objects o
            where o.bucket_id = 'logon-insights'
              and o.name = p_path
        );
$$;

revoke all
    on function public.insight_attachment_file_absent(text)
    from public, anon, authenticated;

grant execute
    on function public.insight_attachment_file_absent(text)
    to authenticated;

rollback;

-- [R] Restore the original function definition from SQL 40.