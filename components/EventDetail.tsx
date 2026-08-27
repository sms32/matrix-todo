"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  MatrixEvent,
  MatrixTask,
  MatrixSubtask,
  MatrixUser,
} from "@/lib/types";

type Tab = "all" | "mine";

/* ----------------------------- Icons ----------------------------- */
/* Small inline icon set so we don't add a dependency. */

function Icon({
  path,
  className = "h-4 w-4",
}: {
  path: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

const icons = {
  plus: "M12 5v14M5 12h14",
  edit: "M12 20h9M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4L16.5 3.5z",
  trash:
    "M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0-1 14a2 2 0 01-2 2H7a2 2 0 01-2-2L4 6h16z",
  chevron: "M6 9l6 6 6-6",
  check: "M20 6L9 17l-5-5",
  x: "M18 6L6 18M6 6l18 12",
  calendar:
    "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z",
  clock: "M12 22a10 10 0 100-20 10 10 0 000 20zM12 6v6l4 2",
  users:
    "M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75",
  loop: "M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15",
  archive:
    "M21 8v13H3V8M1 3h22v5H1zM10 12h4",
};

/* ----------------------------- Root ----------------------------- */

export default function EventDetail({
  eventId,
  currentUser,
  canDeleteEvent,
}: {
  eventId: string;
  currentUser: MatrixUser;
  canDeleteEvent: boolean;
}) {
  const [event, setEvent] = useState<MatrixEvent | null>(null);
  const [tasks, setTasks] = useState<MatrixTask[]>([]);
  const [members, setMembers] = useState<Record<string, MatrixUser>>({});
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("all");
  const [showAddTask, setShowAddTask] = useState(false);
  const [showEditEvent, setShowEditEvent] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    danger?: boolean;
    onConfirm: () => void;
  } | null>(null);

  const canManage = currentUser.role === "admin" || currentUser.role === "head";
  const canEditEvent =
    canManage && (currentUser.role === "admin" || event?.createdBy === currentUser.id);
  const canToggleCompletion =
    currentUser.role === "admin" ||
    (currentUser.role === "head" && event?.createdBy === currentUser.id);

  const loadAll = useCallback(async () => {
    setLoading(true);

    try {
      // These reads are independent, so fetch them together instead of
      // waiting for event -> tasks -> users sequentially.
      const [eventSnap, tasksSnap, usersSnap] = await Promise.all([
        getDoc(doc(db, "events", eventId)),
        getDocs(
          query(collection(db, "events", eventId, "tasks"), orderBy("createdAt", "desc"))
        ),
        getDocs(collection(db, "users")),
      ]);

      if (eventSnap.exists()) {
        setEvent({ id: eventSnap.id, ...eventSnap.data() } as MatrixEvent);
      }

      setTasks(tasksSnap.docs.map((d) => ({ id: d.id, ...d.data() } as MatrixTask)));

      const map: Record<string, MatrixUser> = {};
      usersSnap.docs.forEach((d) => {
        map[d.id] = { id: d.id, ...d.data() } as MatrixUser;
      });
      setMembers(map);
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  const refreshTasks = useCallback(async () => {
    const tasksSnap = await getDocs(
      query(collection(db, "events", eventId, "tasks"), orderBy("createdAt", "desc"))
    );
    setTasks(tasksSnap.docs.map((d) => ({ id: d.id, ...d.data() } as MatrixTask)));
  }, [eventId]);

  const updateTaskLocally = useCallback(
    (taskId: string, patch: Partial<MatrixTask>) => {
      setTasks((prev) =>
        prev.map((task) => (task.id === taskId ? { ...task, ...patch } : task))
      );
    },
    []
  );

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (loading) {
    return <EventDetailSkeleton />;
  }

  if (!event) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 bg-white py-16 text-center">
        <p className="text-sm font-medium text-neutral-900">Event not found</p>
        <p className="mt-1 text-sm text-neutral-500">
          It may have been deleted or the link is incorrect.
        </p>
      </div>
    );
  }

  const visibleTasks = tasks.filter((t) => {
    if (t.approvalStatus === "pending") {
      return canManage || t.createdBy === currentUser.id;
    }
    return true;
  });

  const myTasks = visibleTasks.filter((t) => t.assignees.includes(currentUser.id));
  const displayedTasks = tab === "mine" ? myTasks : visibleTasks;

  const approvedTasks = tasks.filter((t) => t.approvalStatus === "approved");
  const doneCount = approvedTasks.filter((t) => t.status === "done").length;
  const pct =
    approvedTasks.length === 0 ? 0 : Math.round((doneCount / approvedTasks.length) * 100);

  function toggleEventCompletion() {
    const newStatus = event!.status === "completed" ? "active" : "completed";
    const isCompleting = newStatus === "completed";
    setConfirmState({
      title: isCompleting ? "Mark event as completed?" : "Reopen this event?",
      message: isCompleting
        ? "The event will move to completed. You can reopen it anytime."
        : "The event will move back to active.",
      onConfirm: async () => {
        const previous = event!.status;
        setConfirmState(null);
        setEvent((current) => (current ? { ...current, status: newStatus } : current));

        try {
          await updateDoc(doc(db, "events", eventId), { status: newStatus });
        } catch (error) {
          setEvent((current) => (current ? { ...current, status: previous } : current));
          console.error("Failed to update event status:", error);
        }
      },
    });
  }

  function handleDeleteEvent() {
    setConfirmState({
      title: `Delete "${event!.title}"?`,
      message: "This permanently removes the event, its tasks, and subtasks. This can't be undone.",
      danger: true,
      onConfirm: async () => {
        await deleteDoc(doc(db, "events", eventId));
        window.location.href = "/admin/events";
      },
    });
  }

  return (
    <div className="pb-24 sm:pb-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-neutral-900 sm:text-2xl">
              {event.title}
            </h1>
            <StatusPill status={event.status} />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-neutral-500">
            <span className="inline-flex items-center gap-1.5">
              <Icon path={icons.calendar} className="h-3.5 w-3.5" />
              {event.date}
            </span>
            {event.category && (
              <span className="inline-flex items-center rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-600">
                {event.category}
              </span>
            )}
          </div>
          {event.description && (
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-neutral-600">
              {event.description}
            </p>
          )}
        </div>

        {/* Desktop actions */}
        <div className="hidden shrink-0 items-center gap-2 sm:flex">
          {canToggleCompletion && (
            <button
              onClick={toggleEventCompletion}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-2 text-sm font-medium text-neutral-700 transition hover:border-neutral-300 hover:bg-neutral-50 active:scale-[0.98]"
            >
              <Icon
                path={event.status === "completed" ? icons.loop : icons.check}
                className="h-3.5 w-3.5"
              />
              {event.status === "completed" ? "Reopen" : "Mark complete"}
            </button>
          )}
          {canEditEvent && (
            <button
              onClick={() => setShowEditEvent(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-2 text-sm font-medium text-neutral-700 transition hover:border-neutral-300 hover:bg-neutral-50 active:scale-[0.98]"
            >
              <Icon path={icons.edit} className="h-3.5 w-3.5" />
              Edit
            </button>
          )}
          {canDeleteEvent && (
            <button
              onClick={handleDeleteEvent}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-100 px-3 py-2 text-sm font-medium text-red-600 transition hover:border-red-200 hover:bg-red-50 active:scale-[0.98]"
            >
              <Icon path={icons.trash} className="h-3.5 w-3.5" />
              Delete
            </button>
          )}
        </div>
      </div>

      {/* Progress */}
      <div className="mt-5 rounded-2xl border border-neutral-200 bg-white p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-neutral-700">Progress</span>
          <span className="text-sm text-neutral-500">
            {doneCount}/{approvedTasks.length} done
          </span>
        </div>
        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
          <div
            className="h-full rounded-full bg-neutral-900 transition-[width] duration-500 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex gap-1 border-b border-neutral-200">
        <TabButton active={tab === "all"} onClick={() => setTab("all")}>
          All Tasks
          <Count active={tab === "all"}>{visibleTasks.length}</Count>
        </TabButton>
        <TabButton active={tab === "mine"} onClick={() => setTab("mine")}>
          My Tasks
          <Count active={tab === "mine"}>{myTasks.length}</Count>
        </TabButton>
      </div>

            {/* Add task trigger (desktop). Mobile uses the FAB at the bottom. */}
      <div className="mt-4 hidden sm:block">
        <button
          onClick={() => setShowAddTask(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-neutral-800 active:scale-[0.98]"
        >
          <Icon path={icons.plus} className="h-4 w-4" />
          Add Task
        </button>
      </div>

      {/* Task list */}
      <div className="mt-5 space-y-3">
        {displayedTasks.length === 0 ? (
          <EmptyState tab={tab} />
        ) : (
          displayedTasks.map((task) => (
            <TaskRow
              key={task.id}
              eventId={eventId}
              task={task}
              members={members}
              currentUser={currentUser}
              canManage={canManage}
              onChange={refreshTasks}
              onTaskPatch={updateTaskLocally}
              requestConfirm={setConfirmState}
            />
          ))
        )}
      </div>

      {/* Mobile floating action bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white/95 px-4 py-3 backdrop-blur sm:hidden">
        <div className="flex items-center gap-2">
                    <button
            onClick={() => setShowAddTask(true)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-3 text-sm font-medium text-white active:scale-[0.98]"
          >
            <Icon path={icons.plus} className="h-4 w-4" />
            Add Task
          </button>
          {canToggleCompletion && (
            <button
              onClick={toggleEventCompletion}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-neutral-200 px-4 py-3 text-sm font-medium text-neutral-700 active:scale-[0.98]"
            >
              <Icon
                path={event.status === "completed" ? icons.loop : icons.check}
                className="h-4 w-4"
              />
            </button>
          )}
          {canEditEvent && (
            <button
              onClick={() => setShowEditEvent(true)}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-neutral-200 px-4 py-3 text-sm font-medium text-neutral-700 active:scale-[0.98]"
            >
              <Icon path={icons.edit} className="h-4 w-4" />
            </button>
          )}
          {canDeleteEvent && (
            <button
              onClick={handleDeleteEvent}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-red-100 px-4 py-3 text-sm font-medium text-red-600 active:scale-[0.98]"
            >
              <Icon path={icons.trash} className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {showEditEvent && (
        <EditEventModal
          event={event}
          onClose={() => setShowEditEvent(false)}
          onSaved={() => {
            setShowEditEvent(false);
            refreshTasks();
          }}
        />
      )}
            {showAddTask && (
        <TaskFormModal
          eventId={eventId}
          currentUser={currentUser}
          members={Object.values(members).filter((m) => m.active)}
          onDone={() => {
            setShowAddTask(false);
            refreshTasks();
          }}
          onClose={() => setShowAddTask(false)}
        />
      )}

      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          message={confirmState.message}
          danger={confirmState.danger}
          onCancel={() => setConfirmState(null)}
          onConfirm={confirmState.onConfirm}
        />
      )}
    </div>
  );
}

/* --------------------------- Small pieces --------------------------- */

function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
        status === "active"
          ? "bg-green-50 text-green-700"
          : "bg-neutral-100 text-neutral-500"
      }`}
    >
      {status}
    </span>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium transition sm:px-4 ${
        active
          ? "border-b-2 border-neutral-900 text-neutral-900"
          : "border-b-2 border-transparent text-neutral-500 hover:text-neutral-700"
      }`}
    >
      {children}
    </button>
  );
}
function AssigneeDropdown({
  members,
  selected,
  onToggle,
}: {
  members: MatrixUser[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  function handleOpen() {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUp(spaceBelow < 260 && rect.top > 260);
    }
    setOpen((o) => !o);
  }

  const selectedNames = members
    .filter((m) => selected.includes(m.id))
    .map((m) => m.name);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleOpen}
        className="flex w-full items-center justify-between rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm text-neutral-900 shadow-sm outline-none transition focus:border-neutral-400 focus:ring-2 focus:ring-neutral-100"
      >
        <span
          className={`truncate text-left ${
            selectedNames.length === 0 ? "text-neutral-400" : ""
          }`}
        >
          {selectedNames.length === 0
            ? "Select assignees"
            : selectedNames.join(", ")}
        </span>
        <Icon
          path={icons.chevron}
          className={`h-4 w-4 shrink-0 text-neutral-400 transition-transform ${
            open ? (openUp ? "rotate-0" : "rotate-180") : openUp ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
                <div
          className={`absolute z-20 w-full overflow-y-auto rounded-lg border border-neutral-200 bg-white p-1.5 shadow-lg ${
            openUp ? "bottom-full mb-1.5" : "top-full mt-1.5"
          }`}
          style={{ maxHeight: members.length > 4 ? "176px" : "auto" }}
        >
          {members.length === 0 ? (
            <p className="px-2.5 py-2 text-xs text-neutral-400">
              No active members available.
            </p>
          ) : (
            members.map((m) => {
              const isSelected = selected.includes(m.id);
              return (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => onToggle(m.id)}
                  className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm text-neutral-700 transition hover:bg-neutral-50"
                >
                  <span className="truncate">{m.name}</span>
                  {isSelected && (
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-neutral-900">
                      <Icon path={icons.check} className="h-2.5 w-2.5 text-white" />
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

function Count({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none ${
        active ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-500"
      }`}
    >
      {children}
    </span>
  );
}

function EmptyState({ tab }: { tab: Tab }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 bg-neutral-50/50 px-6 py-14 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white ring-1 ring-neutral-200">
        <Icon
          path={tab === "mine" ? icons.users : icons.archive}
          className="h-5 w-5 text-neutral-400"
        />
      </div>
      <p className="mt-3 text-sm font-medium text-neutral-700">
        {tab === "mine" ? "No tasks assigned to you" : "No tasks yet"}
      </p>
      <p className="mt-1 max-w-xs text-sm text-neutral-500">
        {tab === "mine"
          ? "Tasks assigned to you will show up here."
          : "Add the first task to start tracking this event."}
      </p>
    </div>
  );
}

function EventDetailSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-6 w-48 rounded bg-neutral-100" />
      <div className="mt-2 h-4 w-28 rounded bg-neutral-100" />
      <div className="mt-5 h-16 rounded-2xl bg-neutral-100" />
      <div className="mt-6 h-10 rounded bg-neutral-100" />
      <div className="mt-5 space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-20 rounded-xl bg-neutral-100" />
        ))}
      </div>
    </div>
  );
}

/* Lightweight confirm dialog to replace window.confirm() */
function ConfirmDialog({
  title,
  message,
  danger,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-t-2xl bg-white p-5 shadow-xl animate-in sm:rounded-2xl"
      >
        <h3 className="text-base font-semibold text-neutral-900">{title}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-neutral-500">{message}</p>
        <div className="mt-5 flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 rounded-lg border border-neutral-200 px-4 py-2.5 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50 active:scale-[0.98]"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-medium text-white transition active:scale-[0.98] ${
              danger ? "bg-red-600 hover:bg-red-500" : "bg-neutral-900 hover:bg-neutral-800"
            }`}
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}

/* --------------------------- Edit event modal --------------------------- */

function EditEventModal({
  event,
  onClose,
  onSaved,
}: {
  event: MatrixEvent;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(event.title);
  const [description, setDescription] = useState(event.description ?? "");
  const [date, setDate] = useState(event.date);
  const [category, setCategory] = useState(event.category ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim() || !date) {
      setError("Title and date are required.");
      return;
    }

    setSaving(true);
    await updateDoc(doc(db, "events", event.id), {
      title: title.trim(),
      description: description.trim(),
      date,
      category: category.trim() || null,
    });
    setSaving(false);
    onSaved();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:px-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-neutral-900">Edit Event</h3>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600"
          >
            <Icon path={icons.x} className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <Field label="Event title">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm font-normal leading-5 text-neutral-900 caret-neutral-900 placeholder:text-neutral-400 shadow-sm outline-none transition focus:border-neutral-400 focus:ring-2 focus:ring-neutral-100 disabled:cursor-not-allowed disabled:bg-neutral-50"
              autoFocus
            />
          </Field>

          <Field label="Description">
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="input resize-none"
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Date">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm font-normal leading-5 text-neutral-900 caret-neutral-900 placeholder:text-neutral-400 shadow-sm outline-none transition focus:border-neutral-400 focus:ring-2 focus:ring-neutral-100 disabled:cursor-not-allowed disabled:bg-neutral-50"
              />
            </Field>
            <Field label="Category">
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm font-normal leading-5 text-neutral-900 caret-neutral-900 placeholder:text-neutral-400 shadow-sm outline-none transition focus:border-neutral-400 focus:ring-2 focus:ring-neutral-100 disabled:cursor-not-allowed disabled:bg-neutral-50"
                placeholder="Optional"
              />
            </Field>
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-neutral-200 px-4 py-2.5 text-sm font-medium text-neutral-600 transition hover:bg-neutral-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
function TaskFormModal({
  eventId,
  currentUser,
  members,
  onDone,
  onClose,
}: {
  eventId: string;
  currentUser: MatrixUser;
  members: MatrixUser[];
  onDone: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:px-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-neutral-900">Add Task</h3>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600"
          >
            <Icon path={icons.x} className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4">
          <TaskForm
            eventId={eventId}
            currentUser={currentUser}
            members={members}
            onDone={onDone}
            onCancel={onClose}
            bare
          />
        </div>
      </div>
    </div>
  );
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs font-medium text-neutral-500">{label}</label>
      <div className="mt-1">{children}</div>
    </div>
  );
}

/* ------------------------------ Task form ------------------------------ */

function TaskForm({
  eventId,
  currentUser,
  members,
  onDone,
  onCancel,
  editingTask,
  bare = false,
}: {
  eventId: string;
  currentUser: MatrixUser;
  members: MatrixUser[];
  onDone: () => void;
  onCancel: () => void;
  editingTask?: MatrixTask;
  bare?: boolean;
}) {
  const [title, setTitle] = useState(editingTask?.title ?? "");
  const [dueDate, setDueDate] = useState(editingTask?.dueDate ?? "");
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>(
    editingTask?.assignees ?? []
  );
  const [saving, setSaving] = useState(false);

  const isBoard = currentUser.role === "board";
  const isEditing = !!editingTask;

  function toggleAssignee(id: string) {
    setSelectedAssignees((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    setSaving(true);

    if (isEditing) {
      await updateDoc(doc(db, "events", eventId, "tasks", editingTask.id), {
        title: title.trim(),
        assignees: selectedAssignees,
        dueDate: dueDate || null,
      });
    } else {
      await addDoc(collection(db, "events", eventId, "tasks"), {
        title: title.trim(),
        assignees: selectedAssignees,
        status: "todo",
        approvalStatus: isBoard ? "pending" : "approved",
        createdBy: currentUser.id,
        dueDate: dueDate || null,
        createdAt: Date.now(),
      });
    }

    setSaving(false);
    onDone();
  }

  return (
     <form
      onSubmit={handleSubmit}
      className={bare ? "" : "rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm sm:p-5"}
    >
      {!isEditing && isBoard && (
        <p className="mb-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-700">
          <Icon path={icons.clock} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          This task will need approval from a head/admin before it appears in
          the main list.
        </p>
      )}

      <Field label="Task title">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm font-normal leading-5 text-neutral-900 caret-neutral-900 placeholder:text-neutral-400 shadow-sm outline-none transition focus:border-neutral-400 focus:ring-2 focus:ring-neutral-100 disabled:cursor-not-allowed disabled:bg-neutral-50"
          placeholder="e.g. Book the auditorium"
          autoFocus
        />
      </Field>

      <div className="mt-3">
        <Field label="Due date (optional)">
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm font-normal leading-5 text-neutral-900 caret-neutral-900 placeholder:text-neutral-400 shadow-sm outline-none transition focus:border-neutral-400 focus:ring-2 focus:ring-neutral-100 disabled:cursor-not-allowed disabled:bg-neutral-50"
          />
        </Field>
      </div>

            <div className="mt-3">
        <Field label="Assign to">
          <AssigneeDropdown
            members={members}
            selected={selectedAssignees}
            onToggle={toggleAssignee}
          />
        </Field>
      </div>

      <div className="mt-4 flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="flex-1 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:opacity-50 sm:flex-none"
        >
          {saving ? "Saving..." : isEditing ? "Save Changes" : "Add Task"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-lg border border-neutral-200 px-4 py-2.5 text-sm font-medium text-neutral-600 transition hover:bg-neutral-50 sm:flex-none"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

/* -------------------------------- Task row ------------------------------- */

function TaskRow({
  eventId,
  task,
  members,
  currentUser,
  canManage,
  onChange,
  onTaskPatch,
  requestConfirm,
}: {
  eventId: string;
  task: MatrixTask;
  members: Record<string, MatrixUser>;
  currentUser: MatrixUser;
  canManage: boolean;
  onChange: () => void;
  onTaskPatch: (taskId: string, patch: Partial<MatrixTask>) => void;
  requestConfirm: (state: {
    title: string;
    message: string;
    danger?: boolean;
    onConfirm: () => void;
  }) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [subtasks, setSubtasks] = useState<MatrixSubtask[]>([]);
  const [subtasksLoaded, setSubtasksLoaded] = useState(false);
  const [newSubtask, setNewSubtask] = useState("");
  const [editingSubtaskId, setEditingSubtaskId] = useState<string | null>(null);
  const [editingSubtaskTitle, setEditingSubtaskTitle] = useState("");

  const isAssignee = task.assignees.includes(currentUser.id);
  const canToggleStatus = canManage || isAssignee;
  const canEditTask = canManage || isAssignee;
  const isPending = task.approvalStatus === "pending";

  const loadSubtasks = useCallback(async () => {
    const snap = await getDocs(
      collection(db, "events", eventId, "tasks", task.id, "subtasks")
    );
    setSubtasks(snap.docs.map((d) => ({ id: d.id, ...d.data() } as MatrixSubtask)));
    setSubtasksLoaded(true);
  }, [eventId, task.id]);

  async function toggleExpand() {
    // Expand immediately. The list fills in as soon as Firestore responds.
    setExpanded((e) => !e);

    if (!expanded && !subtasksLoaded) {
      await loadSubtasks();
    }
  }

    async function toggleTaskStatus() {
    if (!canToggleStatus || isPending) return;

    const previousStatus = task.status;
    const newStatus = previousStatus === "done" ? "todo" : "done";
    const newDone = newStatus === "done";

    // Optimistic UI: update the row immediately instead of waiting for Firestore
    // and a complete page refresh.
    onTaskPatch(task.id, { status: newStatus });

    // Make sure we have the current subtasks so we can cascade the status to them.
    let currentSubtasks = subtasks;
    if (!subtasksLoaded) {
      const snap = await getDocs(
        collection(db, "events", eventId, "tasks", task.id, "subtasks")
      );
      currentSubtasks = snap.docs.map((d) => ({ id: d.id, ...d.data() } as MatrixSubtask));
      setSubtasks(currentSubtasks);
      setSubtasksLoaded(true);
    }

    const previousSubtasks = currentSubtasks;
    const nextSubtasks = currentSubtasks.map((s) => ({ ...s, done: newDone }));
    setSubtasks(nextSubtasks);

    try {
      await updateDoc(doc(db, "events", eventId, "tasks", task.id), {
        status: newStatus,
      });

      if (nextSubtasks.length > 0) {
        await Promise.all(
          nextSubtasks.map((s) =>
            updateDoc(
              doc(db, "events", eventId, "tasks", task.id, "subtasks", s.id),
              { done: newDone }
            )
          )
        );
      }
    } catch (error) {
      onTaskPatch(task.id, { status: previousStatus });
      setSubtasks(previousSubtasks);
      console.error("Failed to update task status:", error);
    }
  }

  function deleteTask() {
    requestConfirm({
      title: `Delete "${task.title}"?`,
      message: "This task and its subtasks can't be recovered.",
      danger: true,
      onConfirm: async () => {
        await deleteDoc(doc(db, "events", eventId, "tasks", task.id));
        onChange();
      },
    });
  }

  async function addSubtask(e: React.FormEvent) {
    e.preventDefault();

    const title = newSubtask.trim();
    if (!title) return;

    // Clear the field immediately so typing never feels blocked by Firestore.
    setNewSubtask("");

    try {
      const created = await addDoc(
        collection(db, "events", eventId, "tasks", task.id, "subtasks"),
        {
          title,
          done: false,
          createdAt: Date.now(),
        }
      );

      setSubtasksLoaded(true);
      setSubtasks((prev) => [
        ...prev,
        { id: created.id, title, done: false, createdAt: Date.now() } as MatrixSubtask,
      ]);
    } catch (error) {
      // Restore the text if the write fails.
      setNewSubtask(title);
      console.error("Failed to add subtask:", error);
    }
  }

  async function syncParentStatus(nextList: MatrixSubtask[]) {
    if (nextList.length === 0) return;

    const shouldBeDone = nextList.every((s) => s.done);
    const nextStatus = shouldBeDone ? "done" : "todo";

    if (nextStatus !== task.status) {
      onTaskPatch(task.id, { status: nextStatus });

      try {
        await updateDoc(doc(db, "events", eventId, "tasks", task.id), {
          status: nextStatus,
        });
      } catch (error) {
        onTaskPatch(task.id, { status: task.status });
        console.error("Failed to sync parent task status:", error);
      }
    }
  }

  async function toggleSubtask(subtask: MatrixSubtask) {
    if (!canToggleStatus) return;

    const nextDone = !subtask.done;
    const nextList = subtasks.map((s) =>
      s.id === subtask.id ? { ...s, done: nextDone } : s
    );

    // Update locally first for instant feedback.
    setSubtasks(nextList);
    await syncParentStatus(nextList);

    try {
      await updateDoc(
        doc(db, "events", eventId, "tasks", task.id, "subtasks", subtask.id),
        { done: nextDone }
      );
    } catch (error) {
      setSubtasks(subtasks);
      // Parent status is reconciled on the next successful interaction.
      onTaskPatch(task.id, { status: task.status });
      console.error("Failed to update subtask:", error);
    }
  }

  function startEditSubtask(subtask: MatrixSubtask) {
    setEditingSubtaskId(subtask.id);
    setEditingSubtaskTitle(subtask.title);
  }

  async function saveSubtaskTitle(subtaskId: string) {
    const title = editingSubtaskTitle.trim();
    if (!title) return;

    const previous = subtasks.find((s) => s.id === subtaskId)?.title ?? "";
    setSubtasks((prev) =>
      prev.map((s) => (s.id === subtaskId ? { ...s, title } : s))
    );
    setEditingSubtaskId(null);

    try {
      await updateDoc(
        doc(db, "events", eventId, "tasks", task.id, "subtasks", subtaskId),
        { title }
      );
    } catch (error) {
      setSubtasks((prev) =>
        prev.map((s) => (s.id === subtaskId ? { ...s, title: previous } : s))
      );
      console.error("Failed to update subtask title:", error);
    }
  }

  async function deleteSubtask(subtaskId: string) {
    const previous = subtasks;
    const nextList = previous.filter((s) => s.id !== subtaskId);

    setSubtasks(nextList);
    await syncParentStatus(nextList);

    try {
      await deleteDoc(doc(db, "events", eventId, "tasks", task.id, "subtasks", subtaskId));
    } catch (error) {
      setSubtasks(previous);
      console.error("Failed to delete subtask:", error);
    }
  }

  async function approveTask() {
    await updateDoc(doc(db, "events", eventId, "tasks", task.id), {
      approvalStatus: "approved",
    });
    onChange();
  }

  function rejectTask() {
    requestConfirm({
      title: "Reject this task?",
      message: `"${task.title}" will be permanently removed.`,
      danger: true,
      onConfirm: async () => {
        await deleteDoc(doc(db, "events", eventId, "tasks", task.id));
        onChange();
      },
    });
  }

  const assigneeNames = task.assignees.map((id) => members[id]?.name).filter(Boolean);
  const doneSubtasks = subtasks.filter((s) => s.done).length;

  if (editing) {
    return (
      <TaskForm
        eventId={eventId}
        currentUser={currentUser}
        members={Object.values(members).filter((m) => m.active)}
        editingTask={task}
        onDone={() => {
          setEditing(false);
          onChange();
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }

  return (
    <div
      className={`group rounded-2xl border bg-white p-4 transition-colors ${
        isPending ? "border-amber-200" : "border-neutral-200"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <button
            type="button"
            role="checkbox"
            aria-checked={task.status === "done"}
            disabled={!canToggleStatus || isPending}
            onClick={toggleTaskStatus}
            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
              task.status === "done"
                ? "border-neutral-900 bg-neutral-900"
                : "border-neutral-300 hover:border-neutral-400"
            } ${!canToggleStatus || isPending ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
          >
            {task.status === "done" && (
              <Icon path={icons.check} className="h-3 w-3 text-white" />
            )}
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p
                className={`text-sm font-medium ${
                  task.status === "done"
                    ? "text-neutral-400 line-through"
                    : "text-neutral-900"
                }`}
              >
                {task.title}
              </p>
              {isPending && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                  <Icon path={icons.clock} className="h-3 w-3" />
                  Pending
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500">
              <span className="inline-flex items-center gap-1">
                <Icon path={icons.users} className="h-3 w-3" />
                {assigneeNames.length > 0 ? assigneeNames.join(", ") : "Unassigned"}
              </span>
              {task.dueDate && (
                <span className="inline-flex items-center gap-1">
                  <Icon path={icons.calendar} className="h-3 w-3" />
                  {task.dueDate}
                </span>
              )}
              {subtasksLoaded && subtasks.length > 0 && (
                <span>
                  {doneSubtasks}/{subtasks.length} subtasks
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {isPending && canManage && (
            <>
              <button
                onClick={approveTask}
                className="rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-neutral-800"
              >
                Approve
              </button>
              <button
                onClick={rejectTask}
                className="rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-600 transition hover:bg-neutral-50"
              >
                Reject
              </button>
            </>
          )}
          {!isPending && (
            <>
              <button
                onClick={toggleExpand}
                aria-label="Toggle subtasks"
                className="rounded-lg p-1.5 text-neutral-400 transition hover:bg-neutral-50 hover:text-neutral-700"
              >
                <Icon
                  path={icons.chevron}
                  className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`}
                />
              </button>
              {canEditTask && (
                <button
                  onClick={() => setEditing(true)}
                  aria-label="Edit task"
                  className="rounded-lg p-1.5 text-neutral-400 transition hover:bg-neutral-50 hover:text-neutral-700"
                >
                  <Icon path={icons.edit} className="h-4 w-4" />
                </button>
              )}
              {canManage && (
                <button
                  onClick={deleteTask}
                  aria-label="Delete task"
                  className="rounded-lg p-1.5 text-neutral-400 transition hover:bg-red-50 hover:text-red-600"
                >
                  <Icon path={icons.trash} className="h-4 w-4" />
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {expanded && !isPending && (
        <div className="mt-3 border-t border-neutral-100 pt-3 pl-8">
          {subtasks.length === 0 ? (
            <p className="text-xs text-neutral-400">No subtasks yet.</p>
          ) : (
            <ul className="space-y-2">
              {subtasks.map((s) => (
                <li key={s.id} className="flex items-center gap-2.5">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={s.done}
                    disabled={!canToggleStatus}
                    onClick={() => toggleSubtask(s)}
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition ${
                      s.done
                        ? "border-neutral-900 bg-neutral-900"
                        : "border-neutral-300 hover:border-neutral-400"
                    } ${!canToggleStatus ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
                  >
                    {s.done && <Icon path={icons.check} className="h-2.5 w-2.5 text-white" />}
                  </button>

                  {editingSubtaskId === s.id ? (
                    <>
                      <input
                        value={editingSubtaskTitle}
                        onChange={(e) => setEditingSubtaskTitle(e.target.value)}
                        className="min-w-0 flex-1 rounded-md border border-neutral-300 bg-white px-2.5 py-2 text-sm font-normal leading-5 text-neutral-900 caret-neutral-900 placeholder:text-neutral-400 focus:border-neutral-500 focus:outline-none focus:ring-2 focus:ring-neutral-200"
                        autoFocus
                      />
                      <button
                        onClick={() => saveSubtaskTitle(s.id)}
                        className="text-xs font-medium text-neutral-700 hover:underline"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingSubtaskId(null)}
                        className="text-xs text-neutral-400 hover:underline"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <span
                        className={`flex-1 text-xs ${
                          s.done ? "text-neutral-400 line-through" : "text-neutral-700"
                        }`}
                      >
                        {s.title}
                      </span>
                      {canToggleStatus && (
                        <div className="flex items-center gap-2 opacity-0 transition-opacity group-hover:opacity-100 sm:opacity-100">
                          <button
                            onClick={() => startEditSubtask(s)}
                            className="text-xs text-neutral-400 hover:text-neutral-700 hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => deleteSubtask(s.id)}
                            className="text-xs text-red-500 hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}

          {canToggleStatus && (
            <form onSubmit={addSubtask} className="mt-3 flex gap-2">
              <input
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                placeholder="Add subtask..."
                className="min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm font-normal leading-5 text-neutral-900 caret-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-100"
              />
              <button
                type="submit"
                className="rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-neutral-800"
              >
                Add
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}