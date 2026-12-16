import { Link, Navigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getHomePathForRole } from '../components/ProtectedRoute';

export default function LandingPage() {
  const { user, loading } = useAuth();

  if (!loading && user) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  return (
    <div className="min-h-screen bg-[#F8F8F6] text-[#242424]">
      {/* 3-Zone Top Bar */}
      <header className="border-b border-[#E5E5E1] bg-[#F8F8F6]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-[#242424] whitespace-nowrap shrink-0"
          >
            ProjectHub
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#777777]">
            <a
              href="#features"
              className="transition-colors hover:text-[#242424] whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#workflow"
              className="transition-colors hover:text-[#242424] whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#roles"
              className="transition-colors hover:text-[#242424] whitespace-nowrap shrink-0"
            >
              Academic Roles
            </a>
            <Link
              to="/login"
              className="transition-colors hover:text-[#242424] whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/register"
              className="rounded-md bg-[#526B5B] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#42584A] whitespace-nowrap shrink-0"
            >
              Create Account
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Compact Hero */}
        <section className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6">
              <p className="text-xs font-medium text-[#526B5B]">
                University Capstone & Academic Project Governance
              </p>
              <h1
                className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#242424] sm:text-4xl lg:text-[42px] lg:leading-[1.15]"
                style={{ textWrap: 'balance' }}
              >
                Structured project tracking for student teams and faculty guides.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#777777]">
                ProjectHub brings student teams, Kanban task tracking, deliverable repositories,
                and faculty evaluation into one quiet, verifiable academic workspace.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-md bg-[#526B5B] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#42584A] whitespace-nowrap"
                >
                  <span>Register Account</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/login"
                  className="rounded-md border border-[#E5E5E1] bg-white px-5 py-2.5 text-sm font-medium text-[#242424] transition-colors hover:bg-[#F1F1EE] whitespace-nowrap"
                >
                  Sign In to Workspace
                </Link>
              </div>
            </div>

            {/* Domain-grounded structural overview card */}
            <div className="lg:col-span-6">
              <div className="rounded-md border border-[#E5E5E1] bg-white p-6">
                <div className="flex items-center justify-between border-b border-[#E5E5E1] pb-3">
                  <span className="text-sm font-semibold text-[#242424]">
                    Semester Project Lifecycle
                  </span>
                  <span className="font-mono text-xs text-[#777777]">CS-402 · Final Term</span>
                </div>

                <div className="mt-4 space-y-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#242424] font-medium">
                      01. Team Formation & Invitation Code
                    </span>
                    <span className="font-mono text-xs text-[#526B5B]">Verified</span>
                  </div>
                  <div className="h-px bg-[#E5E5E1]" />

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#242424] font-medium">
                      02. Kanban Tasks & Automatic Progress
                    </span>
                    <span className="font-mono text-xs text-[#242424] tabular-nums">
                      Completed / Total
                    </span>
                  </div>
                  <div className="h-px bg-[#E5E5E1]" />

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#242424] font-medium">
                      03. Private Storage for Reports & Slides
                    </span>
                    <span className="font-mono text-xs text-[#777777]">PDF · DOCX · PPTX</span>
                  </div>
                  <div className="h-px bg-[#E5E5E1]" />

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#242424] font-medium">
                      04. Faculty Feedback & Formal Approval
                    </span>
                    <span className="font-mono text-xs text-[#526B5B]">Signed Audit</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities */}
        <section id="features" className="border-t border-[#E5E5E1] bg-white py-16">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-[#242424]">
                Built for academic accountability
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#777777]">
                Every metric on ProjectHub is derived directly from recorded tasks, uploaded
                deliverables, and faculty review actions.
              </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-md border border-[#E5E5E1] bg-[#F8F8F6] p-5">
                <p className="font-mono text-xs text-[#526B5B]">01</p>
                <h3 className="mt-2 text-base font-semibold text-[#242424]">
                  Team Invitation Codes
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#777777]">
                  Students form teams and generate unique codes so classmates join the exact
                  project roster securely.
                </p>
              </div>

              <div className="rounded-md border border-[#E5E5E1] bg-[#F8F8F6] p-5">
                <p className="font-mono text-xs text-[#526B5B]">02</p>
                <h3 className="mt-2 text-base font-semibold text-[#242424]">
                  Calculated Progress
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#777777]">
                  Completion percentages update automatically from Kanban task states without
                  manual self-reporting.
                </p>
              </div>

              <div className="rounded-md border border-[#E5E5E1] bg-[#F8F8F6] p-5">
                <p className="font-mono text-xs text-[#526B5B]">03</p>
                <h3 className="mt-2 text-base font-semibold text-[#242424]">
                  Scoped Document Vault
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#777777]">
                  Reports, presentations, and diagrams live in private storage restricted to the
                  team and assigned guide.
                </p>
              </div>

              <div className="rounded-md border border-[#E5E5E1] bg-[#F8F8F6] p-5">
                <p className="font-mono text-xs text-[#526B5B]">04</p>
                <h3 className="mt-2 text-base font-semibold text-[#242424]">
                  Faculty Review Trail
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#777777]">
                  Assigned faculty review deliverables, record timestamped feedback, and approve
                  or request revisions.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="workflow" className="border-t border-[#E5E5E1] bg-[#F8F8F6] py-16">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#242424]">
              How ProjectHub works
            </h2>
            <div className="mt-8 grid gap-8 md:grid-cols-3">
              <div>
                <p className="font-mono text-xs font-medium text-[#526B5B]">Step 1</p>
                <h3 className="mt-2 text-base font-semibold text-[#242424]">
                  Register & Form Your Team
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#777777]">
                  Students register with their USN and department, create a project team, and
                  share the invitation code with teammates.
                </p>
              </div>
              <div>
                <p className="font-mono text-xs font-medium text-[#526B5B]">Step 2</p>
                <h3 className="mt-2 text-base font-semibold text-[#242424]">
                  Manage Tasks & Upload Reports
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#777777]">
                  Create a project proposal, assign tasks across the Kanban board, and upload
                  milestone PDFs, slides, and documentation.
                </p>
              </div>
              <div>
                <p className="font-mono text-xs font-medium text-[#526B5B]">Step 3</p>
                <h3 className="mt-2 text-base font-semibold text-[#242424]">
                  Receive Guide Feedback & Approval
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#777777]">
                  Administrators assign faculty guides, who monitor completion progress, review
                  uploads, and issue formal approvals.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Role Separation */}
        <section id="roles" className="border-t border-[#E5E5E1] bg-white py-16">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#242424]">
              Dedicated portals for every academic role
            </h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              <div className="rounded-md border border-[#E5E5E1] p-6">
                <h3 className="text-base font-semibold text-[#242424]">Students</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#777777]">
                  Create or join teams, coordinate Kanban tasks, upload deliverables, track
                  deadlines, and respond to guide reviews.
                </p>
              </div>
              <div className="rounded-md border border-[#E5E5E1] p-6">
                <h3 className="text-base font-semibold text-[#242424]">Faculty Guides</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#777777]">
                  Access exclusively assigned projects, inspect team progress and files, post
                  feedback, and approve submissions.
                </p>
              </div>
              <div className="rounded-md border border-[#E5E5E1] p-6">
                <h3 className="text-base font-semibold text-[#242424]">Administrators</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#777777]">
                  Oversee all department projects, manage student and faculty accounts, and
                  assign guides to student teams.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E5E5E1] bg-[#F8F8F6] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 text-xs text-[#777777] sm:flex-row sm:items-center">
          <p>ProjectHub · Academic Project Management System</p>
          <div className="flex items-center gap-6">
            <Link to="/login" className="hover:text-[#242424]">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-[#242424]">
              Create Account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
