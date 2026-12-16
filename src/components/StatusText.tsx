import { CheckCircle2, AlertTriangle, Clock, FileCheck2 } from 'lucide-react';
import type { ProjectStatus, TaskPriority } from '../types';
import { formatPriority, formatProjectStatus } from '../utils/format';

export function ProjectStatusText({ status }: { status: ProjectStatus }) {
  const config: Record<ProjectStatus, { color: string; icon: typeof Clock }> = {
    planning: { color: 'text-[#777777]', icon: Clock },
    in_progress: { color: 'text-[#242424]', icon: Clock },
    under_review: { color: 'text-[#9A6700]', icon: Clock },
    modifications_requested: { color: 'text-[#B42318]', icon: AlertTriangle },
    approved: { color: 'text-[#526B5B]', icon: CheckCircle2 },
    completed: { color: 'text-[#526B5B]', icon: FileCheck2 },
  };

  const { color, icon: Icon } = config[status] ?? config.planning;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${color}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{formatProjectStatus(status)}</span>
    </span>
  );
}

export function PriorityText({ priority }: { priority: TaskPriority }) {
  const colorMap: Record<TaskPriority, string> = {
    low: 'text-[#777777]',
    medium: 'text-[#9A6700]',
    high: 'text-[#B42318]',
  };

  return (
    <span className={`text-xs font-medium whitespace-nowrap ${colorMap[priority]}`}>
      {formatPriority(priority)} Priority
    </span>
  );
}
