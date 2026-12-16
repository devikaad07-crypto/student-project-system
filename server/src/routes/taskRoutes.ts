import { Router, type Response } from 'express';
import { getSupabaseAdmin } from '../config/supabase.ts';
import { authenticate } from '../middleware/auth.ts';
import { createNotifications } from '../services/notificationService.ts';
import { assertProjectAccess } from '../services/projectService.ts';
import type { AuthenticatedRequest } from '../types/index.ts';
import { AppError } from '../utils/errors.ts';
import {
  createTaskSchema,
  parseWithSchema,
  updateTaskSchema,
  uuidSchema,
} from '../utils/validation.ts';

const router = Router();

router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const user = req.user!;
    const supabase = getSupabaseAdmin();
    const projectIdFilter = req.query.project_id
      ? parseWithSchema(uuidSchema, req.query.project_id)
      : null;

    if (projectIdFilter) {
      await assertProjectAccess(projectIdFilter, user);
      const { data, error } = await supabase
        .from('tasks')
        .select('*, assignee:assigned_to(id, full_name, email, institutional_id), project:project_id(id, title, status)')
        .eq('project_id', projectIdFilter)
        .order('created_at', { ascending: false });

      if (error) throw new AppError(500, error.message, 'DB_ERROR');
      res.json({ tasks: data ?? [] });
      return;
    }

    let accessibleProjectIds: string[] = [];
    if (user.role === 'admin') {
      const { data } = await supabase.from('projects').select('id');
      accessibleProjectIds = (data ?? []).map((p) => p.id);
    } else if (user.role === 'faculty') {
      const { data } = await supabase.from('projects').select('id').eq('faculty_id', user.id);
      accessibleProjectIds = (data ?? []).map((p) => p.id);
    } else {
      const { data: memberships } = await supabase
        .from('team_members')
        .select('team_id')
        .eq('user_id', user.id);
      const teamIds = (memberships ?? []).map((m) => m.team_id);
      if (teamIds.length > 0) {
        const { data: projects } = await supabase
          .from('projects')
          .select('id')
          .in('team_id', teamIds);
        accessibleProjectIds = (projects ?? []).map((p) => p.id);
      }
    }

    if (accessibleProjectIds.length === 0) {
      res.json({ tasks: [] });
      return;
    }

    const { data, error } = await supabase
      .from('tasks')
      .select('*, assignee:assigned_to(id, full_name, email, institutional_id), project:project_id(id, title, status)')
      .in('project_id', accessibleProjectIds)
      .order('created_at', { ascending: false });

    if (error) throw new AppError(500, error.message, 'DB_ERROR');
    res.json({ tasks: data ?? [] });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const user = req.user!;
    if (user.role === 'faculty') {
      throw new AppError(403, 'Faculty cannot create student tasks directly', 'FORBIDDEN');
    }

    const body = parseWithSchema(createTaskSchema, req.body);
    const project = await assertProjectAccess(body.project_id, user);
    const supabase = getSupabaseAdmin();

    if (body.assigned_to) {
      const { data: member } = await supabase
        .from('team_members')
        .select('id')
        .eq('team_id', project.team_id)
        .eq('user_id', body.assigned_to)
        .maybeSingle();

      if (!member) {
        throw new AppError(
          400,
          'Assigned student must be a member of the project team',
          'INVALID_ASSIGNEE'
        );
      }
    }

    const { data: task, error } = await supabase
      .from('tasks')
      .insert({
        project_id: body.project_id,
        title: body.title,
        description: body.description,
        assigned_to: body.assigned_to ?? null,
        created_by: user.id,
        due_date: body.due_date ?? null,
        priority: body.priority,
        status: body.status,
      })
      .select('*, assignee:assigned_to(id, full_name, email, institutional_id), project:project_id(id, title, status)')
      .single();

    if (error || !task) {
      throw new AppError(400, error?.message || 'Failed to create task', 'CREATE_FAILED');
    }

    if (project.status === 'planning') {
      await supabase
        .from('projects')
        .update({ status: 'in_progress' })
        .eq('id', body.project_id);
    }

    if (body.assigned_to && body.assigned_to !== user.id) {
      await createNotifications([
        {
          user_id: body.assigned_to,
          project_id: body.project_id,
          type: 'task_assigned',
          title: 'New Task Assigned',
          message: `You were assigned "${body.title}" in project "${project.title}".`,
        },
      ]);
    }

    res.status(201).json({ task });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const taskId = parseWithSchema(uuidSchema, req.params.id);
    const user = req.user!;
    if (user.role === 'faculty') {
      throw new AppError(403, 'Faculty cannot modify student tasks', 'FORBIDDEN');
    }

    const body = parseWithSchema(updateTaskSchema, req.body);
    const supabase = getSupabaseAdmin();

    const { data: existingTask, error: findError } = await supabase
      .from('tasks')
      .select('*')
      .eq('id', taskId)
      .single();

    if (findError || !existingTask) {
      throw new AppError(404, 'Task not found', 'NOT_FOUND');
    }

    const project = await assertProjectAccess(existingTask.project_id, user);

    if (body.assigned_to) {
      const { data: member } = await supabase
        .from('team_members')
        .select('id')
        .eq('team_id', project.team_id)
        .eq('user_id', body.assigned_to)
        .maybeSingle();
      if (!member) {
        throw new AppError(
          400,
          'Assigned student must be a member of the project team',
          'INVALID_ASSIGNEE'
        );
      }
    }

    const updates: Record<string, unknown> = {};
    if (body.title !== undefined) updates.title = body.title;
    if (body.description !== undefined) updates.description = body.description;
    if (body.assigned_to !== undefined) updates.assigned_to = body.assigned_to;
    if (body.due_date !== undefined) updates.due_date = body.due_date;
    if (body.priority !== undefined) updates.priority = body.priority;
    if (body.status !== undefined) updates.status = body.status;

    const { data: updated, error } = await supabase
      .from('tasks')
      .update(updates)
      .eq('id', taskId)
      .select('*, assignee:assigned_to(id, full_name, email, institutional_id), project:project_id(id, title, status)')
      .single();

    if (error || !updated) {
      throw new AppError(400, error?.message || 'Failed to update task', 'UPDATE_FAILED');
    }

    if (
      body.assigned_to &&
      body.assigned_to !== existingTask.assigned_to &&
      body.assigned_to !== user.id
    ) {
      await createNotifications([
        {
          user_id: body.assigned_to,
          project_id: existingTask.project_id,
          type: 'task_assigned',
          title: 'Task Assigned to You',
          message: `You were assigned "${updated.title}" in project "${project.title}".`,
        },
      ]);
    }

    res.json({ task: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const taskId = parseWithSchema(uuidSchema, req.params.id);
    const user = req.user!;
    if (user.role === 'faculty') {
      throw new AppError(403, 'Faculty cannot delete student tasks', 'FORBIDDEN');
    }

    const supabase = getSupabaseAdmin();
    const { data: existingTask, error: findError } = await supabase
      .from('tasks')
      .select('id, project_id')
      .eq('id', taskId)
      .single();

    if (findError || !existingTask) {
      throw new AppError(404, 'Task not found', 'NOT_FOUND');
    }

    await assertProjectAccess(existingTask.project_id, user);

    const { error } = await supabase.from('tasks').delete().eq('id', taskId);
    if (error) {
      throw new AppError(400, error.message, 'DELETE_FAILED');
    }

    res.json({ message: 'Task deleted successfully' });
  } catch (err) {
    next(err);
  }
});

export default router;
