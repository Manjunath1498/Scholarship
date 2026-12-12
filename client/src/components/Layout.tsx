import React, { useEffect, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  ClipboardCheck,
  Download,
  FileText,
  GraduationCap,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  UserCircle,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiFetch } from '../api/client';
import { NotificationItem } from '../types';

export type NavTab =
  | 'overview'
  | 'scholarships'
  | 'applications'
  | 'profile'
  | 'review_queue'
  | 'admin_programs'
  | 'admin_disbursements'
  | 'admin_audit'
  | 'downloads';

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  children: React.ReactNode;
}

export function Layout({ activeTab, onSelectTab, children }: LayoutProps) {
  const { user, unreadNotifications, logout, refreshUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  async function loadNotifications() {
    try {
      const data = await apiFetch<{ notifications: NotificationItem[] }>('/auth/notifications');
      setNotifications(data.notifications);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    if (notifOpen) loadNotifications();
  }, [notifOpen]);

  async function markAllRead() {
    await apiFetch('/auth/notifications/read', { method: 'POST', body: JSON.stringify({}) });
    await loadNotifications();
    await refreshUser();
  }

  const navItems: { id: NavTab; label: string; icon: React.ReactNode; roles: string[] }[] = [
    { id: 'overview',            label: 'Dashboard',            icon: <LayoutDashboard className="w-4 h-4" />, roles: ['student', 'admin'] },
    { id: 'scholarships',        label: 'Scholarships',         icon: <BookOpen className="w-4 h-4" />,        roles: ['student', 'reviewer', 'admin'] },
    { id: 'applications',        label: 'My Applications',      icon: <FileText className="w-4 h-4" />,        roles: ['student'] },
    { id: 'review_queue',        label: 'Review Queue',         icon: <ClipboardCheck className="w-4 h-4" />, roles: ['reviewer', 'admin'] },
    { id: 'admin_programs',      label: 'Manage Programs',      icon: <Award className="w-4 h-4" />,           roles: ['admin'] },
    { id: 'admin_disbursements', label: 'Disbursements',        icon: <IndianRupee className="w-4 h-4" />,     roles: ['admin'] },
    { id: 'admin_audit',         label: 'Audit Trail',          icon: <ShieldCheck className="w-4 h-4" />,     roles: ['admin'] },
    { id: 'downloads',           label: 'Downloads',            icon: <Download className="w-4 h-4" />,        roles: ['student', 'reviewer', 'admin'] },
    { id: 'profile',             label: 'Profile & Eligibility', icon: <UserCircle className="w-4 h-4" />,    roles: ['student', 'reviewer', 'admin'] },
  ];

  const visibleNav = navItems.filter((item) => user && item.roles.includes(user.role));

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      {/* ── Mobile backdrop ───────────────────────────────────────────────── */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* ── Sidebar ───────────────────────────────────────────────────────── */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-64
          bg-slate-900 dark:bg-slate-950 dark:border-r dark:border-slate-800
          text-slate-100 flex flex-col transition-transform duration-200
          lg:static lg:translate-x-0
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        {/* Logo */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center font-bold shadow-sm">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <div className="font-semibold text-sm tracking-tight text-white">ScholarFlow</div>
              <div className="text-[11px] text-slate-400">Scholarship Portal</div>
            </div>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {visibleNav.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => { onSelectTab(item.id); setMobileOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* User + sign-out */}
        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-full bg-slate-700 flex items-center justify-center text-xs font-bold text-amber-400">
              {user?.full_name?.split(' ').map((n) => n[0]).slice(0, 2).join('')}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-medium text-white truncate">{user?.full_name}</div>
              <div className="text-xs text-slate-400 capitalize">{user?.role}</div>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* ── Main content area ─────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Top header */}
        <header className="no-print h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-base font-semibold text-slate-900 dark:text-white">
                {visibleNav.find((n) => n.id === activeTab)?.label || 'ScholarFlow'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
                University Financial Aid &amp; Scholarship Management System
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* ── Dark mode toggle ──────────────────────────────────────── */}
            <button
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? (
                <Sun className="w-5 h-5 text-amber-400" />
              ) : (
                <Moon className="w-5 h-5" />
              )}
            </button>

            {/* ── Notifications ────────────────────────────────────────── */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadNotifications > 0 && (
                  <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadNotifications}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  {/* backdrop to close panel on click outside */}
                  <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">Notifications</span>
                      <button
                        onClick={markAllRead}
                        className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 font-medium"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                          No notifications yet.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            className={`p-3.5 text-xs ${
                              n.is_read
                                ? 'bg-white dark:bg-slate-900'
                                : 'bg-amber-50/50 dark:bg-amber-900/10'
                            }`}
                          >
                            <div className="font-semibold text-slate-900 dark:text-white">{n.title}</div>
                            <div className="text-slate-600 dark:text-slate-400 mt-0.5">{n.message}</div>
                            <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                              {new Date(n.created_at).toLocaleString()}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
