"use client";

import { useCallback, useEffect, useState } from "react";
import {
  collection,
  collectionGroup,
  getDocs,
  query,
  where,
} from "firebase/firestore";

import { db } from "@/lib/firebase";
import { MatrixEvent, MatrixTask } from "@/lib/types";
import EventCard from "@/components/EventCard";

interface EventWithProgress {
  event: MatrixEvent;
  doneCount: number;
  totalCount: number;
}

interface EventsDashboardGridProps {
  linkPrefix: "/head/events" | "/board/events";
}

export default function EventsDashboardGrid({
  linkPrefix,
}: EventsDashboardGridProps) {
  const [events, setEvents] = useState<EventWithProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    try {
      setError(null);

      /*
       * Fetch both datasets at the same time.
       *
       * Previously:
       *   1. Wait for events
       *   2. Then fetch tasks
       *
       * Now:
       *   events + tasks are fetched concurrently.
       */
      const [eventsSnap, tasksSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, "events"),
            where("status", "==", "active")
          )
        ),

        getDocs(
          query(
            collectionGroup(db, "tasks"),
            where("approvalStatus", "==", "approved")
          )
        ),
      ]);

      /* ----------------------- Events ----------------------- */

      const eventList = eventsSnap.docs.map(
        (d) =>
          ({
            id: d.id,
            ...d.data(),
          }) as MatrixEvent
      );

      /*
       * Only calculate progress for tasks belonging to
       * currently active events.
       *
       * This avoids keeping unnecessary progress data around.
       */
      const activeEventIds = new Set(
        eventList.map((event) => event.id)
      );

      /* ----------------------- Progress ----------------------- */

      const progressByEvent = new Map<
        string,
        {
          done: number;
          total: number;
        }
      >();

      tasksSnap.docs.forEach((d) => {
        const eventId = d.ref.parent.parent?.id;

        if (!eventId || !activeEventIds.has(eventId)) {
          return;
        }

        const task = d.data() as MatrixTask;

        const current = progressByEvent.get(eventId) ?? {
          done: 0,
          total: 0,
        };

        current.total += 1;

        if (task.status === "done") {
          current.done += 1;
        }

        progressByEvent.set(eventId, current);
      });

      /* ----------------------- Combine ----------------------- */

      const withProgress: EventWithProgress[] = eventList
        .map((event) => {
          const progress = progressByEvent.get(event.id) ?? {
            done: 0,
            total: 0,
          };

          return {
            event,
            doneCount: progress.done,
            totalCount: progress.total,
          };
        })
        .sort(
          (a, b) =>
            new Date(b.event.date).getTime() -
            new Date(a.event.date).getTime()
        );

      setEvents(withProgress);
    } catch (err) {
      console.error("Failed to load events:", err);

      setError(
        "Unable to load events right now. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    const run = async () => {
      try {
        setError(null);

        const [eventsSnap, tasksSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, "events"),
              where("status", "==", "active")
            )
          ),

          getDocs(
            query(
              collectionGroup(db, "tasks"),
              where("approvalStatus", "==", "approved")
            )
          ),
        ]);

        if (!mounted) return;

        const eventList = eventsSnap.docs.map(
          (d) =>
            ({
              id: d.id,
              ...d.data(),
            }) as MatrixEvent
        );

        const activeEventIds = new Set(
          eventList.map((event) => event.id)
        );

        const progressByEvent = new Map<
          string,
          {
            done: number;
            total: number;
          }
        >();

        tasksSnap.docs.forEach((d) => {
          const eventId = d.ref.parent.parent?.id;

          if (!eventId || !activeEventIds.has(eventId)) {
            return;
          }

          const task = d.data() as MatrixTask;

          const current = progressByEvent.get(eventId) ?? {
            done: 0,
            total: 0,
          };

          current.total += 1;

          if (task.status === "done") {
            current.done += 1;
          }

          progressByEvent.set(eventId, current);
        });

        const withProgress: EventWithProgress[] = eventList
          .map((event) => {
            const progress = progressByEvent.get(event.id) ?? {
              done: 0,
              total: 0,
            };

            return {
              event,
              doneCount: progress.done,
              totalCount: progress.total,
            };
          })
          .sort(
            (a, b) =>
              new Date(b.event.date).getTime() -
              new Date(a.event.date).getTime()
          );

        setEvents(withProgress);
      } catch (err) {
        if (!mounted) return;

        console.error("Failed to load events:", err);

        setError(
          "Unable to load events right now. Please try again."
        );
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    run();

    return () => {
      mounted = false;
    };
  }, []);

  /* ----------------------- Loading ----------------------- */

  if (loading) {
    return <EventsDashboardSkeleton />;
  }

  /* ----------------------- Error ----------------------- */

  if (error) {
    return (
      <div className="mt-6 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-red-50">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5 text-red-500"
              aria-hidden="true"
            >
              <path d="M12 9v4M12 17h.01M10.3 3.8L2.8 17a2 2 0 001.75 3h14.9a2 2 0 001.75-3L13.7 3.8a2 2 0 00-3.4 0z" />
            </svg>
          </div>

          <h3 className="mt-4 text-sm font-semibold text-neutral-900">
            Something went wrong
          </h3>

          <p className="mt-1 max-w-sm text-xs leading-relaxed text-neutral-500">
            {error}
          </p>

          <button
            type="button"
            onClick={() => {
              setLoading(true);
              loadEvents();
            }}
            className="mt-5 rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 active:scale-[0.98]"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  /* ----------------------- Empty ----------------------- */

  if (events.length === 0) {
    return <EmptyEventsState />;
  }

  /* ----------------------- Dashboard ----------------------- */

  return (
    <section className="mt-6">
      {/* Section header */}
      <div className="mb-4 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold tracking-[-0.01em] text-neutral-900">
              Active Events
            </h2>

            <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-neutral-600">
              {events.length}
            </span>
          </div>

          <p className="mt-0.5 text-xs text-neutral-400">
            Track progress across your active events.
          </p>
        </div>
      </div>

      {/* Event grid */}
      <div
        className="
          grid
          grid-cols-1
          gap-4
          sm:grid-cols-2
          lg:grid-cols-3
          xl:grid-cols-3
        "
      >
        {events.map(
          ({ event, doneCount, totalCount }) => (
            <EventCard
              key={event.id}
              event={event}
              href={`${linkPrefix}/${event.id}`}
              doneCount={doneCount}
              totalCount={totalCount}
            />
          )
        )}
      </div>
    </section>
  );
}

/* ============================================================
 * Loading skeleton
 * ============================================================ */

function EventsDashboardSkeleton() {
  return (
    <section className="mt-6">
      {/* Header skeleton */}
      <div className="mb-4 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <div className="h-4 w-28 animate-pulse rounded-md bg-neutral-100" />
            <div className="h-5 w-7 animate-pulse rounded-full bg-neutral-100" />
          </div>

          <div className="mt-1.5 h-3 w-52 animate-pulse rounded bg-neutral-100" />
        </div>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <div
            key={item}
            className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
          >
            {/* Card header */}
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="h-4 w-3/4 animate-pulse rounded bg-neutral-100" />

                <div className="mt-2 flex items-center gap-1.5">
                  <div className="h-3.5 w-3.5 animate-pulse rounded-full bg-neutral-100" />
                  <div className="h-3 w-20 animate-pulse rounded bg-neutral-100" />
                </div>
              </div>

              <div className="h-6 w-16 animate-pulse rounded-full bg-neutral-100" />
            </div>

            {/* Progress */}
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <div className="h-3 w-24 animate-pulse rounded bg-neutral-100" />
                <div className="h-3 w-8 animate-pulse rounded bg-neutral-100" />
              </div>

              <div className="h-2 w-full animate-pulse rounded-full bg-neutral-100" />
            </div>

            {/* Footer */}
            <div className="mt-4 flex items-center justify-between">
              <div className="h-3 w-28 animate-pulse rounded bg-neutral-100" />
              <div className="h-3 w-16 animate-pulse rounded bg-neutral-100" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ============================================================
 * Empty state
 * ============================================================ */

function EmptyEventsState() {
  return (
    <section className="mt-6 overflow-hidden rounded-2xl border border-dashed border-neutral-200 bg-neutral-50/50">
      <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-neutral-200">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-5 w-5 text-neutral-400"
            aria-hidden="true"
          >
            <path d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z" />
          </svg>
        </div>

        <h3 className="mt-4 text-sm font-semibold text-neutral-800">
          No active events
        </h3>

        <p className="mt-1 max-w-sm text-xs leading-relaxed text-neutral-500">
          There are no active events right now. New events will
          appear here when they become active.
        </p>
      </div>
    </section>
  );
}