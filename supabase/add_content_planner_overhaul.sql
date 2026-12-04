-- LOG:ON SQL 42
-- Content planner types and multiple assignees.
-- Requires add_content_permissions.sql and add_content_posts.sql.
-- Coordinate frontend deployment; legacy direct writes are revoked.
-- Personal DB functional tests completed; production not applied; final migration execution tests completed.

begin;

-- 1. Expand content types while preserving legacy values.

alter table public.content_posts
    drop constraint content_posts_post_type_check;

alter table public.content_posts
    add constraint content_posts_post_type_check
    check (
        post_type in (
            'card_news',
            'reels',
            'live',
            'daily',
            'card_create',
            'card_scrap',
            'encyclopedia',
            'realtime',
            'ai_reels',
            'debate_notice',
            'debate_post',
            'custom'
        )
    );

-- 2. Custom content type name.

alter table public.content_posts
    add column custom_type_name text;

alter table public.content_posts
    add constraint content_posts_custom_type_check
    check (
        (
            post_type = 'custom'
            and custom_type_name is not null
            and char_length(trim(custom_type_name))
                between 1 and 50
        )
        or (
            post_type <> 'custom'
            and custom_type_name is null
        )
    );

-- 3. Multiple assignees.

create table public.content_post_assignees (
    post_id bigint not null
        references public.content_posts(id)
        on delete cascade,

    user_id uuid not null
        references public.profiles(id)
        on delete cascade,

    created_at timestamptz not null default now(),

    primary key (post_id, user_id)
);

create index content_post_assignees_user_idx
    on public.content_post_assignees(user_id);

-- 4. Preserve existing assignments.

insert into public.content_post_assignees (
    post_id,
    user_id
)
select id, assignee_id
from public.content_posts
where assignee_id is not null
on conflict do nothing;

-- 5. Row-level security.

alter table public.content_post_assignees
    enable row level security;

revoke all on public.content_post_assignees
    from public, anon, authenticated;

grant select on public.content_post_assignees
    to authenticated;

create policy content_post_assignees_select
    on public.content_post_assignees
    for select
    to authenticated
    using (public.can_view_content());

-- 6. Replace assignees atomically.

create function public.set_content_assignees(
    p_post bigint,
    p_users uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if public.can_view_content() is not true
       or public.can_manage_content() is not true then
        raise exception 'Permission denied';
    end if;

    if p_users is null then
        raise exception 'Invalid assignees';
    end if;

    if cardinality(p_users) > 100 then
        raise exception 'Too many assignees';
    end if;

    perform 1
    from public.content_posts
    where id = p_post
    for update;

    if not found then
        raise exception 'Content not found';
    end if;

    if exists (
        select 1
        from unnest(p_users) as u(user_id)
        where u.user_id is null
           or public.is_content_assignee(u.user_id) is not true
    ) then
        raise exception 'Invalid assignee';
    end if;

    delete from public.content_post_assignees
    where post_id = p_post;

    insert into public.content_post_assignees (
        post_id,
        user_id
    )
    select distinct p_post, u.user_id
    from unnest(p_users) as u(user_id);

    -- Keep the legacy primary assignee column.
    update public.content_posts
    set assignee_id = p_users[1]
    where id = p_post;
end;
$$;

revoke all on function
    public.set_content_assignees(bigint, uuid[])
    from public, anon, authenticated;

grant execute on function
    public.set_content_assignees(bigint, uuid[])
    to authenticated;

-- 7. Allow every assigned member to update progress.

create or replace function public.set_post_progress(
    p_post bigint,
    p_status text,
    p_review_done boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if public.can_view_content() is not true then
        raise exception 'Permission denied';
    end if;

    if p_status is null
       or p_status not in (
           'planning',
           'producing',
           'reviewing',
           'scheduled',
           'published'
       ) then
        raise exception 'Invalid status';
    end if;

    if p_review_done is null then
        raise exception 'Invalid review status';
    end if;

    update public.content_posts p
    set status = p_status,
        review_done = p_review_done
    where p.id = p_post
      and (
          public.can_manage_content()
          or exists (
              select 1
              from public.content_post_assignees a
              where a.post_id = p.id
                and a.user_id = auth.uid()
          )
      );

    if not found then
        raise exception 'Permission denied or content not found';
    end if;
end;
$$;


-- 8. Atomic content and assignee save.

create function public.save_content_post(
    p_post bigint,
    p_title text,
    p_type text,
    p_custom_type text,
    p_scheduled_at timestamptz,
    p_users uuid[],
    p_status text,
    p_review_done boolean,
    p_caption text,
    p_material_url text
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_id bigint;
begin
    if public.can_view_content() is not true
       or public.can_manage_content() is not true then
        raise exception 'Permission denied';
    end if;

    if p_users is null
       or cardinality(p_users) > 100 then
        raise exception 'Invalid assignees';
    end if;

    if exists (
        select 1
        from unnest(p_users) as u(user_id)
        where u.user_id is null
           or public.is_content_assignee(u.user_id)
              is not true
    ) then
        raise exception 'Invalid assignee';
    end if;

    if p_post is null then
        insert into public.content_posts (
            title,
            post_type,
            custom_type_name,
            scheduled_at,
            assignee_id,
            status,
            review_done,
            caption,
            material_url,
            created_by
        )
        values (
            trim(p_title),
            p_type,
            case when p_type = 'custom'
                then trim(p_custom_type)
                else null
            end,
            p_scheduled_at,
            p_users[1],
            p_status,
            p_review_done,
            nullif(trim(p_caption), ''),
            nullif(trim(p_material_url), ''),
            auth.uid()
        )
        returning id into v_id;
    else
        update public.content_posts
        set title = trim(p_title),
            post_type = p_type,
            custom_type_name =
                case when p_type = 'custom'
                    then trim(p_custom_type)
                    else null
                end,
            scheduled_at = p_scheduled_at,
            assignee_id = p_users[1],
            status = p_status,
            review_done = p_review_done,
            caption = nullif(trim(p_caption), ''),
            material_url =
                nullif(trim(p_material_url), '')
        where id = p_post
        returning id into v_id;

        if not found then
            raise exception 'Content not found';
        end if;
    end if;

    perform public.set_content_assignees(
        v_id,
        p_users
    );

    return v_id;
end;
$$;

revoke all on function public.save_content_post(
    bigint, text, text, text, timestamptz,
    uuid[], text, boolean, text, text
) from public, anon, authenticated;

grant execute on function public.save_content_post(
    bigint, text, text, text, timestamptz,
    uuid[], text, boolean, text, text
) to authenticated;

-- Assignment changes must use the RPC.

revoke insert, update
    on public.content_posts
    from authenticated;

revoke execute on function
    public.set_content_assignees(bigint, uuid[])
    from authenticated;


alter policy content_posts_delete
    on public.content_posts
    using (
        public.can_view_content() is true
        and public.can_manage_content() is true
    );

commit;

-- [R] Rollback procedure must be reviewed before deployment.
-- Preserve existing posts and multiple-assignee data.
