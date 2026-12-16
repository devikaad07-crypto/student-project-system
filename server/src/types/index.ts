import type { Request } from 'express';

export type UserRole = 'student' | 'faculty' | 'admin';

export type ProjectStatus =
  | 'planning'
  | 'in_progress'
  | 'under_review'
  | 'modifications_requested'
  | 'approved'
  | 'completed';

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskStatus = 'todo' | 'in_progress' | 'completed';
export type FeedbackDecision = 'comment' | 'approved' | 'modifications_requested';
export type NotificationType =
  | 'task_assigned'
  | 'deadline_reminder'
  | 'faculty_feedback'
  | 'project_approved'
  | 'modification_requested'
  | 'team_invitation'
  | 'faculty_assigned';

export interface ProfileRecord {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  institutional_id: string;
  department: string;
  semester: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuthenticatedRequest extends Request {
  user?: ProfileRecord;
  accessToken?: string;
}
