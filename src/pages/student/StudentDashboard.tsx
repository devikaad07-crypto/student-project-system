import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/api';
import type { Project, TaskItem } from '../../types';
import { daysUntil, formatDate } from '../../utils/format';
import { ProjectStatusText } from '../../components/StatusText';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [projRes, taskRes] = await Promise.all([
          apiRequest<{ projects: Project[] }>('/api/projects'),
          apiRequest<{ tasks: TaskItem[] }>('/api/tasks'),
        ]);
        if (!mounted) return;
        setProjects(projRes.projects);
        setTasks(taskRes.tasks);
      } catch (err) {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'Failed to load dashboard data');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  const totalProjects = projects.length;
  const completedProjects = projects.filter(
    (p) => p.status === 'completed' || p.status === 'approved'
  ).length;
  const activeProjects = totalProjects - completedProjects;
  const pendingTasks = tasks.filter((t) => t.status !== 'completed');

  const upcomingDeadlines = projects
    .filter((p) => p.status !== 'completed' && p.status !== 'approved')
    .sort((a, b) => a.deadline.localeCompare(b.deadline))
    .slice(0, 5);

  const recentActivity = [...projects]
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, 5);

  return (
    <DashboardLayout
      title={`Welcome back, ${user?.full_name.split(' ')[0] ?? 'Student'}`}
      subtitle={`${user?.department ?? ''} · Semester ${user?.semester ?? '—'}`}
      actions={
        <Link
          to="/student/projects"
          className="rounded-md bg-[#526B5B] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#42584A] whitespace-nowrap"
        >
          Manage Projects
        </Link>
      }
    >
      {error && (
        <div className="mb-6 rounded-md border border-[#B42318]/25 bg-[#B42318]/5 p-4 text-sm text-[#B42318]">
          {error}
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-md border border-[#E5E5E1] bg-white p-5">
          <p className="text-xs font-medium text-[#777777]">Total Projects</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#242424] tabular-nums">
            {loading ? '—' : totalProjects}
          </p>
        </div>
        <div className="rounded-md border border-[#E5E5E1] bg-white p-5">
          <p className="text-xs font-medium text-[#777777]">Active Projects</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#242424] tabular-nums">
            {loading ? '—' : activeProjects}
          </p>
        </div>
        <div className="rounded-md border border-[#E5E5E1] bg-white p-5">
          <p className="text-xs font-medium text-[#777777]">Completed / Approved</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#526B5B] tabular-nums">
            {loading ? '—' : completedProjects}
          </p>
        </div>
        <div className="rounded-md border border-[#E5E5E1] bg-white p-5">
          <p className="text-xs font-medium text-[#777777]">Pending Tasks</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#242424] tabular-nums">
            {loading ? '—' : pendingTasks.length}
          </p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Upcoming Deadlines */}
        <section className="rounded-md border border-[#E5E5E1] bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#E5E5E1] pb-3">
            <h2 className="text-base font-semibold text-[#242424]">Upcoming Deadlines</h2>
            <Link
              to="/student/projects"
              className="text-xs font-medium text-[#526B5B] hover:underline"
            >
              View all
            </Link>
          </div>

          {loading ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded bg-[#F1F1EE]" />
              ))}
            </div>
          ) : upcomingDeadlines.length === 0 ? (
            <div className="mt-6 text-sm text-[#777777]">
              No active project deadlines scheduled.{' '}
              <Link to="/student/projects" className="font-medium text-[#526B5B] hover:underline">
                Create or join a project
              </Link>
              .
            </div>
          ) : (
            <div className="mt-4 divide-y divide-[#E5E5E1]">
              {upcomingDeadlines.map((project) => {
                const remaining = daysUntil(project.deadline);
                return (
                  <Link
                    key={project.id}
                    to={`/projects/${project.id}`}
                    className="flex items-center justify-between gap-4 py-3 transition-colors hover:bg-[#F8F8F6] px-2 -mx-2 rounded"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#242424]">
                        {project.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#777777]">
                        {project.team?.name ?? 'Team'} ·{' '}
                        <span className="tabular-nums">{project.progress_percentage}%</span> complete
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="inline-flex items-center gap-1.5 font-mono text-xs text-[#242424] tabular-nums">
                        <Calendar className="h-3.5 w-3.5 text-[#777777]" aria-hidden="true" />
                        {formatDate(project.deadline)}
                      </p>
                      <p
                        className={`mt-0.5 text-xs tabular-nums ${
                          remaining < 0
                            ? 'text-[#B42318]'
                            : remaining <= 3
                              ? 'text-[#9A6700]'
                              : 'text-[#777777]'
                        }`}
                      >
                        {remaining < 0
                          ? `${Math.abs(remaining)}d overdue`
                          : remaining === 0
                            ? 'Due today'
                            : `${remaining}d remaining`}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Project Activity */}
        <section className="rounded-md border border-[#E5E5E1] bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#E5E5E1] pb-3">
            <h2 className="text-base font-semibold text-[#242424]">Recent Project Activity</h2>
            <Link
              to="/student/tasks"
              className="text-xs font-medium text-[#526B5B] hover:underline"
            >
              Open Kanban
            </Link>
          </div>

          {loading ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded bg-[#F1F1EE]" />
              ))}
            </div>
          ) : recentActivity.length === 0 ? (
            <div className="mt-6 text-sm text-[#777777]">
              No recent project activity yet. Start by forming a team and adding tasks.
            </div>
          ) : (
            <div className="mt-4 divide-y divide-[#E5E5E1]">
              {recentActivity.map((project) => (
                <Link
                  key={project.id}
                  to={`/projects/${project.id}`}
                  className="flex items-center justify-between gap-4 py-3 transition-colors hover:bg-[#F8F8F6] px-2 -mx-2 rounded"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#242424]">{project.title}</p>
                    <div className="mt-1 flex items-center gap-2 text-xs text-[#777777]">
                      <ProjectStatusText status={project.status} />
                      <span aria-hidden="true">·</span>
                      <span>Updated {formatDate(project.updated_at)}</span>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#777777]" aria-hidden="true" />
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
