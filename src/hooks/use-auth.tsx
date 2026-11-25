import { useEffect, useState, useCallback } from 'react'
import pb from '@/lib/pocketbase/client'

export interface StudioUser {
  id: string
  email: string
  name: string
}

function toStudioUser(): StudioUser | null {
  const m = pb.authStore.model as unknown as { id?: string; email?: string; name?: string } | null
  if (!m || !pb.authStore.isValid) return null
  return { id: m.id ?? '', email: m.email ?? '', name: m.name ?? '' }
}

/** Sessão do PocketBase: usuário atual, login, cadastro e logout. */
export function useAuth() {
  const [user, setUser] = useState<StudioUser | null>(() => toStudioUser())
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const unsub = pb.authStore.onChange(() => setUser(toStudioUser()))
    return unsub
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    setLoading(true)
    try {
      await pb.collection('users').authWithPassword(email, password)
    } finally {
      setLoading(false)
    }
  }, [])

  const signup = useCallback(async (name: string, email: string, password: string) => {
    setLoading(true)
    try {
      await pb.collection('users').create({
        name,
        email,
        password,
        passwordConfirm: password,
      } as never)
      await pb.collection('users').authWithPassword(email, password)
    } finally {
      setLoading(false)
    }
  }, [])

  const logout = useCallback(() => {
    pb.authStore.clear()
  }, [])

  return { user, loading, login, signup, logout }
}
