import { useState, type FormEvent } from 'react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const DEPARTMENTS = [
  'Computer Science & Engineering',
  'Information Science & Engineering',
  'Electronics & Communication',
  'Electrical & Electronics',
  'Mechanical Engineering',
  'Civil Engineering',
  'Artificial Intelligence & Data Science',
];

export default function ProfilePage() {
  const { user, refreshProfile, updatePassword } = useAuth();

  const [fullName, setFullName] = useState(user?.full_name ?? '');
  const [institutionalId, setInstitutionalId] = useState(user?.institutional_id ?? '');
  const [department, setDepartment] = useState(user?.department ?? DEPARTMENTS[0]);
  const [semester, setSemester] = useState(String(user?.semester ?? 1));
  const [savingProfile, setSavingProfile] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!user) return null;

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/auth/me', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: fullName.trim(),
          institutional_id: institutionalId.trim(),
          department,
          ...(user.role === 'student' ? { semester: Number(semester) } : {}),
        }),
      });
      await refreshProfile();
      setNotice('Profile details updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      await updatePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setNotice('Password updated successfully via Supabase Auth.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update password');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <DashboardLayout
      title="Profile & Account Settings"
      subtitle="Manage your institutional details and security credentials."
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

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-md border border-[#E5E5E1] bg-white p-6 lg:col-span-7">
          <h2 className="border-b border-[#E5E5E1] pb-3 text-base font-semibold text-[#242424]">
            Institutional Profile
          </h2>

          <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-[#242424]">Email</label>
                <input
                  type="email"
                  disabled
                  value={user.email}
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-[#F8F8F6] px-3 py-2 text-sm text-[#777777]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#242424]">Assigned Role</label>
                <input
                  type="text"
                  disabled
                  value={
                    user.role === 'admin'
                      ? 'Administrator'
                      : user.role === 'faculty'
                        ? 'Faculty Guide'
                        : 'Student'
                  }
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-[#F8F8F6] px-3 py-2 text-sm text-[#777777]"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-[#242424]">Full Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#242424]">
                  {user.role === 'student' ? 'USN / Student ID' : 'Institutional ID'}
                </label>
                <input
                  type="text"
                  required
                  value={institutionalId}
                  onChange={(e) => setInstitutionalId(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm font-mono focus:border-[#526B5B] focus:outline-none"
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
                  {!DEPARTMENTS.includes(department) && (
                    <option value={department}>{department}</option>
                  )}
                </select>
              </div>
              {user.role === 'student' && (
                <div>
                  <label className="block text-sm font-medium text-[#242424]">Semester</label>
                  <select
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm"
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

            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-md bg-[#526B5B] px-4 py-2 text-sm font-medium text-white hover:bg-[#42584A] disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </section>

        <section className="rounded-md border border-[#E5E5E1] bg-white p-6 lg:col-span-5">
          <h2 className="border-b border-[#E5E5E1] pb-3 text-base font-semibold text-[#242424]">
            Change Password
          </h2>
          <p className="mt-2 text-xs text-[#777777]">
            Update your authentication password securely through Supabase Auth.
          </p>

          <form onSubmit={handlePasswordChange} className="mt-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#242424]">New Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#242424]">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="rounded-md border border-[#E5E5E1] bg-[#F8F8F6] px-4 py-2 text-sm font-medium text-[#242424] hover:bg-[#F1F1EE] disabled:opacity-60"
            >
              {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </section>
      </div>
    </DashboardLayout>
  );
}
