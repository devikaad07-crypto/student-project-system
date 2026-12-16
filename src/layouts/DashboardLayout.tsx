import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  FileText,
  Bell,
  User,
  Users,
  GraduationCap,
  ShieldCheck,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: number;
}

export function DashboardLayout({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { user, unreadCount, signOut } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const studentLinks: NavItem[] = [
    { to: '/student', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/student/projects', label: 'My Projects', icon: FolderKanban },
    { to: '/student/tasks', label: 'My Tasks', icon: CheckSquare },
    { to: '/student/documents', label: 'Documents', icon: FileText },
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { to: '/profile', label: 'Profile', icon: User },
  ];

  const facultyLinks: NavItem[] = [
    { to: '/faculty', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/faculty/projects', label: 'Assigned Projects', icon: FolderKanban },
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { to: '/profile', label: 'Profile', icon: User },
  ];

  const adminLinks: NavItem[] = [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard },
    { to: '/admin/students', label: 'Students', icon: Users },
    { to: '/admin/faculty', label: 'Faculty', icon: GraduationCap },
    { to: '/admin/projects', label: 'Projects & Guides', icon: ShieldCheck },
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { to: '/profile', label: 'Profile', icon: User },
  ];

  const navLinks =
    user.role === 'admin'
      ? adminLinks
      : user.role === 'faculty'
        ? facultyLinks
        : studentLinks;

  const roleLabel =
    user.role === 'admin'
      ? 'Administrator'
      : user.role === 'faculty'
        ? 'Faculty Guide'
        : 'Student';

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#F1F1EE] px-4 py-5">
      <div>
        <div className="flex items-center justify-between px-2 pb-6">
          <NavLink
            to={user.role === 'admin' ? '/admin' : user.role === 'faculty' ? '/faculty' : '/student'}
            className="font-display text-lg font-bold tracking-tight text-[#242424] whitespace-nowrap"
          >
            ProjectHub
          </NavLink>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded p-1 text-[#777777] hover:text-[#242424] lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1" aria-label="Primary navigation">
          {navLinks.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/student' || item.to === '/faculty' || item.to === '/admin'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-white text-[#242424] border border-[#E5E5E1]'
                      : 'text-[#777777] hover:bg-white/60 hover:text-[#242424] border border-transparent'
                  }`
                }
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="font-mono text-xs font-medium text-[#526B5B] tabular-nums">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#E5E5E1] pt-4">
        <div className="px-2 pb-3">
          <p className="truncate text-sm font-medium text-[#242424]">{user.full_name}</p>
          <p className="mt-0.5 truncate text-xs text-[#777777]">
            {roleLabel} · {user.institutional_id}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-[#777777] transition-colors hover:bg-white hover:text-[#242424] whitespace-nowrap"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F8F6] text-[#242424]">
      {/* Desktop Fixed Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-[#E5E5E1] lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/25"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 border-r border-[#E5E5E1] bg-[#F1F1EE]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 border-b border-[#E5E5E1] bg-[#F8F8F6]/95 backdrop-blur-xs">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-md border border-[#E5E5E1] bg-white p-2 text-[#242424] lg:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-semibold text-[#242424]">{title}</h1>
                {subtitle && (
                  <p className="truncate text-xs text-[#777777]">{subtitle}</p>
                )}
              </div>
            </div>

            {actions && <div className="flex shrink-0 items-center gap-3">{actions}</div>}
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
