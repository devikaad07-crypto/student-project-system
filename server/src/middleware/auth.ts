import type { NextFunction, Response } from 'express';
import { getSupabaseAdmin } from '../config/supabase.ts';
import type { AuthenticatedRequest, ProfileRecord, UserRole } from '../types/index.ts';
import { AppError } from '../utils/errors.ts';

export async function authenticate(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Missing or invalid authorization token', 'UNAUTHORIZED');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(401, 'Missing authorization token', 'UNAUTHORIZED');
    }

    const supabase = getSupabaseAdmin();
    const { data: userData, error: authError } = await supabase.auth.getUser(token);

    if (authError || !userData?.user) {
      throw new AppError(401, 'Session expired or invalid token', 'INVALID_TOKEN');
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userData.user.id)
      .single();

    if (profileError || !profile) {
      throw new AppError(403, 'User profile record not found', 'PROFILE_NOT_FOUND');
    }

    if (!profile.is_active) {
      throw new AppError(
        403,
        'Your account has been deactivated. Contact an administrator.',
        'ACCOUNT_DEACTIVATED'
      );
    }

    req.user = profile as ProfileRecord;
    req.accessToken = token;
    next();
  } catch (err) {
    next(err);
  }
}

export function authorizeRoles(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          403,
          'You do not have permission to perform this action',
          'FORBIDDEN'
        )
      );
      return;
    }
    next();
  };
}
