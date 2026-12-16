import { getSupabaseAdmin } from '../config/supabase.ts';
import type { ProfileRecord } from '../types/index.ts';
import { AppError } from '../utils/errors.ts';

export async function assertProjectAccess(
  projectId: string,
  user: ProfileRecord
): Promise<Record<string, unknown>> {
  const supabase = getSupabaseAdmin();
  const { data: project, error } = await supabase
    .from('projects')
    .select('*')
    .eq('id', projectId)
    .single();

  if (error || !project) {
    throw new AppError(404, 'Project not found', 'PROJECT_NOT_FOUND');
  }

  if (user.role === 'admin') {
    return project;
  }

  if (user.role === 'faculty') {
    if (project.faculty_id !== user.id) {
      throw new AppError(
        403,
        'You can only access projects assigned to you',
        'FORBIDDEN'
      );
    }
    return project;
  }

  const { data: membership } = await supabase
    .from('team_members')
    .select('id')
    .eq('team_id', project.team_id)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!membership) {
    throw new AppError(
      403,
      'You do not have permission to access this project',
      'FORBIDDEN'
    );
  }

  return project;
}

export async function assertTeamMember(teamId: string, user: ProfileRecord): Promise<void> {
  if (user.role === 'admin') return;
  const supabase = getSupabaseAdmin();

  if (user.role === 'faculty') {
    const { data: assignedProject } = await supabase
      .from('projects')
      .select('id')
      .eq('team_id', teamId)
      .eq('faculty_id', user.id)
      .limit(1)
      .maybeSingle();

    if (!assignedProject) {
      throw new AppError(403, 'You do not have access to this team', 'FORBIDDEN');
    }
    return;
  }

  const { data: membership } = await supabase
    .from('team_members')
    .select('id')
    .eq('team_id', teamId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!membership) {
    throw new AppError(403, 'You are not a member of this team', 'FORBIDDEN');
  }
}

export function computeProjectProgress(tasks: Array<{ status: string }>) {
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'completed').length;
  const inProgressTasks = tasks.filter((t) => t.status === 'in_progress').length;
  const todoTasks = tasks.filter((t) => t.status === 'todo').length;
  const pendingTasks = totalTasks - completedTasks;
  const progressPercentage =
    totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  return {
    total_tasks: totalTasks,
    completed_tasks: completedTasks,
    in_progress_tasks: inProgressTasks,
    todo_tasks: todoTasks,
    pending_tasks: pendingTasks,
    progress_percentage: progressPercentage,
  };
}

export async function enrichProjects(projects: Array<Record<string, unknown>>) {
  if (projects.length === 0) return [];
  const supabase = getSupabaseAdmin();

  const projectIds = projects.map((p) => p.id as string);
  const teamIds = Array.from(new Set(projects.map((p) => p.team_id as string)));
  const facultyIds = Array.from(
    new Set(projects.map((p) => p.faculty_id as string | null).filter((id): id is string => Boolean(id)))
  );

  const [teamsRes, membersRes, facultyRes, tasksRes] = await Promise.all([
    supabase.from('teams').select('*').in('id', teamIds),
    supabase
      .from('team_members')
      .select('id, team_id, user_id, role_in_team, joined_at, profiles:user_id(id, full_name, email, institutional_id, department, semester, role)')
      .in('team_id', teamIds),
    facultyIds.length > 0
      ? supabase
          .from('profiles')
          .select('id, full_name, email, institutional_id, department')
          .in('id', facultyIds)
      : Promise.resolve({ data: [], error: null }),
    supabase.from('tasks').select('id, project_id, status').in('project_id', projectIds),
  ]);

  const teamMap = new Map((teamsRes.data ?? []).map((t) => [t.id, t]));
  const facultyMap = new Map((facultyRes.data ?? []).map((f) => [f.id, f]));

  const membersByTeam = new Map<string, Array<Record<string, unknown>>>();
  for (const m of membersRes.data ?? []) {
    const arr = membersByTeam.get(m.team_id) ?? [];
    arr.push(m);
    membersByTeam.set(m.team_id, arr);
  }

  const tasksByProject = new Map<string, Array<{ status: string }>>();
  for (const t of tasksRes.data ?? []) {
    const arr = tasksByProject.get(t.project_id) ?? [];
    arr.push({ status: t.status });
    tasksByProject.set(t.project_id, arr);
  }

  return projects.map((project) => {
    const team = teamMap.get(project.team_id as string) ?? null;
    const members = membersByTeam.get(project.team_id as string) ?? [];
    const faculty = project.faculty_id ? facultyMap.get(project.faculty_id as string) ?? null : null;
    const metrics = computeProjectProgress(tasksByProject.get(project.id as string) ?? []);

    return {
      ...project,
      team,
      team_members: members,
      faculty,
      ...metrics,
    };
  });
}
