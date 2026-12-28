import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface UiState {
  isSidebarCollapsed: boolean
  isGuideHidden: boolean
  isSearchOpen: boolean
  toggleSidebar: () => void
  setGuideHidden: (isHidden: boolean) => void
  setSearchOpen: (isOpen: boolean) => void
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      isSidebarCollapsed: false,
      isGuideHidden: false,
      isSearchOpen: false,
      toggleSidebar: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
      setGuideHidden: (isGuideHidden) => set({ isGuideHidden }),
      setSearchOpen: (isSearchOpen) => set({ isSearchOpen }),
    }),
    { name: 'codeweave-ui', partialize: ({ isSidebarCollapsed, isGuideHidden }) => ({ isSidebarCollapsed, isGuideHidden }) },
  ),
)
