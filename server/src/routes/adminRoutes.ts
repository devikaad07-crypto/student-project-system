import { Router, type Response } from 'express';
import { getSupabaseAdmin } from '../config/supabase.ts';
import { authenticate, authorizeRoles } from '../middleware/auth.ts';
import { createNotifications, getTeamMemberUserIds } from '../services/notificationService.ts';
import { enrichProjects } from '../services/projectService.ts';
import type { AuthenticatedRequest } from '../types/index.ts';
import { AppError } from '../utils/errors.ts';
import {
  assignFacultySchema,
  createAdminUserSchema,
  parseWithSchema,
  updateUserStatusSchema,
  uuidSchema,
} from '../utils/validation.ts';

const router = Router();

router.use(authenticate, authorizeRoles('admin'));

function parsePagination(query: Record<string, unknown>) {
  const page = Math.max(1, Number(query.page || 1) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit || 20) || 20));
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  const from = (page - 1) * limit;
  const to = from + limit - 1;
  return { page, limit, search, from, to };
}

router.get('/stats', async (_req: AuthenticatedRequest, res: Response, next) => {
  try {
    const supabase = getSupabaseAdmin();
    const [studentsRes, facultyRes, projectsRes] = await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student'),
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'faculty'),
      supabase.from('projects').select('id, status'),
    ]);

    const projects = projectsRes.data ?? [];
    const totalProjects = projects.length;
    const completedProjects = projects.filter(
      (p) => p.status === 'completed' || p.status === 'approved'
    ).length;
    const activeProjects = totalProjects - completedProjects;

    res.json({
      total_students: studentsRes.count ?? 0,
      total_faculty: facultyRes.count ?? 0,
      total_projects: totalProjects,
      active_projects: activeProjects,
      completed_projects: completedProjects,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/students', async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const { page, limit, search, from, to } = parsePagination(req.query);
    const supabase = getSupabaseAdmin();

    let query = supabase
      .from('profiles')
      .select('*', { count: 'exact' })
      .eq('role', 'student')
      .order('created_at', { ascending: false })
      .range(from, to);

    if (search) {
      const escaped = search.replace(/[%_,()\\]/g, '');
      query = query.or(
        `full_name.ilike.%${escaped}%,email.ilike.%${escaped}%,institutional_id.ilike.%${escaped}%,department.ilike.%${escaped}%`
      );
    }

    const { data, count, error } = await query;
    if (error) throw new AppError(500, error.message, 'DB_ERROR');

    res.json({
      students: data ?? [],
      pagination: { page, limit, total: count ?? 0 },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/faculty', async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const { page, limit, search, from, to } = parsePagination(req.query);
    const supabase = getSupabaseAdmin();

    let query = supabase
      .from('profiles')
      .select('*', { count: 'exact' })
      .eq('role', 'faculty')
      .order('created_at', { ascending: false })
      .range(from, to);

    if (search) {
      const escaped = search.replace(/[%_,()\\]/g, '');
      query = query.or(
        `full_name.ilike.%${escaped}%,email.ilike.%${escaped}%,institutional_id.ilike.%${escaped}%,department.ilike.%${escaped}%`
      );
    }

    const { data, count, error } = await query;
    if (error) throw new AppError(500, error.message, 'DB_ERROR');

    res.json({
      faculty: data ?? [],
      pagination: { page, limit, total: count ?? 0 },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/projects', async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const { page, limit, search, from, to } = parsePagination(req.query);
    const supabase = getSupabaseAdmin();

    let query = supabase
      .from('projects')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(from, to);

    if (search) {
      const escaped = search.replace(/[%_,()\\]/g, '');
      query = query.or(`title.ilike.%${escaped}%,category.ilike.%${escaped}%`);
    }

    const { data, count, error } = await query;
    if (error) throw new AppError(500, error.message, 'DB_ERROR');

    const enriched = await enrichProjects(data ?? []);
    res.json({
      projects: enriched,
      pagination: { page, limit, total: count ?? 0 },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/users', async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const body = parseWithSchema(createAdminUserSchema, req.body);
    const supabase = getSupabaseAdmin();

    const { data: createdAuth, error: authError } = await supabase.auth.admin.createUser({
      email: body.email.toLowerCase(),
      password: body.password,
      email_confirm: true,
      user_metadata: {
        full_name: body.full_name,
        role: body.role === 'admin' ? 'student' : body.role,
        institutional_id: body.institutional_id,
        department: body.department,
        semester: body.role === 'student' ? body.semester ?? 1 : null,
      },
    });

    if (authError || !createdAuth.user) {
      throw new AppError(400, authError?.message || 'Failed to create user account', 'CREATE_USER_FAILED');
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .upsert(
        {
          id: createdAuth.user.id,
          full_name: body.full_name,
          email: body.email.toLowerCase(),
          role: body.role,
          institutional_id: body.institutional_id,
          department: body.department,
          semester: body.role === 'student' ? body.semester ?? 1 : null,
          is_active: true,
        },
        { onConflict: 'id' }
      )
      .select('*')
      .single();

    if (profileError || !profile) {
      throw new AppError(500, profileError?.message || 'Failed to create user profile', 'PROFILE_FAILED');
    }

    res.status(201).json({ user: profile });
  } catch (err) {
    next(err);
  }
});

router.put('/users/:id/status', async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const targetUserId = parseWithSchema(uuidSchema, req.params.id);
    if (targetUserId === req.user!.id) {
      throw new AppError(400, 'You cannot deactivate your own admin account', 'INVALID_OPERATION');
    }

    const body = parseWithSchema(updateUserStatusSchema, req.body);
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from('profiles')
      .update({ is_active: body.is_active })
      .eq('id', targetUserId)
      .select('*')
      .single();

    if (error || !data) {
      throw new AppError(404, error?.message || 'User not found', 'NOT_FOUND');
    }

    res.json({ user: data });
  } catch (err) {
    next(err);
  }
});

router.put('/projects/:id/assign-faculty', async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const projectId = parseWithSchema(uuidSchema, req.params.id);
    const body = parseWithSchema(assignFacultySchema, req.body);
    const supabase = getSupabaseAdmin();

    let facultyProfile: Record<string, unknown> | null = null;
    if (body.faculty_id) {
      const { data: faculty, error: facError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', body.faculty_id)
        .eq('role', 'faculty')
        .eq('is_active', true)
        .maybeSingle();

      if (facError || !faculty) {
        throw new AppError(400, 'Selected user is not an active faculty member', 'INVALID_FACULTY');
      }
      facultyProfile = faculty;
    }

    const { data: project, error } = await supabase
      .from('projects')
      .update({ faculty_id: body.faculty_id })
      .eq('id', projectId)
      .select('*')
      .single();

    if (error || !project) {
      throw new AppError(404, error?.message || 'Project not found', 'NOT_FOUND');
    }

    if (facultyProfile) {
      const memberIds = await getTeamMemberUserIds(project.team_id);
      const notifications = [
        {
          user_id: facultyProfile.id as string,
          project_id: project.id,
          type: 'faculty_assigned' as const,
          title: 'New Project Assigned',
          message: `You have been assigned as the faculty guide for "${project.title}".`,
        },
        ...memberIds.map((memberId) => ({
          user_id: memberId,
          project_id: project.id,
          type: 'faculty_assigned' as const,
          title: 'Faculty Guide Assigned',
          message: `${facultyProfile!.full_name} has been assigned as guide for "${project.title}".`,
        })),
      ];
      await createNotifications(notifications);
    }

    const [enriched] = await enrichProjects([project]);
    res.json({ project: enriched });
  } catch (err) {
    next(err);
  }
});

export default router;
