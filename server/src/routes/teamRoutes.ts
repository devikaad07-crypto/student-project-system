import crypto from 'crypto';
import { Router, type Response } from 'express';
import { z } from 'zod';
import { getSupabaseAdmin } from '../config/supabase.ts';
import { authenticate, authorizeRoles } from '../middleware/auth.ts';
import { createNotifications } from '../services/notificationService.ts';
import { assertTeamMember } from '../services/projectService.ts';
import type { AuthenticatedRequest } from '../types/index.ts';
import { AppError } from '../utils/errors.ts';
import {
  createTeamSchema,
  joinTeamSchema,
  parseWithSchema,
  uuidSchema,
} from '../utils/validation.ts';

const router = Router();

function generateInvitationCode(): string {
  return `PH-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const user = req.user!;
    const supabase = getSupabaseAdmin();

    let teamIds: string[] = [];
    if (user.role === 'admin') {
      const { data: allTeams, error } = await supabase
        .from('teams')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new AppError(500, error.message, 'DB_ERROR');
      teamIds = (allTeams ?? []).map((t) => t.id);
    } else if (user.role === 'faculty') {
      const { data: assignedProjects, error } = await supabase
        .from('projects')
        .select('team_id')
        .eq('faculty_id', user.id);
      if (error) throw new AppError(500, error.message, 'DB_ERROR');
      teamIds = Array.from(new Set((assignedProjects ?? []).map((p) => p.team_id)));
    } else {
      const { data: memberships, error } = await supabase
        .from('team_members')
        .select('team_id')
        .eq('user_id', user.id);
      if (error) throw new AppError(500, error.message, 'DB_ERROR');
      teamIds = (memberships ?? []).map((m) => m.team_id);
    }

    if (teamIds.length === 0) {
      res.json({ teams: [] });
      return;
    }

    const [teamsRes, membersRes] = await Promise.all([
      supabase.from('teams').select('*').in('id', teamIds).order('created_at', { ascending: false }),
      supabase
        .from('team_members')
        .select('id, team_id, user_id, role_in_team, joined_at, profiles:user_id(id, full_name, email, institutional_id, department, semester)')
        .in('team_id', teamIds),
    ]);

    if (teamsRes.error) throw new AppError(500, teamsRes.error.message, 'DB_ERROR');

    const membersByTeam = new Map<string, Array<Record<string, unknown>>>();
    for (const m of membersRes.data ?? []) {
      const arr = membersByTeam.get(m.team_id) ?? [];
      arr.push(m);
      membersByTeam.set(m.team_id, arr);
    }

    const teams = (teamsRes.data ?? []).map((t) => ({
      ...t,
      members: membersByTeam.get(t.id) ?? [],
    }));

    res.json({ teams });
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
      const body = parseWithSchema(createTeamSchema, req.body);
      const supabase = getSupabaseAdmin();

      const invitationCode = generateInvitationCode();
      const { data: team, error: teamError } = await supabase
        .from('teams')
        .insert({
          name: body.name,
          invitation_code: invitationCode,
          created_by: user.id,
        })
        .select('*')
        .single();

      if (teamError || !team) {
        throw new AppError(400, teamError?.message || 'Failed to create team', 'CREATE_FAILED');
      }

      const { error: memberError } = await supabase.from('team_members').insert({
        team_id: team.id,
        user_id: user.id,
        role_in_team: 'lead',
      });

      if (memberError) {
        await supabase.from('teams').delete().eq('id', team.id);
        throw new AppError(400, memberError.message, 'CREATE_FAILED');
      }

      res.status(201).json({ team });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/join',
  authenticate,
  authorizeRoles('student'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const user = req.user!;
      const body = parseWithSchema(joinTeamSchema, req.body);
      const supabase = getSupabaseAdmin();

      const { data: team, error: teamError } = await supabase
        .from('teams')
        .select('*')
        .eq('invitation_code', body.invitation_code)
        .maybeSingle();

      if (teamError || !team) {
        throw new AppError(404, 'Invalid invitation code. No matching team found.', 'INVALID_CODE');
      }

      const { data: existingMember } = await supabase
        .from('team_members')
        .select('id')
        .eq('team_id', team.id)
        .eq('user_id', user.id)
        .maybeSingle();

      if (existingMember) {
        throw new AppError(409, 'You are already a member of this team', 'ALREADY_MEMBER');
      }

      const { error: joinError } = await supabase.from('team_members').insert({
        team_id: team.id,
        user_id: user.id,
        role_in_team: 'member',
      });

      if (joinError) {
        throw new AppError(400, joinError.message, 'JOIN_FAILED');
      }

      await createNotifications([
        {
          user_id: team.created_by,
          type: 'team_invitation',
          title: 'New Team Member Joined',
          message: `${user.full_name} joined team "${team.name}" using invitation code ${team.invitation_code}.`,
        },
      ]);

      res.json({ team, message: `Joined team "${team.name}" successfully` });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const teamId = parseWithSchema(uuidSchema, req.params.id);
    await assertTeamMember(teamId, req.user!);

    const supabase = getSupabaseAdmin();
    const { data: team, error } = await supabase
      .from('teams')
      .select('*')
      .eq('id', teamId)
      .single();

    if (error || !team) {
      throw new AppError(404, 'Team not found', 'NOT_FOUND');
    }

    res.json({ team });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/members', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const teamId = parseWithSchema(uuidSchema, req.params.id);
    await assertTeamMember(teamId, req.user!);

    const supabase = getSupabaseAdmin();
    const { data: members, error } = await supabase
      .from('team_members')
      .select(
        'id, team_id, user_id, role_in_team, joined_at, profiles:user_id(id, full_name, email, institutional_id, department, semester, role)'
      )
      .eq('team_id', teamId)
      .order('joined_at', { ascending: true });

    if (error) {
      throw new AppError(500, error.message, 'DB_ERROR');
    }

    res.json({ members: members ?? [] });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/invite',
  authenticate,
  authorizeRoles('student', 'admin'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const teamId = parseWithSchema(uuidSchema, req.params.id);
      await assertTeamMember(teamId, req.user!);

      const inviteBody = parseWithSchema(
        z.object({ email: z.string().trim().email('Valid student email is required') }),
        req.body
      );

      const supabase = getSupabaseAdmin();
      const [{ data: team }, { data: targetStudent }] = await Promise.all([
        supabase.from('teams').select('*').eq('id', teamId).single(),
        supabase
          .from('profiles')
          .select('id, full_name, email, role, is_active')
          .eq('email', inviteBody.email.toLowerCase())
          .maybeSingle(),
      ]);

      if (!team) {
        throw new AppError(404, 'Team not found', 'NOT_FOUND');
      }
      if (!targetStudent || targetStudent.role !== 'student' || !targetStudent.is_active) {
        throw new AppError(404, 'No active student account found with that email', 'STUDENT_NOT_FOUND');
      }

      await createNotifications([
        {
          user_id: targetStudent.id,
          type: 'team_invitation',
          title: `Invitation to join "${team.name}"`,
          message: `${req.user!.full_name} invited you to join team "${team.name}". Use invitation code: ${team.invitation_code}`,
        },
      ]);

      res.json({ message: `Invitation sent to ${targetStudent.full_name}` });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
