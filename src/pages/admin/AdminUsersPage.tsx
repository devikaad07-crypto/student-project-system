import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Plus, Search } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiRequest } from '../../services/api';
import type { Profile, UserRole } from '../../types';
import { formatDate } from '../../utils/format';
import { ConfirmDialog } from '../../components/ConfirmDialog';

const DEPARTMENTS = [
  'Computer Science & Engineering',
  'Information Science & Engineering',
  'Electronics & Communication',
  'Electrical & Electronics',
  'Mechanical Engineering',
  'Civil Engineering',
  'Artificial Intelligence & Data Science',
];

export default function AdminUsersPage({ mode }: { mode: 'student' | 'faculty' }) {
  const [users, setUsers] = useState<Profile[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 15;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create Account Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>(mode);
  const [institutionalId, setInstitutionalId] = useState('');
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [semester, setSemester] = useState('6');
  const [creating, setCreating] = useState(false);

  // Toggle status confirm
  const [targetUser, setTargetUser] = useState<Profile | null>(null);
  const [toggling, setToggling] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const endpoint = mode === 'student' ? '/api/admin/students' : '/api/admin/faculty';
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      const res = await apiRequest<{
        students?: Profile[];
        faculty?: Profile[];
        pagination: { total: number };
      }>(`${endpoint}?${params.toString()}`);

      setUsers(mode === 'student' ? res.students ?? [] : res.faculty ?? []);
      setTotal(res.pagination.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load user records');
    } finally {
      setLoading(false);
    }
  }, [mode, page, search]);

  useEffect(() => {
    setPage(1);
    setNewRole(mode);
  }, [mode]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          role: newRole,
          institutional_id: institutionalId.trim(),
          department,
          semester: newRole === 'student' ? Number(semester) : null,
        }),
      });
      setCreateOpen(false);
      setFullName('');
      setEmail('');
      setPassword('');
      setInstitutionalId('');
      setNotice(`Created ${newRole} account successfully.`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create account');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!targetUser) return;
    setToggling(true);
    setError(null);
    try {
      await apiRequest(`/api/admin/users/${targetUser.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: !targetUser.is_active }),
      });
      setNotice(
        `${targetUser.full_name} has been ${targetUser.is_active ? 'deactivated' : 'activated'}.`
      );
      setTargetUser(null);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update account status');
    } finally {
      setToggling(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <DashboardLayout
      title={mode === 'student' ? 'Student Management' : 'Faculty Management'}
      subtitle={
        mode === 'student'
          ? 'Search student cohorts, provision accounts, or manage active access.'
          : 'Manage faculty guide accounts, departments, and account status.'
      }
      actions={
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#526B5B] px-4 py-2 text-sm font-medium text-white hover:bg-[#42584A] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Provision Account</span>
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
            placeholder={`Search ${mode}s by name, email, ID, or department...`}
            className="w-full rounded-md border border-[#E5E5E1] bg-white py-2 pl-9 pr-3 text-sm focus:border-[#526B5B] focus:outline-none"
          />
        </div>
        <span className="font-mono text-xs text-[#777777] tabular-nums">
          Total: {total}
        </span>
      </div>

      <div className="rounded-md border border-[#E5E5E1] bg-white">
        {loading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-11 animate-pulse rounded bg-[#F1F1EE]" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#777777]">
            No {mode} accounts match your search.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E5E1] bg-[#F8F8F6] text-xs font-medium text-[#777777]">
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">{mode === 'student' ? 'USN' : 'Faculty ID'}</th>
                  <th className="px-5 py-3">Department</th>
                  {mode === 'student' && <th className="px-5 py-3">Semester</th>}
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Joined</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E1]">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F8F8F6]">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[#242424]">{u.full_name}</p>
                      <p className="text-xs text-[#777777]">{u.email}</p>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#242424]">
                      {u.institutional_id}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#777777]">{u.department}</td>
                    {mode === 'student' && (
                      <td className="px-5 py-3.5 font-mono text-xs text-[#777777] tabular-nums">
                        {u.semester ?? '—'}
                      </td>
                    )}
                    <td className="px-5 py-3.5 text-xs font-medium">
                      <span className={u.is_active ? 'text-[#526B5B]' : 'text-[#B42318]'}>
                        {u.is_active ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#777777] tabular-nums">
                      {formatDate(u.created_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setTargetUser(u)}
                        className="rounded border border-[#E5E5E1] bg-white px-3 py-1 text-xs font-medium text-[#242424] hover:bg-[#F8F8F6]"
                      >
                        {u.is_active ? 'Deactivate' : 'Activate'}
                      </button>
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

      {/* Provision Account Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-md border border-[#E5E5E1] bg-white p-6">
            <h3 className="text-base font-semibold text-[#242424]">
              Provision Institutional Account
            </h3>
            <p className="mt-1 text-xs text-[#777777]">
              Administrators may securely provision Student, Faculty, or Administrator accounts.
            </p>
            <form onSubmit={handleCreateUser} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-[#242424]">Role</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                  >
                    <option value="student">Student</option>
                    <option value="faculty">Faculty Guide</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#242424]">
                    Institutional ID
                  </label>
                  <input
                    type="text"
                    required
                    value={institutionalId}
                    onChange={(e) => setInstitutionalId(e.target.value)}
                    placeholder="ID-2026-01"
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm font-mono focus:border-[#526B5B] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-[#242424]">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#242424]">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-[#242424]">Department</label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                {newRole === 'student' && (
                  <div>
                    <label className="block text-sm font-medium text-[#242424]">Semester</label>
                    <select
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                      className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                        <option key={s} value={s}>
                          Semester {s}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#242424]">
                  Temporary Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-md border border-[#E5E5E1] px-4 py-2 text-sm font-medium text-[#242424] hover:bg-[#F8F8F6]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-md bg-[#526B5B] px-4 py-2 text-sm font-medium text-white hover:bg-[#42584A] disabled:opacity-60"
                >
                  {creating ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(targetUser)}
        title={targetUser?.is_active ? 'Deactivate Account' : 'Activate Account'}
        message={
          targetUser?.is_active
            ? `Deactivating ${targetUser.full_name} will prevent them from signing in until reactivated.`
            : `Restore ProjectHub access for ${targetUser?.full_name ?? ''}?`
        }
        confirmLabel={targetUser?.is_active ? 'Deactivate' : 'Activate'}
        destructive={Boolean(targetUser?.is_active)}
        loading={toggling}
        onConfirm={handleToggleStatus}
        onCancel={() => setTargetUser(null)}
      />
    </DashboardLayout>
  );
}
