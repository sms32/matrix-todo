"use client";

import Link from "next/link";
import { memo } from "react";
import { MatrixEvent } from "@/lib/types";

type EventCardProps = {
  event: MatrixEvent;
  href: string;
  doneCount: number;
  totalCount: number;
};

function EventCard({
  event,
  href,
  doneCount,
  totalCount,
}: EventCardProps) {
  const pct =
    totalCount === 0
      ? 0
      : Math.min(100, Math.round((doneCount / totalCount) * 100));

  const isActive = event.status === "active";
  const isCompleted = event.status === "completed";

  return (
    <Link
      href={href}
      prefetch
      className="group relative block overflow-hidden rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] outline-none transition-[transform,box-shadow,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-[0_12px_35px_rgba(0,0,0,0.07)] focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 active:translate-y-0 sm:p-5.5"
    >
      {/* Subtle hover highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-neutral-300 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100"
      />

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-neutral-900 transition-colors duration-200 group-hover:text-neutral-700">
            {event.title}
          </h3>

          <div className="mt-1.5 flex items-center gap-1.5 text-xs text-neutral-500">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            >
              <path d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
            </svg>

            <span>{event.date}</span>
          </div>
        </div>

        {/* Status */}
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize tracking-wide ${
            isActive
              ? "border-green-100 bg-green-50 text-green-700"
              : isCompleted
                ? "border-neutral-200 bg-neutral-100 text-neutral-600"
                : "border-neutral-200 bg-neutral-50 text-neutral-500"
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              isActive
                ? "bg-green-500"
                : isCompleted
                  ? "bg-neutral-400"
                  : "bg-neutral-300"
            }`}
          />

          {event.status}
        </span>
      </div>

      {/* Progress section */}
      <div className="mt-5">
        <div className="mb-2 flex items-end justify-between gap-3">
          <div className="flex items-baseline gap-1.5">
            <span className="text-sm font-semibold tabular-nums text-neutral-900">
              {doneCount}
            </span>

            <span className="text-xs text-neutral-400">
              / {totalCount}
            </span>

            <span className="ml-0.5 text-xs text-neutral-500">
              tasks done
            </span>
          </div>

          <span className="text-xs font-semibold tabular-nums text-neutral-700">
            {pct}%
          </span>
        </div>

        {/* Progress track */}
        <div
          className="relative h-2 w-full overflow-hidden rounded-full bg-neutral-100"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${pct}% of tasks completed`}
        >
          <div
            className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-out ${
              isCompleted
                ? "bg-neutral-400"
                : "bg-neutral-900"
            }`}
            style={{ width: `${pct}%` }}
          />

          {/* Small highlight on progress bar */}
          {pct > 0 && (
            <div
              aria-hidden="true"
              className="absolute inset-y-0 left-0 rounded-full bg-white/10"
              style={{ width: `${pct}%` }}
            />
          )}
        </div>
      </div>

      {/* Bottom metadata / CTA */}
      <div className="mt-4 flex items-center justify-between">
        <span className="text-[11px] font-medium text-neutral-400">
          {totalCount === 0
            ? "No tasks yet"
            : pct === 100
              ? "All tasks completed"
              : `${totalCount - doneCount} ${
                  totalCount - doneCount === 1 ? "task" : "tasks"
                } remaining`}
        </span>

        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-400 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-neutral-700">
          View event

          <svg
            viewBox="0 0 20 20"
            fill="none"
            className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
            aria-hidden="true"
          >
            <path
              d="M7.5 4.5L13 10l-5.5 5.5"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </div>
    </Link>
  );
}

/*
 * Prevents unchanged event cards from re-rendering.
 * Particularly useful when the parent list updates after
 * checking off a task or modifying another event.
 */
export default memo(EventCard);