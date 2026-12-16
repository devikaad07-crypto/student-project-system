import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getHomePathForRole } from '../components/ProtectedRoute';

const DEPARTMENTS = [
  'Computer Science & Engineering',
  'Information Science & Engineering',
  'Electronics & Communication',
  'Electrical & Electronics',
  'Mechanical Engineering',
  'Civil Engineering',
  'Artificial Intelligence & Data Science',
];

export default function RegisterPage() {
  const { user, loading, isConfigured, signUp } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState<'student' | 'faculty'>('student');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [institutionalId, setInstitutionalId] = useState('');
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [semester, setSemester] = useState('6');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  if (!loading && user) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!institutionalId.trim()) {
      setError(role === 'student' ? 'USN / Student ID is required.' : 'Faculty ID is required.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUp({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        role,
        institutional_id: institutionalId.trim(),
        department,
        semester: role === 'student' ? Number(semester) : null,
      });

      if (result.needsEmailConfirmation) {
        setConfirmationSent(true);
      } else {
        navigate(role === 'faculty' ? '/faculty' : '/student', { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F8F6] px-4 py-10 text-[#242424]">
      <div className="mx-auto max-w-lg">
        <div className="mb-8 flex items-center justify-between">
          <Link to="/" className="font-display text-lg font-bold text-[#242424]">
            ProjectHub
          </Link>
          <Link to="/login" className="text-sm font-medium text-[#526B5B] hover:underline">
            Sign in instead
          </Link>
        </div>

        <div className="rounded-md border border-[#E5E5E1] bg-white p-6 sm:p-8">
          <h1 className="font-display text-xl font-semibold text-[#242424]">
            Create your ProjectHub account
          </h1>
          <p className="mt-1 text-sm text-[#777777]">
            Register as a Student or Faculty Guide. Administrator accounts are provisioned by
            existing university administrators.
          </p>

          {confirmationSent ? (
            <div className="mt-6 rounded-md border border-[#526B5B]/30 bg-[#526B5B]/5 p-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#526B5B]" />
                <div>
                  <h2 className="text-sm font-semibold text-[#242424]">
                    Confirm your email address
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-[#777777]">
                    We sent a verification link to <span className="font-medium">{email}</span>.
                    Verify your email and then sign in to access your dashboard.
                  </p>
                  <Link
                    to="/login"
                    className="mt-4 inline-block rounded-md bg-[#526B5B] px-4 py-2 text-sm font-medium text-white hover:bg-[#42584A]"
                  >
                    Go to Sign In
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {error && (
                <div className="flex items-start gap-2.5 rounded-md border border-[#B42318]/25 bg-[#B42318]/5 p-3 text-sm text-[#B42318]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <span className="block text-sm font-medium text-[#242424]">Account Role</span>
                <div className="mt-1.5 grid grid-cols-2 gap-2 rounded-md border border-[#E5E5E1] bg-[#F8F8F6] p-1">
                  <button
                    type="button"
                    onClick={() => setRole('student')}
                    className={`rounded py-2 text-sm font-medium transition-colors ${
                      role === 'student'
                        ? 'bg-white text-[#242424] border border-[#E5E5E1]'
                        : 'text-[#777777] hover:text-[#242424]'
                    }`}
                  >
                    Student
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('faculty')}
                    className={`rounded py-2 text-sm font-medium transition-colors ${
                      role === 'faculty'
                        ? 'bg-white text-[#242424] border border-[#E5E5E1]'
                        : 'text-[#777777] hover:text-[#242424]'
                    }`}
                  >
                    Faculty Guide
                  </button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-name" className="block text-sm font-medium text-[#242424]">
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ananya Sharma"
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="reg-id" className="block text-sm font-medium text-[#242424]">
                    {role === 'student' ? 'USN / Student ID' : 'Faculty ID'}
                  </label>
                  <input
                    id="reg-id"
                    type="text"
                    required
                    value={institutionalId}
                    onChange={(e) => setInstitutionalId(e.target.value)}
                    placeholder={role === 'student' ? '1MS22CS014' : 'FAC-CS-108'}
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm font-mono focus:border-[#526B5B] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-sm font-medium text-[#242424]">
                  Institutional Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ananya@university.edu"
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                />
              </div>

              <div className={`grid gap-4 ${role === 'student' ? 'sm:grid-cols-2' : ''}`}>
                <div>
                  <label htmlFor="reg-dept" className="block text-sm font-medium text-[#242424]">
                    Department
                  </label>
                  <select
                    id="reg-dept"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                {role === 'student' && (
                  <div>
                    <label
                      htmlFor="reg-semester"
                      className="block text-sm font-medium text-[#242424]"
                    >
                      Semester
                    </label>
                    <select
                      id="reg-semester"
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                      className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm tabular-nums focus:border-[#526B5B] focus:outline-none"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                        <option key={sem} value={sem}>
                          Semester {sem}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-sm font-medium text-[#242424]"
                  >
                    Password
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm"
                    className="block text-sm font-medium text-[#242424]"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirm"
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !isConfigured}
                className="w-full rounded-md bg-[#526B5B] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#42584A] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Creating account...' : 'Create Account'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
