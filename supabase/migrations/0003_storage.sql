-- ============================================================================
-- Club Desk (Sync Sphere PS-01) — Storage Bucket & Policies
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'task-attachments',
  'task-attachments',
  false,
  26214400,
  array[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'text/plain',
    'text/csv',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
on conflict (id) do nothing;

-- Object path convention: <club_id>/<task_id>/<filename>
create policy "task_attachments_storage_select"
  on storage.objects for select
  using (
    bucket_id = 'task-attachments'
    and public.is_club_member((storage.foldername(name))[1]::uuid)
  );

create policy "task_attachments_storage_insert"
  on storage.objects for insert
  with check (
    bucket_id = 'task-attachments'
    and public.is_club_member((storage.foldername(name))[1]::uuid)
  );

create policy "task_attachments_storage_delete"
  on storage.objects for delete
  using (
    bucket_id = 'task-attachments'
    and public.has_club_role(
      (storage.foldername(name))[1]::uuid,
      array['admin'::public.club_role, 'secretary'::public.club_role, 'team_lead'::public.club_role]
    )
  );
