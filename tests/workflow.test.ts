import { test, expect } from "vitest";
import {
  roles,
  statuses,
  validateTransition,
  draft,
  WorkflowError,
} from "../src/domain/workflow";
const valid = [
  "CREATOR DRAFT SUBMITTED",
  "CREATOR DRAFT CANCELLED",
  "CREATOR SUBMITTED CANCELLED",
  "REVIEWER SUBMITTED APPROVED",
  "REVIEWER SUBMITTED REJECTED",
];
for (const role of roles.options)
  for (const from of statuses.options)
    for (const to of statuses.options) {
      const name = [role, from, to].join(" ");
      test(name, () => {
        const act = () => validateTransition(from, to, role);
        if (valid.includes(name)) expect(act).not.toThrow();
        else expect(act).toThrow(WorkflowError);
      });
    }
test("reject invalid drafts and identity injection", () => {
  for (const data of [
    { title: " " },
    { description: " " },
    { title: "a".repeat(151) },
    { role: "CREATOR" },
    { status: "DRAFT" },
    { created_by: "me" },
  ])
    expect(
      draft.safeParse({ title: "x", description: "y", ...data }).success,
    ).toBe(false);
});
