export type UserRole = "admin" | "head" | "board";

export interface MatrixUser {
  id: string; // Firestore doc id — same as the member's email address
  email: string;
  name: string;
  role: UserRole;
  active: boolean; // soft-delete flag
  createdAt: number;
}

export type EventStatus = "active" | "completed";

export interface MatrixEvent {
  id: string;
  title: string;
  description: string;
  date: string; // ISO date string
  category?: string;
  status: EventStatus;
  createdBy: string; // userId
  createdAt: number;
}

export type TaskStatus = "todo" | "done";
export type TaskApprovalStatus = "approved" | "pending";

export interface MatrixTask {
  id: string;
  title: string;
  description?: string;
  assignees: string[]; // userIds
  status: TaskStatus;
  approvalStatus: TaskApprovalStatus;
  createdBy: string; // userId
  dueDate?: string;
  priority?: "low" | "medium" | "high";
  createdAt: number;
}

export interface MatrixSubtask {
  id: string;
  title: string;
  done: boolean;
  createdAt: number;
}