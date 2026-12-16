import { Router, type Response } from 'express';
import { getSupabaseAdmin } from '../config/supabase.ts';
import { authenticate, authorizeRoles } from '../middleware/auth.ts';
import {
  assertProjectAccess,
  assertTeamMember,
  computeProjectProgress,
  enrichProjects,
} from '../services/projectService.ts';
import type { AuthenticatedRequest } from '../types/index.ts';
import { AppError } from '../utils/errors.ts';
import {
  createProjectSchema,
  parseWithSchema,
  updateProjectSchema,
  uuidSchema,
} from '../utils/validation.ts';

const router = Router();

router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const user = req.user!;
    const supabase = getSupabaseAdmin();

    let rawProjects: Array<Record<string, unknown>> = [];

    if (user.role === 'admin') {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new AppError(500, error.message, 'DB_ERROR');
      rawProjects = data ?? [];
    } else if (user.role === 'faculty') {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .eq('faculty_id', user.id)
        .order('deadline', { ascending: true });
      if (error) throw new AppError(500, error.message, 'DB_ERROR');
      rawProjects = data ?? [];
    } else {
      const { data: memberships, error: memError } = await supabase
        .from('team_members')
        .select('team_id')
        .eq('user_id', user.id);

      if (memError) throw new AppError(500, memError.message, 'DB_ERROR');
      const teamIds = (memberships ?? []).map((m) => m.team_id);

      if (teamIds.length > 0) {
        const { data, error } = await supabase
          .from('projects')
          .select('*')
          .in('team_id', teamIds)
          .order('created_at', { ascending: false });
        if (error) throw new AppError(500, error.message, 'DB_ERROR');
        rawProjects = data ?? [];
      }
    }

    const projects = await enrichProjects(rawProjects);
    res.json({ projects });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const projectId = parseWithSchema(uuidSchema, req.params.id);
    const project = await assertProjectAccess(projectId, req.user!);
    const supabase = getSupabaseAdmin();

    const [enrichedList, tasksRes, docsRes, feedbackRes] = await Promise.all([
      enrichProjects([project]),
      supabase
        .from('tasks')
        .select('*, assignee:assigned_to(id, full_name, email, institutional_id)')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false }),
      supabase
        .from('documents')
        .select('*, uploader:uploaded_by(id, full_name, email)')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false }),
      supabase
        .from('feedback')
        .select('*, faculty:faculty_id(id, full_name, email, department)')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false }),
    ]);

    const tasks = tasksRes.data ?? [];
    const progress = computeProjectProgress(tasks);

    res.json({
      project: {
        ...enrichedList[0],
        ...progress,
      },
      tasks,
      documents: docsRes.data ?? [],
      feedback: feedbackRes.data ?? [],
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  authenticate,
  authorizeRoles('student', 'admin'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const user = req.user!;
      const body = parseWithSchema(createProjectSchema, req.body);

      await assertTeamMember(body.team_id, user);

      const supabase = getSupabaseAdmin();
      const { data: project, error } = await supabase
        .from('projects')
        .insert({
          title: body.title,
          description: body.description,
          category: body.category,
          team_id: body.team_id,
          created_by: user.id,
          status: 'planning',
          start_date: body.start_date,
          deadline: body.deadline,
        })
        .select('*')
        .single();

      if (error || !project) {
        throw new AppError(400, error?.message || 'Failed to create project', 'CREATE_FAILED');
      }

      const [enriched] = await enrichProjects([project]);
      res.status(201).json({ project: enriched });
    } catch (err) {
      next(err);
    }
  }
);

router.put('/:id', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const projectId = parseWithSchema(uuidSchema, req.params.id);
    const existing = await assertProjectAccess(projectId, req.user!);
    const body = parseWithSchema(updateProjectSchema, req.body);

    const effectiveStart = body.start_date ?? (existing.start_date as string);
    const effectiveDeadline = body.deadline ?? (existing.deadline as string);
    if (effectiveDeadline < effectiveStart) {
      throw new AppError(400, 'Deadline cannot be earlier than start date', 'VALIDATION_ERROR');
    }

    const updates: Record<string, unknown> = {};
    if (body.title !== undefined) updates.title = body.title;
    if (body.description !== undefined) updates.description = body.description;
    if (body.category !== undefined) updates.category = body.category;
    if (body.start_date !== undefined) updates.start_date = body.start_date;
    if (body.deadline !== undefined) updates.deadline = body.deadline;
    if (body.status !== undefined) {
      if (req.user!.role === 'faculty' && body.status === 'completed') {
        updates.status = body.status;
      } else if (req.user!.role !== 'faculty') {
        updates.status = body.status;
      }
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('projects')
      .update(updates)
      .eq('id', projectId)
      .select('*')
      .single();

    if (error || !data) {
      throw new AppError(400, error?.message || 'Failed to update project', 'UPDATE_FAILED');
    }

    const [enriched] = await enrichProjects([data]);
    res.json({ project: enriched });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const projectId = parseWithSchema(uuidSchema, req.params.id);
    const existing = await assertProjectAccess(projectId, req.user!);

    if (req.user!.role !== 'admin' && existing.created_by !== req.user!.id) {
      throw new AppError(
        403,
        'Only the project creator or an administrator can delete this project',
        'FORBIDDEN'
      );
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('projects').delete().eq('id', projectId);
    if (error) {
      throw new AppError(400, error.message, 'DELETE_FAILED');
    }

    res.json({ message: 'Project deleted successfully' });
  } catch (err) {
    next(err);
  }
});

export default router;
