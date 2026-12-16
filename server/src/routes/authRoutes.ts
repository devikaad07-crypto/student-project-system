import { Router, type Response } from 'express';
import { getSupabaseAdmin } from '../config/supabase.ts';
import { authenticate } from '../middleware/auth.ts';
import type { AuthenticatedRequest } from '../types/index.ts';
import { AppError } from '../utils/errors.ts';
import { parseWithSchema, updateProfileSchema } from '../utils/validation.ts';

const router = Router();

router.get('/me', authenticate, (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: req.user });
});

router.put('/me', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const user = req.user!;
    const body = parseWithSchema(updateProfileSchema, req.body);

    const updates: Record<string, unknown> = {};
    if (body.full_name !== undefined) updates.full_name = body.full_name;
    if (body.institutional_id !== undefined) updates.institutional_id = body.institutional_id;
    if (body.department !== undefined) updates.department = body.department;
    if (user.role === 'student' && body.semester !== undefined) {
      updates.semester = body.semester;
    }

    if (Object.keys(updates).length === 0) {
      res.json({ user });
      return;
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id)
      .select('*')
      .single();

    if (error || !data) {
      throw new AppError(400, error?.message || 'Failed to update profile', 'UPDATE_FAILED');
    }

    res.json({ user: data });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const supabase = getSupabaseAdmin();
    if (req.accessToken) {
      await supabase.auth.admin.signOut(req.accessToken);
    }
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
});

export default router;
