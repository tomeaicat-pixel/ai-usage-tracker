-- One optional screenshot per use case, in a private Storage bucket that only
-- the author and managers can read.
--
-- Files live at <author's user id>/<random name>. The folder decides who may
-- upload, read and delete; managers may also read files attached to a use case.

begin;

-- The author can only attach files from their own folder. The trigger
-- protect_use_case already stops managers changing it on other people's rows.
alter table public.use_cases
  add column screenshot_path text
    check (screenshot_path is null or screenshot_path like user_id::text || '/%');

-- Private: files are reachable only through signed links, which need a policy.
-- The size and type limits must match src/lib/screenshots.ts.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'use-case-screenshots',
  'use-case-screenshots',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

-- Supabase turns on row level security for storage.objects itself. There is no
-- policy for anon, so logged-out visitors can do nothing, and no update policy,
-- because the app never overwrites a file.
create policy "Users upload screenshots into their own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'use-case-screenshots'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Authors read their screenshots, managers read attached ones"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'use-case-screenshots'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (
        (select private.is_manager())
        and exists (
          select 1 from public.use_cases
          where use_cases.screenshot_path = objects.name
        )
      )
    )
  );

create policy "Users delete screenshots in their own folder"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'use-case-screenshots'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

commit;
