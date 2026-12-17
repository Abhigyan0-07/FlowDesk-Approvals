import { z } from "zod";
export const roles = z.enum(["CREATOR", "REVIEWER"]);
export const statuses = z.enum([
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
]);
export type Role = z.infer<typeof roles>;
export type Status = z.infer<typeof statuses>;
export type Profile = { id: string; role: Role; full_name: string };
export type Ticket = {
  id: string;
  title: string;
  description: string;
  status: Status;
  created_by: string;
  created_at: string;
  updated_at: string;
  version: number;
  author: string;
};
export type EventRow = {
  id: string;
  new_status: Status;
  changed_at: string;
  comment: string | null;
  actor: string;
};
export const draft = z.strictObject({
  title: z.string().trim().min(1).max(150),
  description: z.string().trim().min(1).max(5000),
});
export const actions = {
  SUBMITTED: "Submit",
  CANCELLED: "Cancel request",
  APPROVED: "Approve",
  REJECTED: "Reject",
};
const rules: Record<Role, Partial<Record<Status, (keyof typeof actions)[]>>> = {
  CREATOR: { DRAFT: ["SUBMITTED", "CANCELLED"], SUBMITTED: ["CANCELLED"] },
  REVIEWER: { SUBMITTED: ["APPROVED", "REJECTED"] },
};
export function available(role: Role, status: Status) {
  return rules[role][status] ?? [];
}
export class WorkflowError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export function validateTransition(from: Status, to: Status, role: Role) {
  if (!Object.values(rules[role]).some((list) => list.some((s) => s === to)))
    throw new WorkflowError(
      403,
      "FORBIDDEN",
      "Your role cannot perform this action.",
    );
  if (!available(role, from).some((s) => s === to))
    throw new WorkflowError(
      409,
      "INVALID_TRANSITION",
      "This action is unavailable for the current status. Refresh and try again.",
    );
}
