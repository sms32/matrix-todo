"use client";

import { use } from "react";
import { useAuth } from "@/lib/useAuth";
import EventDetail from "@/components/EventDetail";

export default function AdminEventDetailPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = use(params);
  const { matrixUser, loading } = useAuth();

  if (loading || !matrixUser) {
    return <p className="text-sm text-neutral-500">Loading...</p>;
  }

  return (
    <EventDetail
      eventId={eventId}
      currentUser={matrixUser}
      canDeleteEvent={true}
    />
  );
}