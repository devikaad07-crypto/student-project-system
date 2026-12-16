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

export interface Profile {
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

export interface TeamMember {
  id: string;
  team_id: string;
  user_id: string;
  role_in_team: 'lead' | 'member';
  joined_at: string;
  profiles?: Pick<
    Profile,
    'id' | 'full_name' | 'email' | 'institutional_id' | 'department' | 'semester'
  >;
}

export interface Team {
  id: string;
  name: string;
  invitation_code: string;
  created_by: string;
  created_at: string;
  members?: TeamMember[];
}

export interface Project {
  id: string;
  title: string;
  description: string;
  category: string;
  team_id: string;
  faculty_id: string | null;
  created_by: string;
  status: ProjectStatus;
  start_date: string;
  deadline: string;
  created_at: string;
  updated_at: string;
  team?: Team | null;
  team_members?: TeamMember[];
  faculty?: Pick<Profile, 'id' | 'full_name' | 'email' | 'institutional_id' | 'department'> | null;
  total_tasks: number;
  completed_tasks: number;
  in_progress_tasks: number;
  todo_tasks: number;
  pending_tasks: number;
  progress_percentage: number;
}

export interface TaskItem {
  id: string;
  project_id: string;
  title: string;
  description: string;
  assigned_to: string | null;
  created_by: string;
  due_date: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  created_at: string;
  updated_at: string;
  assignee?: Pick<Profile, 'id' | 'full_name' | 'email' | 'institutional_id'> | null;
  project?: Pick<Project, 'id' | 'title' | 'status'> | null;
}

export interface DocumentItem {
  id: string;
  project_id: string;
  uploaded_by: string;
  title: string;
  description: string;
  file_name: string;
  file_path: string;
  file_size: number;
  mime_type: string;
  created_at: string;
  download_url?: string | null;
  uploader?: Pick<Profile, 'id' | 'full_name' | 'email'> | null;
  project?: Pick<Project, 'id' | 'title'> | null;
}

export interface FeedbackItem {
  id: string;
  project_id: string;
  faculty_id: string;
  comment: string;
  decision: FeedbackDecision;
  created_at: string;
  faculty?: Pick<Profile, 'id' | 'full_name' | 'email' | 'department'> | null;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  project_id: string | null;
  type: NotificationType;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
  project?: Pick<Project, 'id' | 'title'> | null;
}

export interface AdminStats {
  total_students: number;
  total_faculty: number;
  total_projects: number;
  active_projects: number;
  completed_projects: number;
}
