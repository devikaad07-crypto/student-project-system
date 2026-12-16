-- ============================================================================
-- ProjectHub: 003_storage_policies.sql
-- Private Supabase Storage bucket & access policies for project documents
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-documents',
  'project-documents',
  false,
  10485760, -- 10 MB per document
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/png',
    'image/jpeg',
    'image/webp'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage objects are stored under "<project_id>/<filename>"
DROP POLICY IF EXISTS "project_docs_select" ON storage.objects;
CREATE POLICY "project_docs_select"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'project-documents'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.can_access_project(((storage.foldername(name))[1])::UUID)
  );

DROP POLICY IF EXISTS "project_docs_insert" ON storage.objects;
CREATE POLICY "project_docs_insert"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'project-documents'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND (
      public.is_admin()
      OR EXISTS (
        SELECT 1 FROM public.projects pr
        WHERE pr.id = ((storage.foldername(name))[1])::UUID
          AND public.is_team_member(pr.team_id)
      )
    )
  );

DROP POLICY IF EXISTS "project_docs_delete" ON storage.objects;
CREATE POLICY "project_docs_delete"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'project-documents'
    AND (
      public.is_admin()
      OR owner = auth.uid()
    )
  );
