"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  collectionGroup,
  collection,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  documentId,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { MatrixTask, MatrixUser, MatrixEvent } from "@/lib/types";
import {
  Users,
  CalendarCheck,
  Clock,
  Check,
  X,
  ArrowUpRight,
  Inbox,
} from "lucide-react";

interface PendingTaskRow extends MatrixTask {
  eventId: string;
  eventTitle: string;
}

interface DashboardCache {
  memberCount: number;
  activeEventCount: number;
  pendingTasks: PendingTaskRow[];
  cachedAt: number;
}

const CACHE_KEY = "matrix-admin-dashboard-cache";
const CACHE_MAX_AGE_MS = 5 * 60 * 1000; // 5 min — stale-while-revalidate window

export default function AdminDashboardPage() {
  const [memberCount, setMemberCount] = useState<number | null>(null);
  const [activeEventCount, setActiveEventCount] = useState<number | null>(
    null
  );
  const [pendingTasks, setPendingTasks] = useState<PendingTaskRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [actingOn, setActingOn] = useState<string | null>(null);
  const [showContent, setShowContent] = useState(false);

  // Read from sessionStorage synchronously on mount so returning users see
  // instant content instead of a loading skeleton, then revalidate in the background.
  function readCache(): DashboardCache | null {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as DashboardCache;
    } catch {
      return null;
    }
  }

  function writeCache(data: Omit<DashboardCache, "cachedAt">) {
    try {
      sessionStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ ...data, cachedAt: Date.now() })
      );
    } catch {
      // sessionStorage unavailable (private browsing etc) — safe to ignore
    }
  }

  async function loadData(isBackgroundRefresh: boolean) {
    if (!isBackgroundRefresh) setLoading(true);

    // Active members + active events fire in parallel — independent reads.
    const [usersSnap, eventsSnap] = await Promise.all([
      getDocs(query(collection(db, "users"), where("active", "==", true))),
      getDocs(query(collection(db, "events"), where("status", "==", "active"))),
    ]);

    const eventTitleById = new Map<string, string>();
    eventsSnap.forEach((d) => {
      const data = d.data() as MatrixEvent;
      eventTitleById.set(d.id, data.title);
    });

    // Pending tasks across ALL events via collection group query.
    const pendingSnap = await getDocs(
      query(
        collectionGroup(db, "tasks"),
        where("approvalStatus", "==", "pending")
      )
    );

    const eventIdsNeedingTitles = new Set<string>();
    pendingSnap.docs.forEach((d) => {
      const eventId = d.ref.parent.parent?.id;
      if (eventId && !eventTitleById.has(eventId)) {
        eventIdsNeedingTitles.add(eventId);
      }
    });

    // Only fetch the specific missing event docs (by ID, batched in chunks of 30
    // for the "in" query limit) instead of scanning the entire events collection.
    if (eventIdsNeedingTitles.size > 0) {
      const idList = Array.from(eventIdsNeedingTitles);
      const chunks: string[][] = [];
      for (let i = 0; i < idList.length; i += 30) {
        chunks.push(idList.slice(i, i + 30));
      }

      const missingSnaps = await Promise.all(
        chunks.map((chunk) =>
          getDocs(
            query(collection(db, "events"), where(documentId(), "in", chunk))
          )
        )
      );

      missingSnaps.forEach((snap) =>
        snap.forEach((d) => {
          const data = d.data() as MatrixEvent;
          eventTitleById.set(d.id, data.title);
        })
      );
    }

    const rows: PendingTaskRow[] = pendingSnap.docs.map((d) => {
      const eventId = d.ref.parent.parent?.id ?? "";
      const data = d.data() as MatrixTask;
      return {
        ...data,
        id: d.id,
        eventId,
        eventTitle: eventTitleById.get(eventId) ?? "Unknown event",
      };
    });

    setMemberCount(usersSnap.size);
    setActiveEventCount(eventsSnap.size);
    setPendingTasks(rows);
    setLoading(false);
    setShowContent(true);

    writeCache({
      memberCount: usersSnap.size,
      activeEventCount: eventsSnap.size,
      pendingTasks: rows,
    });
  }

  useEffect(() => {
    const cached = readCache();

    if (cached) {
      // Show cached data immediately, no skeleton flash.
      setMemberCount(cached.memberCount);
      setActiveEventCount(cached.activeEventCount);
      setPendingTasks(cached.pendingTasks);
      setLoading(false);
      setShowContent(true);

      // Revalidate quietly if the cache is stale; Firestore's own IndexedDB
      // persistence (enabled in lib/firebase) also keeps this cheap even on
      // fresh loads when nothing has actually changed server-side.
      if (Date.now() - cached.cachedAt > CACHE_MAX_AGE_MS) {
        loadData(true);
      }
    } else {
      loadData(false);
    }
  }, []);

  async function approveTask(row: PendingTaskRow) {
    setActingOn(row.id);
    const taskRef = doc(db, "events", row.eventId, "tasks", row.id);
    await updateDoc(taskRef, { approvalStatus: "approved" });
    setPendingTasks((prev) => {
      const next = prev.filter((t) => t.id !== row.id);
      writeCache({
        memberCount: memberCount ?? 0,
        activeEventCount: activeEventCount ?? 0,
        pendingTasks: next,
      });
      return next;
    });
    setActingOn(null);
  }

  async function rejectTask(row: PendingTaskRow) {
    setActingOn(row.id);
    const taskRef = doc(db, "events", row.eventId, "tasks", row.id);
    await deleteDoc(taskRef);
    setPendingTasks((prev) => {
      const next = prev.filter((t) => t.id !== row.id);
      writeCache({
        memberCount: memberCount ?? 0,
        activeEventCount: activeEventCount ?? 0,
        pendingTasks: next,
      });
      return next;
    });
    setActingOn(null);
  }

  const STAT_CARDS = [
    {
      label: "Active Members",
      value: memberCount,
      icon: Users,
      accent: false,
    },
    {
      label: "Active Events",
      value: activeEventCount,
      icon: CalendarCheck,
      accent: false,
    },
    {
      label: "Pending Approvals",
      value: pendingTasks.length,
      icon: Clock,
      accent: true,
    },
  ];

  return (
    <div>
      <style>{`
        @keyframes matrix-fade-up {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .matrix-animate-in {
          animation: matrix-fade-up 0.45s cubic-bezier(0.16, 1, 0.3, 1) backwards;
        }
      `}</style>

      <div className="matrix-animate-in" style={{ animationDelay: "0ms" }}>
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
          Dashboard
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          Overview of Matrix members, events, and pending approvals.
        </p>
      </div>

      {/* Stat cards */}
      <div className="mt-6 grid grid-cols-3 gap-3 sm:gap-4">
        {STAT_CARDS.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className={`matrix-animate-in relative flex flex-col justify-between rounded-2xl border bg-white p-3.5 transition-shadow hover:shadow-sm sm:p-5 ${
                stat.accent
                  ? "border-neutral-900/10"
                  : "border-neutral-200/70"
              }`}
              style={{ animationDelay: `${60 + i * 60}ms` }}
            >
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-medium leading-tight text-neutral-500 sm:text-sm">
                  {stat.label}
                </p>
                <Icon
                  className="hidden h-4 w-4 text-neutral-300 sm:block"
                  strokeWidth={1.75}
                />
              </div>

              <p className="mt-2 text-2xl font-semibold tracking-tight text-neutral-900 sm:mt-3 sm:text-4xl">
                {stat.value === null ? (
                  <span className="inline-block h-6 w-10 animate-pulse rounded-md bg-neutral-100 align-middle sm:h-9 sm:w-14" />
                ) : (
                  stat.value
                )}
              </p>
            </div>
          );
        })}
      </div>

      {/* Pending approvals */}
      <div
        className="matrix-animate-in mt-8"
        style={{ animationDelay: "240ms" }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight text-neutral-900">
            Pending Task Approvals
          </h2>
          {!loading && pendingTasks.length > 0 && (
            <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-600">
              {pendingTasks.length} waiting
            </span>
          )}
        </div>

        {loading ? (
          <div className="mt-3 space-y-2">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-xl border border-neutral-200/70 bg-white"
              />
            ))}
          </div>
        ) : pendingTasks.length === 0 ? (
          <div className="mt-3 flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 bg-white px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-neutral-50">
              <Inbox className="h-5 w-5 text-neutral-400" strokeWidth={1.8} />
            </div>
            <p className="mt-3 text-sm font-medium text-neutral-600">
              All caught up
            </p>
            <p className="mt-1 text-sm text-neutral-400">
              Nothing waiting on approval right now.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="mt-3 hidden overflow-hidden rounded-2xl border border-neutral-200/70 bg-white sm:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-neutral-200/70 bg-neutral-50/60 text-neutral-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Task</th>
                    <th className="px-5 py-3 font-medium">Event</th>
                    <th className="px-5 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingTasks.map((row, i) => (
                    <tr
                      key={`${row.eventId}-${row.id}`}
                      className="matrix-animate-in border-b border-neutral-100 last:border-0 hover:bg-neutral-50/50"
                      style={{ animationDelay: `${280 + i * 40}ms` }}
                    >
                      <td className="px-5 py-3.5">
                        <span className="font-medium text-neutral-900">
                          {row.title}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/admin/events/${row.eventId}`}
                          className="inline-flex items-center gap-1 text-neutral-500 hover:text-neutral-900"
                        >
                          {row.eventTitle}
                          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
                        </Link>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex gap-2">
                          <button
                            onClick={() => approveTask(row)}
                            disabled={actingOn === row.id}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-neutral-800 disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                            Approve
                          </button>
                          <button
                            onClick={() => rejectTask(row)}
                            disabled={actingOn === row.id}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-600 transition hover:bg-neutral-50 disabled:opacity-50"
                          >
                            <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile card list */}
            <div className="mt-3 space-y-3 sm:hidden">
              {pendingTasks.map((row, i) => (
                <div
                  key={`${row.eventId}-${row.id}`}
                  className="matrix-animate-in rounded-2xl border border-neutral-200/70 bg-white p-4"
                  style={{ animationDelay: `${280 + i * 40}ms` }}
                >
                  <p className="font-medium text-neutral-900">{row.title}</p>
                  <Link
                    href={`/admin/events/${row.eventId}`}
                    className="mt-1 inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-900"
                  >
                    {row.eventTitle}
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
                  </Link>

                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={() => approveTask(row)}
                      disabled={actingOn === row.id}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-2 text-xs font-medium text-white transition active:scale-[0.98] disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                      Approve
                    </button>
                    <button
                      onClick={() => rejectTask(row)}
                      disabled={actingOn === row.id}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-2 text-xs font-medium text-neutral-600 transition active:scale-[0.98] disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}