import { getSupabaseAdmin } from '../config/supabase.ts';
import type { NotificationType } from '../types/index.ts';

interface CreateNotificationInput {
  user_id: string;
  project_id?: string | null;
  type: NotificationType;
  title: string;
  message: string;
}

export async function createNotifications(items: CreateNotificationInput[]): Promise<void> {
  if (items.length === 0) return;
  const uniqueByUserAndMessage = new Map<string, CreateNotificationInput>();
  for (const item of items) {
    uniqueByUserAndMessage.set(`${item.user_id}:${item.type}:${item.message}`, item);
  }

  const supabase = getSupabaseAdmin();
  const payload = Array.from(uniqueByUserAndMessage.values()).map((item) => ({
    user_id: item.user_id,
    project_id: item.project_id ?? null,
    type: item.type,
    title: item.title,
    message: item.message,
    is_read: false,
  }));

  const { error } = await supabase.from('notifications').insert(payload);
  if (error) {
    console.error('[NotificationService] Failed to insert notifications:', error.message);
  }
}

export async function getTeamMemberUserIds(teamId: string): Promise<string[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('team_members')
    .select('user_id')
    .eq('team_id', teamId);

  if (error || !data) return [];
  return data.map((row) => row.user_id as string);
}

export async function syncUpcomingDeadlineNotifications(userId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { data: memberships } = await supabase
    .from('team_members')
    .select('team_id')
    .eq('user_id', userId);

  const teamIds = (memberships ?? []).map((m) => m.team_id as string);
  if (teamIds.length === 0) return;

  const today = new Date();
  const threeDaysOut = new Date(today.getTime() + 3 * 24 * 60 * 60 * 1000);
  const todayStr = today.toISOString().slice(0, 10);
  const futureStr = threeDaysOut.toISOString().slice(0, 10);

  const { data: upcomingProjects } = await supabase
    .from('projects')
    .select('id, title, deadline, status')
    .in('team_id', teamIds)
    .neq('status', 'completed')
    .neq('status', 'approved')
    .gte('deadline', todayStr)
    .lte('deadline', futureStr);

  if (!upcomingProjects || upcomingProjects.length === 0) return;

  const { data: existing } = await supabase
    .from('notifications')
    .select('project_id, message')
    .eq('user_id', userId)
    .eq('type', 'deadline_reminder')
    .gte('created_at', new Date(today.getTime() - 24 * 60 * 60 * 1000).toISOString());

  const existingKeys = new Set(
    (existing ?? []).map((n) => `${n.project_id}:${n.message}`)
  );

  const pendingNotifications: CreateNotificationInput[] = [];
  for (const project of upcomingProjects) {
    const message = `Project "${project.title}" has a deadline on ${project.deadline}.`;
    const key = `${project.id}:${message}`;
    if (!existingKeys.has(key)) {
      pendingNotifications.push({
        user_id: userId,
        project_id: project.id,
        type: 'deadline_reminder',
        title: 'Upcoming Project Deadline',
        message,
      });
    }
  }

  await createNotifications(pendingNotifications);
}
