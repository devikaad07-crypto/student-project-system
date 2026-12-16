import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiRequest } from '../../services/api';
import type { Profile, Project } from '../../types';
import { formatDate } from '../../utils/format';
import { ProjectStatusText } from '../../components/StatusText';

export default function AdminProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [facultyList, setFacultyList] = useState<Profile[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 15;
  const [loading, setLoading] = useState(true);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        ...(search.trim() ? { search: search.trim() } : {}),
      });

      const [projRes, facRes] = await Promise.all([
        apiRequest<{ projects: Project[]; pagination: { total: number } }>(
          `/api/admin/projects?${params.toString()}`
        ),
        apiRequest<{ faculty: Profile[] }>('/api/admin/faculty?limit=100'),
      ]);

      setProjects(projRes.projects);
      setTotal(projRes.pagination.total);
      setFacultyList(facRes.faculty.filter((f) => f.is_active));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAssignFaculty = async (projectId: string, facultyId: string) => {
    setAssigningId(projectId);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/projects/${projectId}/assign-faculty`, {
        method: 'PUT',
        body: JSON.stringify({ faculty_id: facultyId || null }),
      });
      setNotice('Faculty guide assignment updated and notifications dispatched.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign faculty guide');
    } finally {
      setAssigningId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <DashboardLayout
      title="Projects & Faculty Assignment"
      subtitle="Review all institutional projects and assign active faculty guides to teams."
    >
      {error && (
        <div className="mb-6 rounded-md border border-[#B42318]/25 bg-[#B42318]/5 p-4 text-sm text-[#B42318]">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-6 rounded-md border border-[#526B5B]/30 bg-[#526B5B]/5 p-4 text-sm text-[#526B5B]">
          {notice}
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#777777]" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search projects by title or category..."
            className="w-full rounded-md border border-[#E5E5E1] bg-white py-2 pl-9 pr-3 text-sm focus:border-[#526B5B] focus:outline-none"
          />
        </div>
        <span className="font-mono text-xs text-[#777777] tabular-nums">
          Total Projects: {total}
        </span>
      </div>

      <div className="rounded-md border border-[#E5E5E1] bg-white">
        {loading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded bg-[#F1F1EE]" />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#777777]">
            No projects found.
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
                  <th className="px-5 py-3">Faculty Guide</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E1]">
                {projects.map((project) => (
                  <tr key={project.id} className="hover:bg-[#F8F8F6]">
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/projects/${project.id}`}
                        className="font-medium text-[#242424] hover:text-[#526B5B] hover:underline"
                      >
                        {project.title}
                      </Link>
                      <p className="text-xs text-[#777777]">{project.category}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#777777]">
                      <p className="font-medium text-[#242424]">
                        {project.team?.name ?? 'Team'}
                      </p>
                      <p>{project.team_members?.length ?? 0} students</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <ProjectStatusText status={project.status} />
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#242424] tabular-nums">
                      {project.progress_percentage}%
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#777777] tabular-nums">
                      {formatDate(project.deadline)}
                    </td>
                    <td className="px-5 py-3.5">
                      <select
                        aria-label={`Assign faculty guide for ${project.title}`}
                        disabled={assigningId === project.id}
                        value={project.faculty_id ?? ''}
                        onChange={(e) => handleAssignFaculty(project.id, e.target.value)}
                        className="w-52 rounded-md border border-[#E5E5E1] bg-white px-2.5 py-1.5 text-xs focus:border-[#526B5B] focus:outline-none disabled:opacity-60"
                      >
                        <option value="">Unassigned</option>
                        {facultyList.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.full_name} ({f.department})
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E5E5E1] px-5 py-3 text-xs text-[#777777]">
            <span className="font-mono tabular-nums">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded border border-[#E5E5E1] px-3 py-1 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border border-[#E5E5E1] px-3 py-1 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
