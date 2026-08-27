"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  collection,
  getDocs,
  doc,
  deleteDoc,
  query,
  orderBy,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { MatrixEvent } from "@/lib/types";

export default function AdminEventsPage() {
  const [events, setEvents] = useState<MatrixEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function loadEvents() {
    setLoading(true);
    const snap = await getDocs(
      query(collection(db, "events"), orderBy("date", "desc"))
    );
    setEvents(snap.docs.map((d) => ({ id: d.id, ...d.data() } as MatrixEvent)));
    setLoading(false);
  }

  useEffect(() => {
    loadEvents();
  }, []);

  async function handleDelete(event: MatrixEvent) {
    if (
      !confirm(
        `Delete "${event.title}"? This will not automatically delete its tasks — consider archiving instead if you want to keep history.`
      )
    ) {
      return;
    }
    setDeletingId(event.id);
    await deleteDoc(doc(db, "events", event.id));
    setEvents((prev) => prev.filter((e) => e.id !== event.id));
    setDeletingId(null);
  }

  const active = events.filter((e) => e.status === "active");
  const completed = events.filter((e) => e.status === "completed");

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-neutral-900 text-white">
              <CalendarIcon className="h-4.5 w-4.5" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
              All Events
            </h1>
          </div>
          <p className="mt-2 text-sm text-neutral-500">
            Every event across all heads. Admins can edit or delete any
            event.
          </p>
        </div>
        {/* Hidden when the empty state is showing — that state has its own CTA */}
        {!loading && events.length > 0 && (
          <Link
            href="/admin/events/new"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-neutral-800 hover:shadow-md active:scale-[0.98]"
          >
            <PlusIcon className="h-4 w-4" />
            New Event
          </Link>
        )}
      </div>

      {loading ? (
        <div className="mt-10 space-y-10">
          <SkeletonSection count={3} />
          <SkeletonSection count={2} />
        </div>
      ) : events.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <Section
            label="Active"
            count={active.length}
            accent="text-emerald-600"
          >
            <EventGrid
              events={active}
              onDelete={handleDelete}
              deletingId={deletingId}
              emptyLabel="No active events right now."
            />
          </Section>

          <Section
            label="Completed"
            count={completed.length}
            accent="text-neutral-400"
          >
            <EventGrid
              events={completed}
              onDelete={handleDelete}
              deletingId={deletingId}
              emptyLabel="No completed events yet."
            />
          </Section>
        </>
      )}
    </div>
  );
}

function Section({
  label,
  count,
  accent,
  children,
}: {
  label: string;
  count: number;
  accent: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-10">
      <div className="flex items-center gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
          {label}
        </h2>
        <span
          className={`rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium ${accent}`}
        >
          {count}
        </span>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function EventGrid({
  events,
  onDelete,
  deletingId,
  emptyLabel,
}: {
  events: MatrixEvent[];
  onDelete: (event: MatrixEvent) => void;
  deletingId: string | null;
  emptyLabel: string;
}) {
  if (events.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50/50 px-5 py-8 text-center">
        <p className="text-sm text-neutral-400">{emptyLabel}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {events.map((event) => (
        <div
          key={event.id}
          className="group relative overflow-hidden rounded-xl border border-neutral-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-medium leading-snug text-neutral-900">
              {event.title}
            </h3>
            <StatusBadge status={event.status} />
          </div>

          <p className="mt-2 flex items-center gap-1.5 text-xs text-neutral-500">
            <CalendarIcon className="h-3.5 w-3.5 text-neutral-400" />
            {event.date}
          </p>

          {event.description && (
            <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-neutral-600">
              {event.description}
            </p>
          )}

          <div className="mt-4 flex items-center gap-4 border-t border-neutral-100 pt-3.5">
            <Link
              href={`/admin/events/${event.id}`}
              className="text-xs font-medium text-neutral-700 transition-colors hover:text-neutral-900"
            >
              Manage
            </Link>
            <button
              onClick={() => onDelete(event)}
              disabled={deletingId === event.id}
              className="text-xs font-medium text-red-500 transition-colors hover:text-red-600 disabled:opacity-50"
            >
              {deletingId === event.id ? "Deleting…" : "Delete"}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const isActive = status === "active";
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
        isActive
          ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
          : "bg-neutral-100 text-neutral-500 ring-1 ring-inset ring-neutral-200"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          isActive ? "bg-emerald-500" : "bg-neutral-400"
        }`}
      />
      {status}
    </span>
  );
}

function EmptyState() {
  return (
    <div className="mt-16 flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 bg-neutral-50/50 px-6 py-16 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
        <CalendarIcon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-sm font-medium text-neutral-900">
        No events yet
      </h3>
      <p className="mt-1 max-w-sm text-sm text-neutral-500">
        Create your first event to start tracking tasks across your heads.
      </p>
      <Link
        href="/admin/events/new"
        className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-neutral-800"
      >
        <PlusIcon className="h-4 w-4" />
        New Event
      </Link>
    </div>
  );
}

function SkeletonSection({ count }: { count: number }) {
  return (
    <div>
      <div className="h-3.5 w-20 animate-pulse rounded bg-neutral-200" />
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-neutral-200 bg-white p-5"
          >
            <div className="flex items-start justify-between">
              <div className="h-4 w-32 animate-pulse rounded bg-neutral-200" />
              <div className="h-4 w-14 animate-pulse rounded-full bg-neutral-100" />
            </div>
            <div className="mt-3 h-3 w-20 animate-pulse rounded bg-neutral-100" />
            <div className="mt-3 h-3 w-full animate-pulse rounded bg-neutral-100" />
            <div className="mt-1.5 h-3 w-2/3 animate-pulse rounded bg-neutral-100" />
            <div className="mt-4 flex gap-4 border-t border-neutral-100 pt-3.5">
              <div className="h-3 w-12 animate-pulse rounded bg-neutral-100" />
              <div className="h-3 w-12 animate-pulse rounded bg-neutral-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}

function PlusIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}