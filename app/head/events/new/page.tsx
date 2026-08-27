"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addDoc, collection } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { CalendarDays, Tag, FileText, Type, ArrowLeft, Sparkles } from "lucide-react";

export default function NewEventPage() {
  const router = useRouter();
  const { matrixUser } = useAuth();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");
  const [category, setCategory] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim() || !date) {
      setError("Title and date are required.");
      return;
    }
    if (!matrixUser) return;

    setSaving(true);

    try {
      const docRef = await addDoc(collection(db, "events"), {
        title: title.trim(),
        description: description.trim(),
        date,
        category: category.trim() || null,
        status: "active",
        createdBy: matrixUser.id,
        createdAt: Date.now(),
      });

      router.push(`/head/events/${docRef.id}`);
    } catch (err) {
      setError("Something went wrong. Please try again.");
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      {/* Back link */}
      <button
        type="button"
        onClick={() => router.back()}
        className="group mb-6 inline-flex items-center gap-1.5 text-sm text-neutral-500 transition-colors hover:text-neutral-900"
      >
        <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
        Back
      </button>

      {/* Header */}
      <div className="mb-8 flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-neutral-900 to-neutral-700 shadow-lg shadow-neutral-900/10">
          <Sparkles className="h-5 w-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
            New Event
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            Create an event and start adding tasks for your team.
          </p>
        </div>
      </div>

      {/* Form card */}
      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-neutral-200/80 bg-white/80 p-7 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-8px_rgba(0,0,0,0.06)] backdrop-blur-sm"
      >
        {/* Title */}
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-neutral-600">
            <Type className="h-3.5 w-3.5 text-neutral-400" />
            Event title
          </label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 transition-all duration-150 focus:border-neutral-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-neutral-900/5"
            placeholder="e.g. Freshers Meet 2026"
          />
        </div>

        {/* Description */}
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-neutral-600">
            <FileText className="h-3.5 w-3.5 text-neutral-400" />
            Description
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className="w-full resize-none rounded-xl border border-neutral-200 bg-neutral-50/50 px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 transition-all duration-150 focus:border-neutral-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-neutral-900/5"
            placeholder="What's this event about?"
          />
        </div>

        {/* Date + Category */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-neutral-600">
              <CalendarDays className="h-3.5 w-3.5 text-neutral-400" />
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 px-3.5 py-2.5 text-sm text-neutral-900 transition-all duration-150 focus:border-neutral-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-neutral-900/5 [color-scheme:light]"
            />
          </div>
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-neutral-600">
              <Tag className="h-3.5 w-3.5 text-neutral-400" />
              Category
              <span className="font-normal text-neutral-400">(optional)</span>
            </label>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 transition-all duration-150 focus:border-neutral-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-neutral-900/5"
              placeholder="Workshop, Fest..."
            />
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 px-3.5 py-2.5 text-sm text-red-600">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
            {error}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="relative inline-flex items-center justify-center rounded-xl bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all duration-150 hover:bg-neutral-800 hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <span className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Creating...
              </span>
            ) : (
              "Create Event"
            )}
          </button>
          <button
            type="button"
            onClick={() => router.back()}
            className="rounded-xl border border-neutral-200 bg-white px-5 py-2.5 text-sm font-medium text-neutral-600 transition-all duration-150 hover:border-neutral-300 hover:bg-neutral-50 active:scale-[0.98]"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}