import type { Locale } from "@aegis/shared";
/** Next.js dashboard arrives Phase 8; Phase 1 keeps the shared-type contract it will consume. */
export interface DashboardShell { locale: Locale; pages: readonly string[] }
export const shell: DashboardShell = { locale: "id", pages: ["overview", "ai-assistant", "approval-center", "audit-logs", "settings"] };
