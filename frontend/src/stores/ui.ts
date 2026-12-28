import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface UiState {
  isSidebarCollapsed: boolean
  isTourOpen: boolean
  isSearchOpen: boolean
  toggleSidebar: () => void
  setTourOpen: (isOpen: boolean) => void
  setSearchOpen: (isOpen: boolean) => void
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      isSidebarCollapsed: false,
      isTourOpen: false,
      isSearchOpen: false,
      toggleSidebar: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
      setTourOpen: (isTourOpen) => set({ isTourOpen }),
      setSearchOpen: (isSearchOpen) => set({ isSearchOpen }),
    }),
    { name: 'codeweave-ui', partialize: ({ isSidebarCollapsed }) => ({ isSidebarCollapsed }) },
  ),
)
