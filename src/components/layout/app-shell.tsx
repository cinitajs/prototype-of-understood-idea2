"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertCircle,
  BarChart3,
  Bell,
  BookOpen,
  CheckCheck,
  Database,
  FileSpreadsheet,
  HelpCircle,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  Sparkles,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { BrandMark } from "@/components/layout/brand-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { cn, formatDateTime } from "@/lib/utils";
import type { NotificationItem, Profile } from "@/types/domain";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STUDENT_NAV: NavItem[] = [
  { label: "Dashboard", href: "/student/dashboard", icon: LayoutDashboard },
  { label: "My Classes & Lessons", href: "/student/classes", icon: BookOpen },
  { label: "I Don't Understand", href: "/student/difficulties", icon: HelpCircle },
  { label: "Explain to a Friend", href: "/student/explain", icon: Sparkles },
  { label: "Let's Collaborate", href: "/student/collaborate", icon: MessageSquare },
  { label: "My Learning Voice", href: "/student/voice", icon: Mic },
];

const TEACHER_NAV: NavItem[] = [
  { label: "Dashboard", href: "/teacher/dashboard", icon: LayoutDashboard },
  { label: "Classes & Lessons", href: "/teacher/classes", icon: BookOpen },
  { label: "Understand Your Students", href: "/teacher/students", icon: Users },
  { label: "Review Your Teaching", href: "/teacher/teaching", icon: BarChart3 },
  { label: "Alternative Explanations", href: "/teacher/alternatives", icon: Lightbulb },
  { label: "Peer Explanations", href: "/teacher/explanations", icon: UserCheck },
  { label: "Class Discussions", href: "/teacher/discussions", icon: MessageSquare },
  { label: "Class Reports", href: "/teacher/reports", icon: FileSpreadsheet },
];

export function AppShell({
  profile,
  backendMode,
  children,
}: {
  profile: Profile;
  backendMode: "supabase" | "local_sqlite";
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [fullName, setFullName] = useState(profile.full_name);
  const [studentIdInput, setStudentIdInput] = useState(
    profile.student_identifier ?? ""
  );
  const [subjectInput, setSubjectInput] = useState(profile.subject ?? "");
  const [savingProfile, setSavingProfile] = useState(false);

  const navItems = profile.role === "teacher" ? TEACHER_NAV : STUDENT_NAV;

  useEffect(() => {
    fetch("/api/notifications")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.notifications) setNotifications(data.notifications);
      })
      .catch(() => {});
  }, [pathname]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    toast.success("Signed out successfully.");
    router.push("/login");
    router.refresh();
  }

  async function markAllRead() {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    if (res.ok) {
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    }
  }

  async function markOneRead(n: NotificationItem) {
    if (!n.is_read) {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: n.id }),
      });
      setNotifications((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, is_read: true } : item))
      );
    }
    setNotificationsOpen(false);
    if (n.link) {
      router.push(n.link);
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          student_identifier: profile.role === "student" ? studentIdInput : null,
          subject: profile.role === "teacher" ? subjectInput : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update profile.");
      toast.success("Profile updated.");
      setProfileOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-e border-[#E2E8F0] bg-white">
        <div className="h-16 flex items-center px-5 border-b border-[#E2E8F0]">
          <BrandMark
            href={profile.role === "teacher" ? "/teacher/dashboard" : "/student/dashboard"}
          />
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <div className="px-3 pb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              {profile.role === "teacher" ? "Teacher Workspace" : "Student Workspace"}
            </span>
          </div>
          {navItems.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/student/dashboard" &&
                item.href !== "/teacher/dashboard" &&
                pathname.startsWith(item.href));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-120",
                  active
                    ? "bg-[#E3DFFF] text-[#1F00A4] font-semibold"
                    : "text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active ? "text-[#4338CA]" : "text-[#64748B]"
                  )}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E2E8F0] space-y-3">
          {profile.is_demo && (
            <div className="rounded-lg bg-[#FEF3C7] border border-[#FDE68A] px-3 py-2 text-xs text-[#78350F] flex items-center gap-2">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>Demo account (isolated data)</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="flex items-center gap-2.5 min-w-0 text-start hover:bg-[#F1F5F9] p-1.5 rounded-lg flex-1 cursor-pointer"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#4338CA] text-xs font-bold text-white">
                {profile.full_name.slice(0, 2).toUpperCase()}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[#0F172A] truncate">
                  {profile.full_name}
                </span>
                <span className="block text-xs text-[#64748B] capitalize">
                  {profile.role}
                </span>
              </span>
            </button>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4 text-[#64748B]" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white h-full flex flex-col border-e border-[#E2E8F0]">
            <div className="h-16 flex items-center justify-between px-4 border-b border-[#E2E8F0]">
              <BrandMark />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {navItems.map((item) => {
                const active =
                  pathname === item.href ||
                  (item.href !== "/student/dashboard" &&
                    item.href !== "/teacher/dashboard" &&
                    pathname.startsWith(item.href));
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium",
                      active
                        ? "bg-[#E3DFFF] text-[#1F00A4] font-semibold"
                        : "text-[#475569] hover:bg-[#F1F5F9]"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#E2E8F0] flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setProfileOpen(true);
                }}
                className="text-sm font-semibold text-[#0F172A] truncate"
              >
                {profile.full_name}
              </button>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                Sign out
              </Button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col lg:ps-64 min-w-0">
        <header className="no-print sticky top-0 z-30 h-16 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="hidden sm:flex items-center gap-2">
              <Badge variant={profile.role === "teacher" ? "default" : "teal"}>
                {profile.role === "teacher" ? "Teacher Portal" : "Student Portal"}
              </Badge>
              {backendMode === "local_sqlite" && (
                <Badge
                  variant="neutral"
                  title="Supabase env vars are not set. Running on persistent local SQLite storage (.data/understood.db)."
                >
                  <Database className="h-3 w-3" />
                  <span>Local Persistent Mode (Supabase unconfigured)</span>
                </Badge>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 relative">
            <Button
              variant="outline"
              size="sm"
              className="relative"
              onClick={() => setNotificationsOpen((v) => !v)}
              aria-label="Open notifications"
            >
              <Bell className="h-4 w-4" />
              <span className="hidden sm:inline">Notifications</span>
              {unreadCount > 0 && (
                <span className="ms-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#4338CA] px-1.5 text-[11px] font-bold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </Button>

            {notificationsOpen && (
              <div className="absolute end-0 top-12 w-80 sm:w-96 rounded-xl border border-[#E2E8F0] bg-white shadow-xl z-50 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
                  <span className="font-display text-sm font-semibold">
                    Notifications
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#4338CA] hover:underline cursor-pointer"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-[#E2E8F0]">
                  {notifications.length === 0 ? (
                    <p className="p-6 text-center text-sm text-[#64748B]">
                      No notifications yet.
                    </p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => markOneRead(n)}
                        className={cn(
                          "w-full text-start px-4 py-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer",
                          !n.is_read && "bg-[#F5F3FF]"
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-semibold text-[#0F172A]">
                            {n.title}
                          </span>
                          {!n.is_read && (
                            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#4338CA]" />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-[#475569] leading-relaxed">
                          {n.message}
                        </p>
                        <p className="mt-1 text-[11px] text-[#64748B]">
                          {formatDateTime(n.created_at)}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Edit Profile Modal */}
      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Your profile</DialogTitle>
            <DialogDescription>
              Update your display details. Account role ({profile.role}) is locked by
              server policy.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="profile-name">Full name</Label>
              <Input
                id="profile-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input value={profile.email} disabled />
            </div>
            {profile.role === "student" ? (
              <div className="space-y-1.5">
                <Label htmlFor="profile-sid">Student identifier (optional)</Label>
                <Input
                  id="profile-sid"
                  value={studentIdInput}
                  onChange={(e) => setStudentIdInput(e.target.value)}
                  placeholder="e.g. STD-704"
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="profile-subject">Subject (optional)</Label>
                <Input
                  id="profile-subject"
                  value={subjectInput}
                  onChange={(e) => setSubjectInput(e.target.value)}
                  placeholder="e.g. English Language"
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setProfileOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? "Saving changes..." : "Save profile"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
