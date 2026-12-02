import type { Role } from "@/db/schema";

export const ROLES: Role[] = ["admin", "member", "viewer"];
export const canEdit = (role: Role) => role === "admin" || role === "member";
