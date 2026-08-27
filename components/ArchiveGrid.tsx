"use client";

import { useEffect, useState } from "react";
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

export default function ArchiveGrid({
  linkPrefix,
}: {
  linkPrefix: "/admin/events" | "/head/events" | "/board/events";
}) {
  const [events, setEvents] = useState<EventWithProgress[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEvents();
  }, []);

  async function loadEvents() {
    setLoading(true);

    const eventsSnap = await getDocs(
      query(collection(db, "events"), where("status", "==", "completed"))
    );
    const eventList = eventsSnap.docs.map(
      (d) => ({ id: d.id, ...d.data() } as MatrixEvent)
    );

    const tasksSnap = await getDocs(
      query(
        collectionGroup(db, "tasks"),
        where("approvalStatus", "==", "approved")
      )
    );

    const progressByEvent = new Map<string, { done: number; total: number }>();
    tasksSnap.docs.forEach((d) => {
      const eventId = d.ref.parent.parent?.id;
      if (!eventId) return;
      const task = d.data() as MatrixTask;
      const current = progressByEvent.get(eventId) ?? { done: 0, total: 0 };
      current.total += 1;
      if (task.status === "done") current.done += 1;
      progressByEvent.set(eventId, current);
    });

    const withProgress: EventWithProgress[] = eventList.map((event) => {
      const p = progressByEvent.get(event.id) ?? { done: 0, total: 0 };
      return { event, doneCount: p.done, totalCount: p.total };
    });

    withProgress.sort(
      (a, b) =>
        new Date(b.event.date).getTime() - new Date(a.event.date).getTime()
    );

    setEvents(withProgress);
    setLoading(false);
  }

  if (loading) {
    return <p className="mt-6 text-sm text-neutral-500">Loading archive...</p>;
  }

  if (events.length === 0) {
    return (
      <p className="mt-6 text-sm text-neutral-500">
        No completed events yet. Once an event is marked complete, it'll show
        up here.
      </p>
    );
  }

  return (
    <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {events.map(({ event, doneCount, totalCount }) => (
        <EventCard
          key={event.id}
          event={event}
          href={`${linkPrefix}/${event.id}`}
          doneCount={doneCount}
          totalCount={totalCount}
        />
      ))}
    </div>
  );
}