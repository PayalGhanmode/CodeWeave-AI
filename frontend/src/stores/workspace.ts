import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface WorkspaceState {
  organizationId: string | null
  select: (organizationId: string) => void
}

/** Remembers the chosen organization. The API still checks access on every request. */
export const useWorkspace = create<WorkspaceState>()(
  persist(
    (set) => ({
      organizationId: null,
      select: (organizationId) => set({ organizationId }),
    }),
    { name: 'codeweave-workspace' },
  ),
)
