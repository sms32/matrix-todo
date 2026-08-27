"use client";

import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";

import {
  LayoutDashboard,
  CalendarPlus,
  Archive,
  LogOut,
  Menu,
  X,
} from "lucide-react";

export default function HeadLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { matrixUser, loading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (loading) return;

    if (!matrixUser) {
      router.replace("/login");
      return;
    }

    if (matrixUser.role === "admin") {
      router.replace("/admin");
      return;
    }

    if (matrixUser.role === "board") {
      router.replace("/board");
    }
  }, [loading, matrixUser, router]);

  if (loading || !matrixUser || matrixUser.role !== "head") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fafafa]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-200 border-t-neutral-900" />
          <p className="text-sm text-neutral-400">Loading...</p>
        </div>
      </div>
    );
  }

  const isDashboardActive = pathname === "/head";
  const isNewEventActive = pathname === "/head/events/new";
  const isArchiveActive = pathname.startsWith("/head/archive");

  const SidebarContent = ({
    onClose,
  }: {
    onClose?: () => void;
  }) => (
    <>
      {/* Header */}
      <div className="flex items-center justify-between px-1 pb-8 pt-1">
        <div className="flex items-center gap-3">
          {/* TODO Logo */}
          <div className="relative h-12 w-12 shrink-0">
            <Image
              src="/m.png"
              alt="TODO Logo"
              fill
              priority
              sizes="48px"
              className="object-contain"
            />
          </div>

          <div>
            <h2 className="text-[15px] font-semibold leading-tight tracking-tight text-neutral-900">
              TODO
            </h2>

            <p className="text-[13px] text-neutral-400">
              Head panel
            </p>
          </div>
        </div>

        {onClose && (
          <button
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-500 transition hover:bg-neutral-200 active:scale-95"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        )}
      </div>

      {/* User */}
      <div className="mb-5 rounded-xl bg-neutral-50 px-3.5 py-3">
        <p className="truncate text-[13.5px] font-medium text-neutral-900">
          {matrixUser.name}
        </p>

        <p className="truncate text-xs text-neutral-400">
          {matrixUser.email || "head@todo"}
        </p>
      </div>

      {/* Navigation */}
      <nav className="flex flex-1 flex-col gap-1.5">
        <Link
          href="/head"
          className={`group flex items-center gap-3 rounded-xl px-3.5 py-3 text-[14.5px] font-medium transition-all duration-150 ${
            isDashboardActive
              ? "bg-neutral-900 text-white shadow-md shadow-neutral-900/10"
              : "text-neutral-500 hover:bg-neutral-100/80 hover:text-neutral-900"
          }`}
        >
          <LayoutDashboard
            className={`h-[18px] w-[18px] shrink-0 ${
              isDashboardActive
                ? "text-white"
                : "text-neutral-400 group-hover:text-neutral-700"
            }`}
            strokeWidth={2}
          />

          <span className="flex-1">Dashboard</span>

          {isDashboardActive && (
            <span className="h-1.5 w-1.5 rounded-full bg-white/80" />
          )}
        </Link>

        <Link
          href="/head/events/new"
          className={`group flex items-center gap-3 rounded-xl px-3.5 py-3 text-[14.5px] font-medium transition-all duration-150 ${
            isNewEventActive
              ? "bg-neutral-900 text-white shadow-md shadow-neutral-900/10"
              : "text-neutral-500 hover:bg-neutral-100/80 hover:text-neutral-900"
          }`}
        >
          <CalendarPlus
            className={`h-[18px] w-[18px] shrink-0 ${
              isNewEventActive
                ? "text-white"
                : "text-neutral-400 group-hover:text-neutral-700"
            }`}
            strokeWidth={2}
          />

          <span className="flex-1">New Event</span>

          {isNewEventActive && (
            <span className="h-1.5 w-1.5 rounded-full bg-white/80" />
          )}
        </Link>

        <Link
          href="/head/archive"
          className={`group flex items-center gap-3 rounded-xl px-3.5 py-3 text-[14.5px] font-medium transition-all duration-150 ${
            isArchiveActive
              ? "bg-neutral-900 text-white shadow-md shadow-neutral-900/10"
              : "text-neutral-500 hover:bg-neutral-100/80 hover:text-neutral-900"
          }`}
        >
          <Archive
            className={`h-[18px] w-[18px] shrink-0 ${
              isArchiveActive
                ? "text-white"
                : "text-neutral-400 group-hover:text-neutral-700"
            }`}
            strokeWidth={2}
          />

          <span className="flex-1">Archive</span>

          {isArchiveActive && (
            <span className="h-1.5 w-1.5 rounded-full bg-white/80" />
          )}
        </Link>
      </nav>

      {/* Sign out */}
      <div className="mt-auto border-t border-neutral-100 pt-5">
        <button
          onClick={() =>
            signOut(auth).then(() => router.push("/login"))
          }
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50/60 px-3.5 py-3 text-[14px] font-medium text-red-600 transition-colors hover:border-red-300 hover:bg-red-100/70"
        >
          <LogOut
            className="h-[17px] w-[17px]"
            strokeWidth={2}
          />

          Sign out
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#fafafa]">
      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-neutral-200/70 bg-white/70 px-4 py-3.5 backdrop-blur-xl lg:hidden">
        <div className="flex items-center gap-2.5">
          {/* TODO Logo */}
          <div className="relative h-10 w-10 shrink-0">
            <Image
              src="/m.png"
              alt="TODO Logo"
              fill
              sizes="40px"
              className="object-contain"
            />
          </div>

          <span className="text-[15px] font-semibold tracking-tight text-neutral-900">
            {isNewEventActive
              ? "New Event"
              : isArchiveActive
                ? "Archive"
                : "Dashboard"}
          </span>
        </div>

        <button
          onClick={() => setSidebarOpen(true)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 transition-transform active:scale-95"
          aria-label="Open menu"
        >
          <Menu
            className="h-[18px] w-[18px]"
            strokeWidth={2.2}
          />
        </button>
      </div>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-neutral-900/40 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Mobile drawer */}
      <aside
        className={`fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-white px-5 py-6 shadow-2xl transition-transform duration-300 ease-out lg:hidden ${
          sidebarOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <SidebarContent
          onClose={() => setSidebarOpen(false)}
        />
      </aside>

      <div className="flex">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-neutral-200/70 bg-white px-4 py-6 lg:flex">
          <SidebarContent />
        </aside>

        {/* Main content */}
        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}