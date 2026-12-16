import { Router, type Response } from 'express';
import { getSupabaseAdmin } from '../config/supabase.ts';
import { authenticate, authorizeRoles } from '../middleware/auth.ts';
import { createNotifications, getTeamMemberUserIds } from '../services/notificationService.ts';
import { assertProjectAccess, enrichProjects } from '../services/projectService.ts';
import type { AuthenticatedRequest } from '../types/index.ts';
import { AppError } from '../utils/errors.ts';
import {
  facultyFeedbackSchema,
  facultyReviewSchema,
  parseWithSchema,
  uuidSchema,
} from '../utils/validation.ts';

const router = Router();

router.get(
  '/projects',
  authenticate,
  authorizeRoles('faculty', 'admin'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const user = req.user!;
      const supabase = getSupabaseAdmin();

      let query = supabase.from('projects').select('*').order('deadline', { ascending: true });
      if (user.role === 'faculty') {
        query = query.eq('faculty_id', user.id);
      }

      const { data, error } = await query;
      if (error) throw new AppError(500, error.message, 'DB_ERROR');

      const projects = await enrichProjects(data ?? []);
      res.json({ projects });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/feedback',
  authenticate,
  authorizeRoles('faculty', 'admin'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const user = req.user!;
      const body = parseWithSchema(facultyFeedbackSchema, req.body);
      const project = await assertProjectAccess(body.project_id, user);

      const supabase = getSupabaseAdmin();
      const { data: feedback, error } = await supabase
        .from('feedback')
        .insert({
          project_id: body.project_id,
          faculty_id: user.id,
          comment: body.comment,
          decision: 'comment',
        })
        .select('*, faculty:faculty_id(id, full_name, email, department)')
        .single();

      if (error || !feedback) {
        throw new AppError(400, error?.message || 'Failed to save feedback', 'CREATE_FAILED');
      }

      const memberIds = await getTeamMemberUserIds(project.team_id as string);
      await createNotifications(
        memberIds.map((memberId) => ({
          user_id: memberId,
          project_id: body.project_id,
          type: 'faculty_feedback',
          title: 'New Faculty Feedback',
          message: `${user.full_name} posted feedback on "${project.title}": "${body.comment.slice(0, 120)}"`,
        }))
      );

      res.status(201).json({ feedback });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/projects/:id/review',
  authenticate,
  authorizeRoles('faculty', 'admin'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const projectId = parseWithSchema(uuidSchema, req.params.id);
      const user = req.user!;
      const body = parseWithSchema(facultyReviewSchema, req.body);
      const project = await assertProjectAccess(projectId, user);

      const newStatus =
        body.decision === 'approved' ? 'approved' : 'modifications_requested';

      const supabase = getSupabaseAdmin();
      const [projectRes, feedbackRes] = await Promise.all([
        supabase
          .from('projects')
          .update({ status: newStatus })
          .eq('id', projectId)
          .select('*')
          .single(),
        supabase
          .from('feedback')
          .insert({
            project_id: projectId,
            faculty_id: user.id,
            comment: body.comment,
            decision: body.decision,
          })
          .select('*, faculty:faculty_id(id, full_name, email, department)')
          .single(),
      ]);

      if (projectRes.error || !projectRes.data) {
        throw new AppError(
          400,
          projectRes.error?.message || 'Failed to update project status',
          'UPDATE_FAILED'
        );
      }

      const memberIds = await getTeamMemberUserIds(project.team_id as string);
      const notifType =
        body.decision === 'approved' ? 'project_approved' : 'modification_requested';
      const notifTitle =
        body.decision === 'approved'
          ? 'Project Approved'
          : 'Project Modifications Requested';

      await createNotifications(
        memberIds.map((memberId) => ({
          user_id: memberId,
          project_id: projectId,
          type: notifType,
          title: notifTitle,
          message: `${user.full_name} marked "${project.title}" as ${
            body.decision === 'approved' ? 'Approved' : 'Modifications Requested'
          }: "${body.comment.slice(0, 120)}"`,
        }))
      );

      const [enriched] = await enrichProjects([projectRes.data]);
      res.json({
        project: enriched,
        feedback: feedbackRes.data ?? null,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
