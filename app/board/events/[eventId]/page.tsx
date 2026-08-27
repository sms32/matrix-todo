"use client";

import { use } from "react";
import { useAuth } from "@/lib/useAuth";
import EventDetail from "@/components/EventDetail";

export default function BoardEventDetailPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = use(params);
  const { matrixUser } = useAuth();

  if (!matrixUser) return null; // layout guard handles loading/redirect

  return (
    <EventDetail
      eventId={eventId}
      currentUser={matrixUser}
      canDeleteEvent={false}
    />
  );
}