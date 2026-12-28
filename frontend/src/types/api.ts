export type Role = 'owner' | 'admin' | 'member' | 'viewer'

export interface User {
  id: string
  email: string
  name: string
  created_at: string
}

export interface Organization {
  id: string
  name: string
  slug: string
  role: Role
}

export interface Member {
  id: string
  user_id: string
  name: string
  email: string
  role: Role
  created_at: string
}

export interface Page<T> {
  next: string | null
  previous: string | null
  results: T[]
}
