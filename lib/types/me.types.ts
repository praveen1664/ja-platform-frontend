/** Admin capability tier returned by GET /api/v1/me (backend-owned). */
export type AdminTier = "none" | "read" | "full";

/** Resolved caller identity from GET /api/v1/me. */
export interface MeResponse {
  email: string;
  groups: string[];
  adminTier: AdminTier;
}
