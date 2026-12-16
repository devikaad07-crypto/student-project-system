import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getHomePathForRole } from '../components/ProtectedRoute';

export default function LoginPage() {
  const { user, loading, isConfigured, signIn, requestPasswordReset } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  if (!loading && user) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const profile = await signIn(email, password);
      navigate(getHomePathForRole(profile.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!email.trim()) {
      setError('Enter your registered email address to receive a reset link.');
      return;
    }

    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setInfoMessage('Password reset instructions have been sent to your email.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send password reset email');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F8F6] px-4 py-12 text-[#242424]">
      <div className="mx-auto max-w-md">
        <div className="mb-8 flex items-center justify-between">
          <Link to="/" className="font-display text-lg font-bold text-[#242424]">
            ProjectHub
          </Link>
          <Link to="/register" className="text-sm font-medium text-[#526B5B] hover:underline">
            Create account
          </Link>
        </div>

        {!isConfigured && (
          <div className="mb-6 rounded-md border border-[#D8D2C5] bg-[#F1F1EE] p-4 text-xs leading-relaxed text-[#242424]">
            <p className="font-semibold">Supabase Configuration Required</p>
            <p className="mt-1 text-[#777777]">
              Add <span className="font-mono">VITE_SUPABASE_URL</span> and{' '}
              <span className="font-mono">VITE_SUPABASE_ANON_KEY</span> to your environment and
              execute the SQL migrations in <span className="font-mono">supabase/migrations/</span>{' '}
              to enable authentication.
            </p>
          </div>
        )}

        <div className="rounded-md border border-[#E5E5E1] bg-white p-6 sm:p-8">
          <h1 className="font-display text-xl font-semibold text-[#242424]">
            {forgotMode ? 'Reset your password' : 'Sign in to ProjectHub'}
          </h1>
          <p className="mt-1 text-sm text-[#777777]">
            {forgotMode
              ? 'We will send a password recovery link to your institutional email.'
              : 'Access your student, faculty, or administrator workspace.'}
          </p>

          {error && (
            <div className="mt-4 flex items-start gap-2.5 rounded-md border border-[#B42318]/25 bg-[#B42318]/5 p-3 text-sm text-[#B42318]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {infoMessage && (
            <div className="mt-4 flex items-start gap-2.5 rounded-md border border-[#526B5B]/30 bg-[#526B5B]/5 p-3 text-sm text-[#526B5B]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{infoMessage}</span>
            </div>
          )}

          <form
            onSubmit={forgotMode ? handleForgotPassword : handleLogin}
            className="mt-6 space-y-4"
          >
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-[#242424]">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@university.edu"
                className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm text-[#242424] placeholder:text-[#777777]/60 focus:border-[#526B5B] focus:outline-none"
              />
            </div>

            {!forgotMode && (
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-medium text-[#242424]"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(true);
                      setError(null);
                      setInfoMessage(null);
                    }}
                    className="text-xs font-medium text-[#526B5B] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm text-[#242424] placeholder:text-[#777777]/60 focus:border-[#526B5B] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !isConfigured}
              className="w-full rounded-md bg-[#526B5B] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#42584A] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? 'Please wait...'
                : forgotMode
                  ? 'Send Reset Link'
                  : 'Sign In'}
            </button>
          </form>

          {forgotMode && (
            <button
              type="button"
              onClick={() => {
                setForgotMode(false);
                setError(null);
                setInfoMessage(null);
              }}
              className="mt-4 text-xs font-medium text-[#777777] hover:text-[#242424]"
            >
              Back to sign in
            </button>
          )}

          <div className="mt-6 border-t border-[#E5E5E1] pt-4 text-center text-sm text-[#777777]">
            New to ProjectHub?{' '}
            <Link to="/register" className="font-medium text-[#526B5B] hover:underline">
              Register as Student or Faculty
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
