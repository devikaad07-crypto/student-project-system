import { Router, type Response } from 'express';
import { getSupabaseAdmin } from '../config/supabase.ts';
import { authenticate } from '../middleware/auth.ts';
import { syncUpcomingDeadlineNotifications } from '../services/notificationService.ts';
import type { AuthenticatedRequest } from '../types/index.ts';
import { AppError } from '../utils/errors.ts';
import { parseWithSchema, uuidSchema } from '../utils/validation.ts';

const router = Router();

router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const user = req.user!;
    if (user.role === 'student') {
      await syncUpcomingDeadlineNotifications(user.id);
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('notifications')
      .select('*, project:project_id(id, title)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw new AppError(500, error.message, 'DB_ERROR');

    const notifications = data ?? [];
    const unreadCount = notifications.filter((n) => !n.is_read).length;

    res.json({
      notifications,
      unread_count: unreadCount,
    });
  } catch (err) {
    next(err);
  }
});

router.put('/read-all', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', req.user!.id)
      .eq('is_read', false);

    if (error) throw new AppError(500, error.message, 'DB_ERROR');
    res.json({ message: 'All notifications marked as read' });
  } catch (err) {
    next(err);
  }
});

router.put('/:id/read', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const notificationId = parseWithSchema(uuidSchema, req.params.id);
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notificationId)
      .eq('user_id', req.user!.id)
      .select('*')
      .single();

    if (error || !data) {
      throw new AppError(404, 'Notification not found', 'NOT_FOUND');
    }

    res.json({ notification: data });
  } catch (err) {
    next(err);
  }
});

export default router;
