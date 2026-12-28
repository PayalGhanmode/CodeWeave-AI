import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface UiState {
  isSidebarCollapsed: boolean
  isGuideHidden: boolean
  toggleSidebar: () => void
  setGuideHidden: (isHidden: boolean) => void
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      isSidebarCollapsed: false,
      isGuideHidden: false,
      toggleSidebar: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
      setGuideHidden: (isGuideHidden) => set({ isGuideHidden }),
    }),
    { name: 'codeweave-ui' },
  ),
)
