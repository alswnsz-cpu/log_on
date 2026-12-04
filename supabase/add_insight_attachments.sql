-- LOG:ON SQL 40: News scrap attachments
-- Requires schema.sql and add_logistics_insight.sql.
-- Personal DB functional tests completed; production not applied; final migration execution tests completed.
-- Existing insight posts and task policies remain unchanged.

begin;

create table public.insight_attachments (
    id uuid primary key default gen_random_uuid(),

    post_id uuid not null
        references public.insight_posts(id)
        on delete restrict,

    slot smallint not null
        check (slot between 1 and 5),

    file_name text not null
        check (char_length(file_name) between 1 and 255),

    storage_path text not null unique,

    size_bytes bigint not null
        check (size_bytes between 1 and 10485760),

    created_at timestamptz not null default now(),

    unique (post_id, slot),

    check (
        storage_path ~
        '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|jpeg|png|webp|pdf|pptx|docx|hwp|hwpx)$'
    ),

    check (
        split_part(storage_path, '/', 2) = post_id::text
    )
);

alter table public.insight_attachments
    enable row level security;

revoke all on public.insight_attachments
    from public, anon, authenticated;

grant select, delete
    on public.insight_attachments
    to authenticated;

grant insert (
    post_id,
    slot,
    file_name,
    storage_path,
    size_bytes
)
    on public.insight_attachments
    to authenticated;


-- 1. Private storage bucket

insert into storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
values (
    'logon-insights',
    'logon-insights',
    false,
    10485760,
    array[
        'image/jpeg',
        'image/png',
        'image/webp',
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/x-hwp',
        'application/haansofthwp',
        'application/vnd.hancom.hwp',
        'application/hwp+zip',
        'application/vnd.hancom.hwpx'
    ]
);


-- 2. Attachment permissions

create policy insight_attachments_read
    on public.insight_attachments
    for select
    to authenticated
    using (
        public.is_approved()
    );

create policy insight_attachments_insert
    on public.insight_attachments
    for insert
    to authenticated
    with check (
        public.is_approved()
        and split_part(storage_path, '/', 1) = auth.uid()::text
        and exists (
            select 1
            from public.insight_posts p
            where p.id = post_id
              and p.user_id = auth.uid()
        )
    );


-- 3. Prevent metadata removal while a file remains

create function public.insight_attachment_file_absent(
    p_path text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select not exists (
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

create policy insight_attachments_delete
    on public.insight_attachments
    for delete
    to authenticated
    using (
        public.is_approved()
        and (
            public.is_officer()
            or exists (
                select 1
                from public.insight_posts p
                where p.id = post_id
                  and p.user_id = auth.uid()
            )
        )
        and public.insight_attachment_file_absent(storage_path)
    );


-- 4. Storage permissions

create policy insight_storage_read
    on storage.objects
    for select
    to authenticated
    using (
        bucket_id = 'logon-insights'
        and public.is_approved()
        and exists (
            select 1
            from public.insight_attachments a
            where a.storage_path = name
        )
    );

create policy insight_storage_insert
    on storage.objects
    for insert
    to authenticated
    with check (
        bucket_id = 'logon-insights'
        and public.is_approved()
        and split_part(name, '/', 1) = auth.uid()::text
        and exists (
            select 1
            from public.insight_attachments a
            join public.insight_posts p
              on p.id = a.post_id
            where a.storage_path = name
              and p.user_id = auth.uid()
        )
    );

create policy insight_storage_delete
    on storage.objects
    for delete
    to authenticated
    using (
        bucket_id = 'logon-insights'
        and public.is_approved()
        and (
            public.is_officer()
            or exists (
                select 1
                from public.insight_attachments a
                join public.insight_posts p
                  on p.id = a.post_id
                where a.storage_path = name
                  and p.user_id = auth.uid()
            )
        )
    );

-- No storage update or upsert policy.
-- Upload: reserve metadata, then upload.
-- Delete: remove storage file, then metadata.
-- Delete post only after attachments are removed.

commit;

-- [R] Rollback after frontend rollback and data backup.
-- Empty the bucket through Storage API first.
-- drop policy insight_storage_read on storage.objects;
-- drop policy insight_storage_insert on storage.objects;
-- drop policy insight_storage_delete on storage.objects;
-- delete from storage.buckets where id = 'logon-insights';
-- drop table public.insight_attachments;
-- drop function public.insight_attachment_file_absent(text);
