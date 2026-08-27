import ArchiveGrid from "@/components/ArchiveGrid";

export default function AdminArchivePage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold text-neutral-900">Archive</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Completed events across all heads.
      </p>

      <ArchiveGrid linkPrefix="/admin/events" />
    </div>
  );
}