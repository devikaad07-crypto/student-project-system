import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiRequest } from '../../services/api';
import type { AdminStats, Project } from '../../types';
import { formatDate } from '../../utils/format';
import { ProjectStatusText } from '../../components/StatusText';

export default function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [recentProjects, setRecentProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [statsRes, projRes] = await Promise.all([
          apiRequest<AdminStats>('/api/admin/stats'),
          apiRequest<{ projects: Project[] }>('/api/admin/projects?limit=6'),
        ]);
        if (!mounted) return;
        setStats(statsRes);
        setRecentProjects(projRes.projects);
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Failed to load administrator overview');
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

  return (
    <DashboardLayout
      title="Platform Administration"
      subtitle="Institution-wide oversight of student cohorts, faculty guides, and project records."
      actions={
        <Link
          to="/admin/projects"
          className="rounded-md bg-[#526B5B] px-4 py-2 text-sm font-medium text-white hover:bg-[#42584A] whitespace-nowrap"
        >
          Assign Faculty Guides
        </Link>
      }
    >
      {error && (
        <div className="mb-6 rounded-md border border-[#B42318]/25 bg-[#B42318]/5 p-4 text-sm text-[#B42318]">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-md border border-[#E5E5E1] bg-white p-5">
          <p className="text-xs font-medium text-[#777777]">Total Students</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#242424] tabular-nums">
            {loading ? '—' : stats?.total_students ?? 0}
          </p>
        </div>
        <div className="rounded-md border border-[#E5E5E1] bg-white p-5">
          <p className="text-xs font-medium text-[#777777]">Total Faculty</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#242424] tabular-nums">
            {loading ? '—' : stats?.total_faculty ?? 0}
          </p>
        </div>
        <div className="rounded-md border border-[#E5E5E1] bg-white p-5">
          <p className="text-xs font-medium text-[#777777]">Total Projects</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#242424] tabular-nums">
            {loading ? '—' : stats?.total_projects ?? 0}
          </p>
        </div>
        <div className="rounded-md border border-[#E5E5E1] bg-white p-5">
          <p className="text-xs font-medium text-[#777777]">Active Projects</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#242424] tabular-nums">
            {loading ? '—' : stats?.active_projects ?? 0}
          </p>
        </div>
        <div className="rounded-md border border-[#E5E5E1] bg-white p-5">
          <p className="text-xs font-medium text-[#777777]">Completed / Approved</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#526B5B] tabular-nums">
            {loading ? '—' : stats?.completed_projects ?? 0}
          </p>
        </div>
      </div>

      {/* Quick Navigation + Recent Projects */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <section className="rounded-md border border-[#E5E5E1] bg-white p-6 lg:col-span-4">
          <h2 className="border-b border-[#E5E5E1] pb-3 text-base font-semibold text-[#242424]">
            Management Consoles
          </h2>
          <div className="mt-4 divide-y divide-[#E5E5E1]">
            <Link
              to="/admin/students"
              className="flex items-center justify-between py-3 text-sm font-medium text-[#242424] hover:text-[#526B5B]"
            >
              <span>Student Accounts</span>
              <ArrowRight className="h-4 w-4 text-[#777777]" />
            </Link>
            <Link
              to="/admin/faculty"
              className="flex items-center justify-between py-3 text-sm font-medium text-[#242424] hover:text-[#526B5B]"
            >
              <span>Faculty Guides</span>
              <ArrowRight className="h-4 w-4 text-[#777777]" />
            </Link>
            <Link
              to="/admin/projects"
              className="flex items-center justify-between py-3 text-sm font-medium text-[#242424] hover:text-[#526B5B]"
            >
              <span>Projects & Guide Assignment</span>
              <ArrowRight className="h-4 w-4 text-[#777777]" />
            </Link>
          </div>
        </section>

        <section className="rounded-md border border-[#E5E5E1] bg-white p-6 lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[#E5E5E1] pb-3">
            <h2 className="text-base font-semibold text-[#242424]">Recent Projects</h2>
            <Link to="/admin/projects" className="text-xs font-medium text-[#526B5B] hover:underline">
              Manage all
            </Link>
          </div>

          {loading ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded bg-[#F1F1EE]" />
              ))}
            </div>
          ) : recentProjects.length === 0 ? (
            <p className="mt-6 text-sm text-[#777777]">No projects registered yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5E5E1] text-xs font-medium text-[#777777]">
                    <th className="pb-2.5 pr-4">Title</th>
                    <th className="pb-2.5 pr-4">Faculty Guide</th>
                    <th className="pb-2.5 pr-4">Status</th>
                    <th className="pb-2.5 text-right">Deadline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E1]">
                  {recentProjects.map((proj) => (
                    <tr key={proj.id} className="hover:bg-[#F8F8F6]">
                      <td className="py-3 pr-4">
                        <Link
                          to={`/projects/${proj.id}`}
                          className="font-medium text-[#242424] hover:text-[#526B5B] hover:underline"
                        >
                          {proj.title}
                        </Link>
                      </td>
                      <td className="py-3 pr-4 text-xs text-[#777777]">
                        {proj.faculty?.full_name ?? 'Unassigned'}
                      </td>
                      <td className="py-3 pr-4">
                        <ProjectStatusText status={proj.status} />
                      </td>
                      <td className="py-3 text-right font-mono text-xs text-[#777777] tabular-nums">
                        {formatDate(proj.deadline)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
