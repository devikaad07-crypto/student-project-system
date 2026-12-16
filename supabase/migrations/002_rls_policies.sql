-- ============================================================================
-- ProjectHub: 002_rls_policies.sql
-- Row Level Security policies and privilege-escalation protections
-- ============================================================================

-- Helper functions (SECURITY DEFINER to avoid recursive RLS evaluation)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND is_active = true;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_faculty()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'faculty' AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_team_member(target_team_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.team_members tm
    JOIN public.profiles p ON p.id = tm.user_id
    WHERE tm.team_id = target_team_id
      AND tm.user_id = auth.uid()
      AND p.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_project_faculty(target_project_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.projects pr
    JOIN public.profiles p ON p.id = pr.faculty_id
    WHERE pr.id = target_project_id
      AND pr.faculty_id = auth.uid()
      AND p.role = 'faculty'
      AND p.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.can_access_project(target_project_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_admin()
    OR public.is_project_faculty(target_project_id)
    OR EXISTS (
      SELECT 1 FROM public.projects pr
      WHERE pr.id = target_project_id
        AND public.is_team_member(pr.team_id)
    );
$$;

-- Prevent non-admins from elevating their own role or toggling is_active
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Unauthorized role change';
    END IF;
    IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Unauthorized account status change';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- PROFILES POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "profiles_select_authorized" ON public.profiles;
CREATE POLICY "profiles_select_authorized"
  ON public.profiles FOR SELECT
  USING (
    id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.team_members tm1
      JOIN public.team_members tm2 ON tm1.team_id = tm2.team_id
      WHERE tm1.user_id = auth.uid() AND tm2.user_id = profiles.id
    )
    OR EXISTS (
      SELECT 1 FROM public.projects pr
      WHERE pr.faculty_id = profiles.id
        AND public.is_team_member(pr.team_id)
    )
    OR EXISTS (
      SELECT 1 FROM public.projects pr
      JOIN public.team_members tm ON tm.team_id = pr.team_id
      WHERE pr.faculty_id = auth.uid() AND tm.user_id = profiles.id
    )
  );

DROP POLICY IF EXISTS "profiles_update_self_or_admin" ON public.profiles;
CREATE POLICY "profiles_update_self_or_admin"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

-- ----------------------------------------------------------------------------
-- TEAMS POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "teams_select_authorized" ON public.teams;
CREATE POLICY "teams_select_authorized"
  ON public.teams FOR SELECT
  USING (
    public.is_admin()
    OR created_by = auth.uid()
    OR public.is_team_member(id)
    OR EXISTS (
      SELECT 1 FROM public.projects pr
      WHERE pr.team_id = teams.id AND pr.faculty_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "teams_insert_student" ON public.teams;
CREATE POLICY "teams_insert_student"
  ON public.teams FOR INSERT
  WITH CHECK (
    created_by = auth.uid()
    AND public.current_user_role() IN ('student', 'admin')
  );

DROP POLICY IF EXISTS "teams_update_creator_or_admin" ON public.teams;
CREATE POLICY "teams_update_creator_or_admin"
  ON public.teams FOR UPDATE
  USING (created_by = auth.uid() OR public.is_admin())
  WITH CHECK (created_by = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "teams_delete_creator_or_admin" ON public.teams;
CREATE POLICY "teams_delete_creator_or_admin"
  ON public.teams FOR DELETE
  USING (created_by = auth.uid() OR public.is_admin());

-- ----------------------------------------------------------------------------
-- TEAM MEMBERS POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "team_members_select_authorized" ON public.team_members;
CREATE POLICY "team_members_select_authorized"
  ON public.team_members FOR SELECT
  USING (
    public.is_admin()
    OR public.is_team_member(team_id)
    OR EXISTS (
      SELECT 1 FROM public.projects pr
      WHERE pr.team_id = team_members.team_id AND pr.faculty_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "team_members_insert_authorized" ON public.team_members;
CREATE POLICY "team_members_insert_authorized"
  ON public.team_members FOR INSERT
  WITH CHECK (
    public.is_admin()
    OR (
      user_id = auth.uid()
      AND public.current_user_role() = 'student'
    )
    OR EXISTS (
      SELECT 1 FROM public.teams t
      WHERE t.id = team_id AND t.created_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS "team_members_delete_authorized" ON public.team_members;
CREATE POLICY "team_members_delete_authorized"
  ON public.team_members FOR DELETE
  USING (
    public.is_admin()
    OR user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.teams t
      WHERE t.id = team_id AND t.created_by = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- PROJECTS POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "projects_select_authorized" ON public.projects;
CREATE POLICY "projects_select_authorized"
  ON public.projects FOR SELECT
  USING (public.can_access_project(id));

DROP POLICY IF EXISTS "projects_insert_student_or_admin" ON public.projects;
CREATE POLICY "projects_insert_student_or_admin"
  ON public.projects FOR INSERT
  WITH CHECK (
    public.is_admin()
    OR (
      created_by = auth.uid()
      AND public.current_user_role() = 'student'
      AND public.is_team_member(team_id)
      AND faculty_id IS NULL
    )
  );

DROP POLICY IF EXISTS "projects_update_authorized" ON public.projects;
CREATE POLICY "projects_update_authorized"
  ON public.projects FOR UPDATE
  USING (public.can_access_project(id))
  WITH CHECK (
    public.is_admin()
    OR public.is_project_faculty(id)
    OR public.is_team_member(team_id)
  );

DROP POLICY IF EXISTS "projects_delete_creator_or_admin" ON public.projects;
CREATE POLICY "projects_delete_creator_or_admin"
  ON public.projects FOR DELETE
  USING (public.is_admin() OR created_by = auth.uid());

-- ----------------------------------------------------------------------------
-- TASKS POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "tasks_select_authorized" ON public.tasks;
CREATE POLICY "tasks_select_authorized"
  ON public.tasks FOR SELECT
  USING (public.can_access_project(project_id));

DROP POLICY IF EXISTS "tasks_insert_team_or_admin" ON public.tasks;
CREATE POLICY "tasks_insert_team_or_admin"
  ON public.tasks FOR INSERT
  WITH CHECK (
    public.is_admin()
    OR (
      created_by = auth.uid()
      AND EXISTS (
        SELECT 1 FROM public.projects pr
        WHERE pr.id = project_id AND public.is_team_member(pr.team_id)
      )
    )
  );

DROP POLICY IF EXISTS "tasks_update_team_or_admin" ON public.tasks;
CREATE POLICY "tasks_update_team_or_admin"
  ON public.tasks FOR UPDATE
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.projects pr
      WHERE pr.id = project_id AND public.is_team_member(pr.team_id)
    )
  );

DROP POLICY IF EXISTS "tasks_delete_team_or_admin" ON public.tasks;
CREATE POLICY "tasks_delete_team_or_admin"
  ON public.tasks FOR DELETE
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.projects pr
      WHERE pr.id = project_id AND public.is_team_member(pr.team_id)
    )
  );

-- ----------------------------------------------------------------------------
-- DOCUMENTS POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "documents_select_authorized" ON public.documents;
CREATE POLICY "documents_select_authorized"
  ON public.documents FOR SELECT
  USING (public.can_access_project(project_id));

DROP POLICY IF EXISTS "documents_insert_team_or_admin" ON public.documents;
CREATE POLICY "documents_insert_team_or_admin"
  ON public.documents FOR INSERT
  WITH CHECK (
    public.is_admin()
    OR (
      uploaded_by = auth.uid()
      AND EXISTS (
        SELECT 1 FROM public.projects pr
        WHERE pr.id = project_id AND public.is_team_member(pr.team_id)
      )
    )
  );

DROP POLICY IF EXISTS "documents_delete_owner_or_admin" ON public.documents;
CREATE POLICY "documents_delete_owner_or_admin"
  ON public.documents FOR DELETE
  USING (
    public.is_admin()
    OR uploaded_by = auth.uid()
  );

-- ----------------------------------------------------------------------------
-- FEEDBACK POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "feedback_select_authorized" ON public.feedback;
CREATE POLICY "feedback_select_authorized"
  ON public.feedback FOR SELECT
  USING (public.can_access_project(project_id));

DROP POLICY IF EXISTS "feedback_insert_assigned_faculty_or_admin" ON public.feedback;
CREATE POLICY "feedback_insert_assigned_faculty_or_admin"
  ON public.feedback FOR INSERT
  WITH CHECK (
    public.is_admin()
    OR (
      faculty_id = auth.uid()
      AND public.is_project_faculty(project_id)
    )
  );

-- ----------------------------------------------------------------------------
-- NOTIFICATIONS POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own"
  ON public.notifications FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());
