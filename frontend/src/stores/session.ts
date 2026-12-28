import { create } from 'zustand'
import type { User } from '@/types/api'

type Status = 'loading' | 'signed-in' | 'signed-out' | 'unreachable'

interface SessionState {
  status: Status
  user: User | null
  /** Kept in memory only, so it is never readable from browser storage. */
  accessToken: string | null
  signedIn: (accessToken: string, user: User) => void
  signedOut: () => void
  setUser: (user: User) => void
}

export const useSession = create<SessionState>()((set) => ({
  status: 'loading',
  user: null,
  accessToken: null,
  signedIn: (accessToken, user) => set({ status: 'signed-in', accessToken, user }),
  signedOut: () => set({ status: 'signed-out', accessToken: null, user: null }),
  setUser: (user) => set({ user }),
}))
