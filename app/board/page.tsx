import EventsDashboardGrid from "@/components/EventsDashboardGrid";
import InstallPWA from "@/components/InstallPWA";

export default function BoardDashboardPage() {
  return (
    <div>
      {/* Page Header */}
      {/* 
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
          Active Events
        </h1>
        <p className="mt-1.5 text-sm text-neutral-500">
          Browse events and manage your assigned tasks.
        </p>
      </div>
      */}

      {/* Events */}
      <EventsDashboardGrid linkPrefix="/board/events" />

      {/* PWA Installation Popup */}
      <InstallPWA />
    </div>
  );
}