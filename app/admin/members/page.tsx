"use client";

import { useEffect, useState } from "react";
import {
  collection,
  collectionGroup,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { MatrixUser, MatrixTask, UserRole } from "@/lib/types";
import {
  Plus,
  X,
  Pencil,
  Check,
  UserX,
  UserCheck,
  Trash2,
  AlertTriangle,
  Loader2,
  Users as UsersIcon,
} from "lucide-react";

interface AssignedTaskRef {
  eventId: string;
  taskId: string;
  taskTitle: string;
  currentAssignees: string[];
}

export default function MembersPage() {
  const [members, setMembers] = useState<MatrixUser[]>([]);
  const [loading, setLoading] = useState(true);

  // Add member form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("board");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Deactivation / reassignment flow
  const [deactivateTarget, setDeactivateTarget] = useState<MatrixUser | null>(
    null
  );
  const [tasksToReassign, setTasksToReassign] = useState<AssignedTaskRef[]>(
    []
  );
  const [reassignments, setReassignments] = useState<Record<string, string>>(
    {}
  );
  const [checkingTasks, setCheckingTasks] = useState(false);

  // Inline name editing
  const [editingNameId, setEditingNameId] = useState<string | null>(null);
  const [editingNameValue, setEditingNameValue] = useState("");

  async function loadMembers() {
    setLoading(true);
    const snap = await getDocs(collection(db, "users"));
    const list = snap.docs.map(
      (d) => ({ id: d.id, ...d.data() } as MatrixUser)
    );
    list.sort((a, b) => a.name.localeCompare(b.name));
    setMembers(list);
    setLoading(false);
  }

  useEffect(() => {
    loadMembers();
  }, []);

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!newName.trim() || !newEmail.trim()) {
      setFormError("Name and email are required.");
      return;
    }

    setSaving(true);

    const emailId = newEmail.trim().toLowerCase();

    const existingDoc = await getDoc(doc(db, "users", emailId));
    if (existingDoc.exists()) {
      setFormError("A member with this email already exists.");
      setSaving(false);
      return;
    }

    await setDoc(doc(db, "users", emailId), {
      name: newName.trim(),
      email: emailId,
      role: newRole,
      active: true,
      createdAt: Date.now(),
    });

    setNewName("");
    setNewEmail("");
    setNewRole("board");
    setShowAddForm(false);
    setSaving(false);
    loadMembers();
  }

  async function handleRoleChange(member: MatrixUser, role: UserRole) {
    await updateDoc(doc(db, "users", member.id), { role });
    loadMembers();
  }

  function startEditName(member: MatrixUser) {
    setEditingNameId(member.id);
    setEditingNameValue(member.name);
  }

  async function saveNameEdit(member: MatrixUser) {
    if (!editingNameValue.trim()) return;
    await updateDoc(doc(db, "users", member.id), {
      name: editingNameValue.trim(),
    });
    setEditingNameId(null);
    loadMembers();
  }

  async function startDeactivate(member: MatrixUser) {
    setCheckingTasks(true);
    setDeactivateTarget(member);
    setTasksToReassign([]);
    setReassignments({});

    const assignedSnap = await getDocs(
      query(
        collectionGroup(db, "tasks"),
        where("assignees", "array-contains", member.id),
        where("status", "==", "todo")
      )
    );

    const refs: AssignedTaskRef[] = assignedSnap.docs.map((d) => {
      const data = d.data() as MatrixTask;
      const eventId = d.ref.parent.parent?.id ?? "";
      return {
        eventId,
        taskId: d.id,
        taskTitle: data.title,
        currentAssignees: data.assignees ?? [],
      };
    });

    setTasksToReassign(refs);
    setCheckingTasks(false);
  }

  async function confirmDeactivate() {
    if (!deactivateTarget) return;

    const missing = tasksToReassign.some((t) => !reassignments[t.taskId]);
    if (missing) return;

    setSaving(true);

    for (const t of tasksToReassign) {
      const taskRef = doc(db, "events", t.eventId, "tasks", t.taskId);
      const replacementId = reassignments[t.taskId];

      const updatedAssignees = t.currentAssignees
        .filter((id) => id !== deactivateTarget.id)
        .concat(replacementId);

      await updateDoc(taskRef, { assignees: updatedAssignees });
    }

    await updateDoc(doc(db, "users", deactivateTarget.id), {
      active: false,
    });

    setDeactivateTarget(null);
    setTasksToReassign([]);
    setReassignments({});
    setSaving(false);
    loadMembers();
  }

  async function handleReactivate(member: MatrixUser) {
    await updateDoc(doc(db, "users", member.id), { active: true });
    loadMembers();
  }

  async function handleHardRemove(member: MatrixUser) {
    const assignedSnap = await getDocs(
      query(
        collectionGroup(db, "tasks"),
        where("assignees", "array-contains", member.id)
      )
    );

    if (!assignedSnap.empty) {
      alert(
        "This member still has task history and can't be permanently removed. Deactivate them instead."
      );
      return;
    }

    if (!confirm(`Permanently remove ${member.name}? This can't be undone.`)) {
      return;
    }

    await deleteDoc(doc(db, "users", member.id));
    loadMembers();
  }

  const activeMembersForReassignment = members.filter(
    (m) => m.active && m.id !== deactivateTarget?.id
  );

  const roleLabel: Record<UserRole, string> = {
    admin: "Admin",
    head: "Head",
    board: "Board Member",
  };

  return (
    <div>
      <style>{`
        @keyframes matrix-fade-up {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .matrix-animate-in {
          animation: matrix-fade-up 0.4s cubic-bezier(0.16, 1, 0.3, 1) backwards;
        }
        @keyframes matrix-scale-in {
          from { opacity: 0; transform: scale(0.97) translateY(4px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        .matrix-modal-in {
          animation: matrix-scale-in 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes matrix-slide-down {
          from { opacity: 0; max-height: 0; transform: translateY(-6px); }
          to { opacity: 1; max-height: 400px; transform: translateY(0); }
        }
        .matrix-slide-in {
          animation: matrix-slide-down 0.3s cubic-bezier(0.16, 1, 0.3, 1);
          overflow: hidden;
        }
      `}</style>

      {/* Header */}
      <div
        className="matrix-animate-in flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        style={{ animationDelay: "0ms" }}
      >
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
            Members
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            Add members and manage their roles.
          </p>
        </div>
        <button
          onClick={() => setShowAddForm((s) => !s)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-neutral-800 active:scale-[0.98]"
        >
          {showAddForm ? (
            <>
              <X className="h-4 w-4" strokeWidth={2.25} />
              Cancel
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" strokeWidth={2.25} />
              Add Member
            </>
          )}
        </button>
      </div>

      {/* Add member panel */}
      {showAddForm && (
        <div className="matrix-slide-in mt-4">
          <form
            onSubmit={handleAddMember}
            className="rounded-2xl border border-neutral-200/70 bg-white p-5"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="text-xs font-medium text-neutral-500">
                  Name
                </label>
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm text-neutral-900 outline-none transition focus:border-neutral-400 focus:ring-4 focus:ring-neutral-100"
                  placeholder="Full name"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-neutral-500">
                  Email
                </label>
                <input
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  type="email"
                  className="mt-1.5 w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm text-neutral-900 outline-none transition focus:border-neutral-400 focus:ring-4 focus:ring-neutral-100"
                  placeholder="name@gmail.com"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-neutral-500">
                  Role
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="mt-1.5 w-full appearance-none rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 outline-none transition focus:border-neutral-400 focus:ring-4 focus:ring-neutral-100"
                >
                  <option value="board">Board Member</option>
                  <option value="head">Head</option>
                </select>
              </div>
            </div>

            {formError && (
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
                <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={2} />
                {formError}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {saving ? "Adding..." : "Add Member"}
            </button>
          </form>
        </div>
      )}

      {/* Members list */}
      <div
        className="matrix-animate-in mt-6"
        style={{ animationDelay: "80ms" }}
      >
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-xl border border-neutral-200/70 bg-white"
              />
            ))}
          </div>
        ) : members.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 bg-white px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-neutral-50">
              <UsersIcon className="h-5 w-5 text-neutral-400" strokeWidth={1.8} />
            </div>
            <p className="mt-3 text-sm font-medium text-neutral-600">
              No members yet
            </p>
            <p className="mt-1 text-sm text-neutral-400">
              Add your first member to get started.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-hidden rounded-2xl border border-neutral-200/70 bg-white sm:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-neutral-200/70 bg-neutral-50/60 text-neutral-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Name</th>
                    <th className="px-5 py-3 font-medium">Email</th>
                    <th className="px-5 py-3 font-medium">Role</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((member) => (
                    <tr
                      key={member.id}
                      className="border-b border-neutral-100 last:border-0 hover:bg-neutral-50/50"
                    >
                      <td className="px-5 py-3.5 font-medium text-neutral-900">
                        {editingNameId === member.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              value={editingNameValue}
                              onChange={(e) =>
                                setEditingNameValue(e.target.value)
                              }
                              className="w-36 rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs outline-none focus:border-neutral-500"
                              autoFocus
                            />
                            <button
                              onClick={() => saveNameEdit(member)}
                              className="flex h-6 w-6 items-center justify-center rounded-md bg-neutral-900 text-white hover:bg-neutral-800"
                              aria-label="Save"
                            >
                              <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                            </button>
                            <button
                              onClick={() => setEditingNameId(null)}
                              className="flex h-6 w-6 items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600"
                              aria-label="Cancel"
                            >
                              <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                            </button>
                          </div>
                        ) : (
                          <div className="group flex items-center gap-2">
                            <span>{member.name}</span>
                            <button
                              onClick={() => startEditName(member)}
                              className="opacity-0 transition-opacity group-hover:opacity-100"
                              aria-label="Edit name"
                            >
                              <Pencil
                                className="h-3.5 w-3.5 text-neutral-400 hover:text-neutral-700"
                                strokeWidth={2}
                              />
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-neutral-500">
                        {member.email}
                      </td>
                      <td className="px-5 py-3.5">
                        {member.role === "admin" ? (
                          <span className="text-neutral-500">Admin</span>
                        ) : (
                          <select
                            value={member.role}
                            onChange={(e) =>
                              handleRoleChange(
                                member,
                                e.target.value as UserRole
                              )
                            }
                            className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-700 outline-none transition focus:border-neutral-400"
                          >
                            <option value="board">Board Member</option>
                            <option value="head">Head</option>
                          </select>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                            member.active
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-neutral-100 text-neutral-500"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              member.active ? "bg-emerald-500" : "bg-neutral-400"
                            }`}
                          />
                          {member.active ? "Active" : "Deactivated"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        {member.role === "admin" ? (
                          <span className="text-xs text-neutral-300">—</span>
                        ) : member.active ? (
                          <button
                            onClick={() => startDeactivate(member)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/60 px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-100/70"
                          >
                            <UserX className="h-3.5 w-3.5" strokeWidth={2} />
                            Deactivate
                          </button>
                        ) : (
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleReactivate(member)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-600 transition hover:bg-neutral-50"
                            >
                              <UserCheck className="h-3.5 w-3.5" strokeWidth={2} />
                              Reactivate
                            </button>
                            <button
                              onClick={() => handleHardRemove(member)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/60 px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-100/70"
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                              Remove
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile card list */}
            <div className="space-y-3 sm:hidden">
              {members.map((member) => (
                <div
                  key={member.id}
                  className="rounded-2xl border border-neutral-200/70 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      {editingNameId === member.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            value={editingNameValue}
                            onChange={(e) =>
                              setEditingNameValue(e.target.value)
                            }
                            className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-sm outline-none focus:border-neutral-500"
                            autoFocus
                          />
                          <button
                            onClick={() => saveNameEdit(member)}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-neutral-900 text-white"
                            aria-label="Save"
                          >
                            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                          </button>
                          <button
                            onClick={() => setEditingNameId(null)}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-neutral-400"
                            aria-label="Cancel"
                          >
                            <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <p className="truncate font-medium text-neutral-900">
                            {member.name}
                          </p>
                          <button
                            onClick={() => startEditName(member)}
                            aria-label="Edit name"
                          >
                            <Pencil
                              className="h-3.5 w-3.5 shrink-0 text-neutral-400"
                              strokeWidth={2}
                            />
                          </button>
                        </div>
                      )}
                      <p className="mt-0.5 truncate text-xs text-neutral-400">
                        {member.email}
                      </p>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                        member.active
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-neutral-100 text-neutral-500"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          member.active ? "bg-emerald-500" : "bg-neutral-400"
                        }`}
                      />
                      {member.active ? "Active" : "Off"}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-neutral-100 pt-3">
                    {member.role === "admin" ? (
                      <span className="text-xs font-medium text-neutral-500">
                        Admin
                      </span>
                    ) : (
                      <select
                        value={member.role}
                        onChange={(e) =>
                          handleRoleChange(member, e.target.value as UserRole)
                        }
                        className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-700 outline-none"
                      >
                        <option value="board">Board Member</option>
                        <option value="head">Head</option>
                      </select>
                    )}

                    {member.role !== "admin" &&
                      (member.active ? (
                        <button
                          onClick={() => startDeactivate(member)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/60 px-2.5 py-1.5 text-xs font-medium text-red-600"
                        >
                          <UserX className="h-3.5 w-3.5" strokeWidth={2} />
                          Deactivate
                        </button>
                      ) : (
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleReactivate(member)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600"
                            aria-label="Reactivate"
                          >
                            <UserCheck className="h-3.5 w-3.5" strokeWidth={2} />
                          </button>
                          <button
                            onClick={() => handleHardRemove(member)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50/60 text-red-600"
                            aria-label="Remove"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                          </button>
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Deactivation modal with forced reassignment */}
      {deactivateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 px-4 backdrop-blur-sm">
          <div className="matrix-modal-in w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50">
                <UserX className="h-5 w-5 text-red-500" strokeWidth={2} />
              </div>
              <div>
                <h3 className="text-base font-semibold text-neutral-900">
                  Deactivate {deactivateTarget.name}
                </h3>
                <p className="mt-0.5 text-sm text-neutral-500">
                  {checkingTasks
                    ? "Checking assigned tasks..."
                    : tasksToReassign.length === 0
                    ? "No open tasks assigned. Safe to deactivate."
                    : `Reassign ${tasksToReassign.length} open task${
                        tasksToReassign.length > 1 ? "s" : ""
                      } before continuing.`}
                </p>
              </div>
            </div>

            {checkingTasks ? (
              <div className="mt-5 flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-neutral-300" />
              </div>
            ) : (
              tasksToReassign.length > 0 && (
                <div className="mt-5 max-h-72 space-y-2 overflow-y-auto pr-1">
                  {tasksToReassign.map((t) => (
                    <div
                      key={t.taskId}
                      className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200/70 bg-neutral-50/50 p-3"
                    >
                      <span className="min-w-0 flex-1 truncate text-sm text-neutral-800">
                        {t.taskTitle}
                      </span>
                      <select
                        value={reassignments[t.taskId] ?? ""}
                        onChange={(e) =>
                          setReassignments((prev) => ({
                            ...prev,
                            [t.taskId]: e.target.value,
                          }))
                        }
                        className={`shrink-0 rounded-lg border bg-white px-2.5 py-1.5 text-xs outline-none transition ${
                          reassignments[t.taskId]
                            ? "border-neutral-300 text-neutral-800"
                            : "border-red-200 text-red-500"
                        }`}
                      >
                        <option value="">Reassign to...</option>
                        {activeMembersForReassignment.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )
            )}

            <div className="mt-6 flex justify-end gap-2.5 border-t border-neutral-100 pt-5">
              <button
                onClick={() => setDeactivateTarget(null)}
                className="rounded-xl border border-neutral-200 px-4 py-2.5 text-sm font-medium text-neutral-600 transition hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeactivate}
                disabled={
                  saving ||
                  checkingTasks ||
                  tasksToReassign.some((t) => !reassignments[t.taskId])
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {saving ? "Deactivating..." : "Confirm Deactivate"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}