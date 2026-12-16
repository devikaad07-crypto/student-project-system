import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiRequest } from '../../services/api';
import type { Project } from '../../types';
import { formatDate } from '../../utils/format';
import { ProjectStatusText } from '../../components/StatusText';

export default function FacultyProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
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

  const filtered = projects.filter((p) => {
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      (p.team?.name ?? '').toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  return (
    <DashboardLayout
      title="Assigned Projects"
      subtitle="Review progress, inspect student documents, and issue feedback or approval."
    >
      {error && (
        <div className="mb-6 rounded-md border border-[#B42318]/25 bg-[#B42318]/5 p-4 text-sm text-[#B42318]">
          {error}
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#777777]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search assigned projects..."
            className="w-full rounded-md border border-[#E5E5E1] bg-white py-2 pl-9 pr-3 text-sm focus:border-[#526B5B] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="planning">Planning</option>
          <option value="in_progress">In Progress</option>
          <option value="under_review">Under Review</option>
          <option value="modifications_requested">Modifications Requested</option>
          <option value="approved">Approved</option>
          <option value="completed">Completed</option>
        </select>
      </div>

      <div className="rounded-md border border-[#E5E5E1] bg-white">
        {loading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded bg-[#F1F1EE]" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#777777]">
            No assigned projects match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E5E1] bg-[#F8F8F6] text-xs font-medium text-[#777777]">
                  <th className="px-5 py-3">Project</th>
                  <th className="px-5 py-3">Team</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Progress</th>
                  <th className="px-5 py-3">Deadline</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E1]">
                {filtered.map((project) => (
                  <tr key={project.id} className="hover:bg-[#F8F8F6]">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[#242424]">{project.title}</p>
                      <p className="text-xs text-[#777777]">{project.category}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#777777]">
                      <p className="font-medium text-[#242424]">
                        {project.team?.name ?? 'Team'}
                      </p>
                      <p>{project.team_members?.length ?? 0} members</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <ProjectStatusText status={project.status} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#F1F1EE]">
                          <div
                            className="h-full bg-[#526B5B]"
                            style={{ width: `${project.progress_percentage}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs text-[#242424] tabular-nums">
                          {project.progress_percentage}%
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#777777] tabular-nums">
                      {formatDate(project.deadline)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        to={`/projects/${project.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#526B5B] hover:underline whitespace-nowrap"
                      >
                        <span>Review</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
