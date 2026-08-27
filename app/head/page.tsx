import Link from "next/link";
import { Plus } from "lucide-react";

import EventsDashboardGrid from "@/components/EventsDashboardGrid";
import InstallPWA from "@/components/InstallPWA";

export default function HeadDashboardPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
      <div className="flex flex-col gap-4 border-b border-neutral-200/70 pb-6 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-neutral-900 sm:text-2xl">
            Active Events
          </h1>

          <p className="mt-1 text-sm text-neutral-500">
            Create events and manage tasks for your team.
          </p>
        </div>

        <Link
          href="/head/events/new"
          className="group inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-all duration-150 hover:bg-neutral-800 hover:shadow-md active:scale-[0.98] sm:w-auto"
        >
          <Plus className="h-4 w-4 transition-transform duration-150 group-hover:rotate-90" />
          New Event
        </Link>
      </div>

      <div className="mt-8">
        <EventsDashboardGrid linkPrefix="/head/events" />
      </div>

      {/* PWA Installation Popup */}
      <InstallPWA />
    </div>
  );
}