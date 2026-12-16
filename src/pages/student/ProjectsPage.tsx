import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Check, Plus, UserPlus, Users, ArrowRight } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiRequest } from '../../services/api';
import type { Project, Team } from '../../types';
import { formatDate } from '../../utils/format';
import { ProjectStatusText } from '../../components/StatusText';

const PROJECT_CATEGORIES = [
  'Web Application',
  'Machine Learning & AI',
  'Embedded Systems & IoT',
  'Cloud & Distributed Systems',
  'Cybersecurity',
  'Mobile Application',
  'Data Engineering',
  'Mechanical / CAD Design',
];

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Team forms
  const [teamName, setTeamName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [creatingTeam, setCreatingTeam] = useState(false);
  const [joiningTeam, setJoiningTeam] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Invite classmate form
  const [inviteTeamId, setInviteTeamId] = useState<string>('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [sendingInvite, setSendingInvite] = useState(false);

  // Create project modal
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(PROJECT_CATEGORIES[0]);
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [deadline, setDeadline] = useState(() => {
    const d = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [creatingProject, setCreatingProject] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const [projRes, teamRes] = await Promise.all([
        apiRequest<{ projects: Project[] }>('/api/projects'),
        apiRequest<{ teams: Team[] }>('/api/teams'),
      ]);
      setProjects(projRes.projects);
      setTeams(teamRes.teams);
      if (teamRes.teams.length > 0 && !selectedTeamId) {
        setSelectedTeamId(teamRes.teams[0].id);
      }
      if (teamRes.teams.length > 0 && !inviteTeamId) {
        setInviteTeamId(teamRes.teams[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  }, [inviteTeamId, selectedTeamId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateTeam = async (e: FormEvent) => {
    e.preventDefault();
    if (!teamName.trim()) return;
    setCreatingTeam(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ team: Team }>('/api/teams', {
        method: 'POST',
        body: JSON.stringify({ name: teamName.trim() }),
      });
      setTeamName('');
      setNotice(`Team "${res.team.name}" created. Invitation code: ${res.team.invitation_code}`);
      await loadData();
      setSelectedTeamId(res.team.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create team');
    } finally {
      setCreatingTeam(false);
    }
  };

  const handleJoinTeam = async (e: FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setJoiningTeam(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ team: Team; message: string }>('/api/teams/join', {
        method: 'POST',
        body: JSON.stringify({ invitation_code: inviteCode.trim().toUpperCase() }),
      });
      setInviteCode('');
      setNotice(res.message);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join team');
    } finally {
      setJoiningTeam(false);
    }
  };

  const handleSendInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!inviteTeamId || !inviteEmail.trim()) return;
    setSendingInvite(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ message: string }>(`/api/teams/${inviteTeamId}/invite`, {
        method: 'POST',
        body: JSON.stringify({ email: inviteEmail.trim() }),
      });
      setInviteEmail('');
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send invitation');
    } finally {
      setSendingInvite(false);
    }
  };

  const handleCreateProject = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingProject(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category,
          team_id: selectedTeamId,
          start_date: startDate,
          deadline,
        }),
      });
      setTitle('');
      setDescription('');
      setShowCreateProject(false);
      setNotice('Project created successfully.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create project');
    } finally {
      setCreatingProject(false);
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // Clipboard unsupported
    }
  };

  return (
    <DashboardLayout
      title="My Projects & Teams"
      subtitle="Form project teams, share invitation codes, and manage academic deliverables."
      actions={
        <button
          type="button"
          onClick={() => {
            if (teams.length === 0) {
              setError('Create or join a team first before creating a project.');
              return;
            }
            setShowCreateProject((v) => !v);
          }}
          className="inline-flex items-center gap-2 rounded-md bg-[#526B5B] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#42584A] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Project</span>
        </button>
      }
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

      {/* Create Project Panel */}
      {showCreateProject && (
        <section className="mb-6 rounded-md border border-[#E5E5E1] bg-white p-6">
          <div className="flex items-center justify-between border-b border-[#E5E5E1] pb-3">
            <h2 className="text-base font-semibold text-[#242424]">Create Academic Project</h2>
            <button
              type="button"
              onClick={() => setShowCreateProject(false)}
              className="text-xs font-medium text-[#777777] hover:text-[#242424]"
            >
              Close
            </button>
          </div>
          <form onSubmit={handleCreateProject} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-[#242424]">Project Title</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Autonomous Campus Shuttle Telemetry"
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#242424]">Team</label>
                <select
                  required
                  value={selectedTeamId}
                  onChange={(e) => setSelectedTeamId(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.invitation_code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#242424]">Description</label>
              <textarea
                required
                minLength={10}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Outline the problem statement, architecture, and expected milestones..."
                className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-sm font-medium text-[#242424]">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                >
                  {PROJECT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#242424]">Start Date</label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm font-mono focus:border-[#526B5B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#242424]">Deadline</label>
                <input
                  type="date"
                  required
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm font-mono focus:border-[#526B5B] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateProject(false)}
                className="rounded-md border border-[#E5E5E1] px-4 py-2 text-sm font-medium text-[#242424] hover:bg-[#F8F8F6]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingProject}
                className="rounded-md bg-[#526B5B] px-4 py-2 text-sm font-medium text-white hover:bg-[#42584A] disabled:opacity-60"
              >
                {creatingProject ? 'Creating...' : 'Create Project'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Teams Formation Row */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-md border border-[#E5E5E1] bg-white p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-[#242424]">Create or Join a Team</h2>
          <p className="mt-1 text-xs text-[#777777]">
            Every project belongs to a student team. Create a team to generate an invitation
            code, or enter a teammate&apos;s code.
          </p>

          <form onSubmit={handleCreateTeam} className="mt-4 flex gap-2">
            <input
              type="text"
              required
              minLength={2}
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="New team name (e.g., Team Alpha)"
              className="min-w-0 flex-1 rounded-md border border-[#E5E5E1] px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
            />
            <button
              type="submit"
              disabled={creatingTeam}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#526B5B] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#42584A] whitespace-nowrap disabled:opacity-60"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>{creatingTeam ? 'Creating...' : 'Create'}</span>
            </button>
          </form>

          <div className="my-4 h-px bg-[#E5E5E1]" />

          <form onSubmit={handleJoinTeam} className="flex gap-2">
            <input
              type="text"
              required
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="Invitation code (e.g., PH-8F3A19B2)"
              className="min-w-0 flex-1 rounded-md border border-[#E5E5E1] px-3 py-2 text-sm font-mono uppercase focus:border-[#526B5B] focus:outline-none"
            />
            <button
              type="submit"
              disabled={joiningTeam}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E5E1] bg-[#F8F8F6] px-3.5 py-2 text-sm font-medium text-[#242424] hover:bg-[#F1F1EE] whitespace-nowrap disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>{joiningTeam ? 'Joining...' : 'Join Team'}</span>
            </button>
          </form>

          {teams.length > 0 && (
            <>
              <div className="my-4 h-px bg-[#E5E5E1]" />
              <form onSubmit={handleSendInvite} className="space-y-2">
                <p className="text-xs font-medium text-[#242424]">
                  Notify a classmate by institutional email
                </p>
                <div className="flex gap-2">
                  <select
                    value={inviteTeamId}
                    onChange={(e) => setInviteTeamId(e.target.value)}
                    className="w-36 rounded-md border border-[#E5E5E1] bg-white px-2.5 py-2 text-xs focus:border-[#526B5B] focus:outline-none"
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="student@university.edu"
                    className="min-w-0 flex-1 rounded-md border border-[#E5E5E1] px-3 py-2 text-xs focus:border-[#526B5B] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingInvite}
                    className="rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-xs font-medium text-[#242424] hover:bg-[#F8F8F6] whitespace-nowrap"
                  >
                    {sendingInvite ? 'Sending...' : 'Send'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>

        {/* My Teams Roster */}
        <div className="rounded-md border border-[#E5E5E1] bg-white p-6 lg:col-span-7">
          <h2 className="text-base font-semibold text-[#242424]">Your Teams</h2>
          {loading ? (
            <div className="mt-4 space-y-3">
              <div className="h-16 animate-pulse rounded bg-[#F1F1EE]" />
              <div className="h-16 animate-pulse rounded bg-[#F1F1EE]" />
            </div>
          ) : teams.length === 0 ? (
            <p className="mt-4 text-sm text-[#777777]">
              You have not joined any teams yet. Create a team or enter an invitation code on
              the left.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#E5E5E1]">
              {teams.map((team) => (
                <div key={team.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#242424]">{team.name}</p>
                    <button
                      type="button"
                      onClick={() => copyCode(team.invitation_code)}
                      className="inline-flex items-center gap-1.5 rounded border border-[#E5E5E1] bg-[#F8F8F6] px-2.5 py-1 font-mono text-xs text-[#242424] hover:bg-[#F1F1EE]"
                    >
                      <span>{team.invitation_code}</span>
                      {copiedCode === team.invitation_code ? (
                        <Check className="h-3.5 w-3.5 text-[#526B5B]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[#777777]" />
                      )}
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs text-[#777777]">
                    Members:{' '}
                    {(team.members ?? [])
                      .map((m) => `${m.profiles?.full_name ?? 'Member'} (${m.role_in_team})`)
                      .join(', ') || '1 member'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Projects List */}
      <section className="mt-6">
        <h2 className="text-base font-semibold text-[#242424]">Academic Projects</h2>
        {loading ? (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {[1, 2].map((i) => (
              <div key={i} className="h-44 animate-pulse rounded-md border border-[#E5E5E1] bg-white" />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="mt-4 rounded-md border border-[#E5E5E1] bg-white p-8 text-center">
            <p className="text-sm font-medium text-[#242424]">No projects created yet</p>
            <p className="mt-1 text-xs text-[#777777]">
              Once you belong to a team, click &ldquo;New Project&rdquo; above to begin tracking
              tasks and deliverables.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {projects.map((project) => (
              <div
                key={project.id}
                className="flex flex-col justify-between rounded-md border border-[#E5E5E1] bg-white p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs text-[#777777]">
                        {project.category} · {project.team?.name ?? 'Team'}
                      </p>
                      <h3 className="mt-1 truncate text-base font-semibold text-[#242424]">
                        {project.title}
                      </h3>
                    </div>
                    <ProjectStatusText status={project.status} />
                  </div>

                  <p className="mt-2 line-clamp-2 text-sm text-[#777777]">
                    {project.description}
                  </p>

                  <div className="mt-4 space-y-1.5 text-xs text-[#777777]">
                    <p>
                      Guide:{' '}
                      <span className="font-medium text-[#242424]">
                        {project.faculty?.full_name ?? 'Awaiting Admin Assignment'}
                      </span>
                    </p>
                    <p>
                      Team ({project.team_members?.length ?? 0}):{' '}
                      {(project.team_members ?? [])
                        .map((m) => m.profiles?.full_name)
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                    <p className="font-mono tabular-nums">
                      {formatDate(project.start_date)} → {formatDate(project.deadline)}
                    </p>
                  </div>
                </div>

                <div className="mt-5 border-t border-[#E5E5E1] pt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#777777]">
                      Tasks:{' '}
                      <span className="font-mono text-[#242424] tabular-nums">
                        {project.completed_tasks}/{project.total_tasks}
                      </span>
                    </span>
                    <span className="font-mono font-medium text-[#242424] tabular-nums">
                      {project.progress_percentage}%
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#F1F1EE]">
                    <div
                      className="h-full bg-[#526B5B]"
                      style={{ width: `${project.progress_percentage}%` }}
                    />
                  </div>
                  <div className="mt-4 flex justify-end">
                    <Link
                      to={`/projects/${project.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526B5B] hover:underline"
                    >
                      <span>Open Project Workspace</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </DashboardLayout>
  );
}
