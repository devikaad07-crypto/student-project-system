import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/api';
import type { Project } from '../../types';
import { daysUntil, formatDate } from '../../utils/format';
import { ProjectStatusText } from '../../components/StatusText';

export default function FacultyDashboard() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const res = await apiRequest<{ projects: Project[] }>('/api/faculty/projects');
        if (mounted) setProjects(res.projects);
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Failed to load assigned projects');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  const uniqueStudentIds = new Set<string>();
  for (const proj of projects) {
    for (const m of proj.team_members ?? []) {
      uniqueStudentIds.add(m.user_id);
    }
  }

  const projectsRequiringReview = projects.filter(
    (p) => p.status === 'under_review' || p.status === 'in_progress' || p.status === 'planning'
  );

  const upcomingDeadlines = projects
    .filter((p) => p.status !== 'approved' && p.status !== 'completed')
    .sort((a, b) => a.deadline.localeCompare(b.deadline))
    .slice(0, 5);

  const recentlyUpdated = [...projects]
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, 5);

  return (
    <DashboardLayout
      title={`Faculty Portal · ${user?.full_name ?? ''}`}
      subtitle={`${user?.department ?? ''} · Assigned Project Guidance`}
      actions={
        <Link
          to="/faculty/projects"
          className="rounded-md bg-[#526B5B] px-4 py-2 text-sm font-medium text-white hover:bg-[#42584A] whitespace-nowrap"
        >
          All Assigned Projects
        </Link>
      }
    >
      {error && (
        <div className="mb-6 rounded-md border border-[#B42318]/25 bg-[#B42318]/5 p-4 text-sm text-[#B42318]">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-md border border-[#E5E5E1] bg-white p-5">
          <p className="text-xs font-medium text-[#777777]">Assigned Projects</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#242424] tabular-nums">
            {loading ? '—' : projects.length}
          </p>
        </div>
        <div className="rounded-md border border-[#E5E5E1] bg-white p-5">
          <p className="text-xs font-medium text-[#777777]">Total Guided Students</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#242424] tabular-nums">
            {loading ? '—' : uniqueStudentIds.size}
          </p>
        </div>
        <div className="rounded-md border border-[#E5E5E1] bg-white p-5">
          <p className="text-xs font-medium text-[#777777]">Requiring Review</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#9A6700] tabular-nums">
            {loading ? '—' : projectsRequiringReview.length}
          </p>
        </div>
        <div className="rounded-md border border-[#E5E5E1] bg-white p-5">
          <p className="text-xs font-medium text-[#777777]">Approved / Completed</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#526B5B] tabular-nums">
            {loading
              ? '—'
              : projects.filter((p) => p.status === 'approved' || p.status === 'completed').length}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <section className="rounded-md border border-[#E5E5E1] bg-white p-6 lg:col-span-6">
          <h2 className="border-b border-[#E5E5E1] pb-3 text-base font-semibold text-[#242424]">
            Upcoming Deadlines
          </h2>
          {loading ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded bg-[#F1F1EE]" />
              ))}
            </div>
          ) : upcomingDeadlines.length === 0 ? (
            <p className="mt-6 text-sm text-[#777777]">
              No pending deadlines across your assigned projects.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#E5E5E1]">
              {upcomingDeadlines.map((project) => {
                const remaining = daysUntil(project.deadline);
                return (
                  <Link
                    key={project.id}
                    to={`/projects/${project.id}`}
                    className="flex items-center justify-between gap-4 py-3 hover:bg-[#F8F8F6] px-2 -mx-2 rounded"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#242424]">
                        {project.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#777777]">
                        {project.team?.name ?? 'Team'} ·{' '}
                        <span className="tabular-nums">{project.progress_percentage}%</span> tasks
                        done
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
                            : remaining <= 5
                              ? 'text-[#9A6700]'
                              : 'text-[#777777]'
                        }`}
                      >
                        {remaining < 0
                          ? `${Math.abs(remaining)}d overdue`
                          : `${remaining}d left`}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-md border border-[#E5E5E1] bg-white p-6 lg:col-span-6">
          <h2 className="border-b border-[#E5E5E1] pb-3 text-base font-semibold text-[#242424]">
            Recently Updated Projects
          </h2>
          {loading ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded bg-[#F1F1EE]" />
              ))}
            </div>
          ) : recentlyUpdated.length === 0 ? (
            <p className="mt-6 text-sm text-[#777777]">
              No projects are currently assigned to you by an administrator.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#E5E5E1]">
              {recentlyUpdated.map((project) => (
                <Link
                  key={project.id}
                  to={`/projects/${project.id}`}
                  className="flex items-center justify-between gap-4 py-3 hover:bg-[#F8F8F6] px-2 -mx-2 rounded"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#242424]">{project.title}</p>
                    <div className="mt-1 flex items-center gap-2 text-xs text-[#777777]">
                      <ProjectStatusText status={project.status} />
                      <span aria-hidden="true">·</span>
                      <span>Updated {formatDate(project.updated_at)}</span>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#777777]" />
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
