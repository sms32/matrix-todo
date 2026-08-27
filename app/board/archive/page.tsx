import ArchiveGrid from "@/components/ArchiveGrid";

export default function BoardArchivePage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold text-neutral-900">Archive</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Past completed events.
      </p>

      <ArchiveGrid linkPrefix="/board/events" />
    </div>
  );
}