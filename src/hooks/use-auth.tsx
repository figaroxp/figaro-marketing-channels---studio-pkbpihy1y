import { useEffect, useState, useCallback } from 'react'
import pb from '@/lib/pocketbase/client'

export interface StudioUser {
  id: string
  email: string
  name: string
  role: string
  isAdmin: boolean
}

function toStudioUser(): StudioUser | null {
  const m = pb.authStore.model as unknown as {
    id?: string
    email?: string
    name?: string
    role?: string
  } | null
  if (!m || !pb.authStore.isValid) return null
  const role = m.role ?? ''
  return {
    id: m.id ?? '',
    email: m.email ?? '',
    name: m.name ?? '',
    role,
    isAdmin: role === 'admin',
  }
}

/**
 * Sessão do PocketBase: usuário atual, login e logout. Não há cadastro
 * público: acessos são criados por convite (módulo Equipe).
 *
 * VALIDAÇÃO DA SESSÃO NO INÍCIO (06/12/2026) — corrige um bug real:
 * o `isValid` do SDK só confere se o token está dentro do prazo, no
 * navegador. Se o token for recusado PELO SERVIDOR (o caso quando a senha
 * é trocada: o PocketBase gira o `tokenKey` e todo token antigo morre), a
 * pessoa continuava "dentro" — a barra lateral mostrava nome e e-mail — e
 * cada consulta voltava vazia, porque requisição sem auth válida não dá
 * erro: o PocketBase aplica a regra de leitura e devolve 200 com items: [].
 * Resultado: telas dizendo "nenhum registro" com o banco cheio.
 *
 * Agora, ao abrir o app, a sessão é conferida contra o servidor
 * (`authRefresh`). Se o servidor recusar, a sessão é limpa e a pessoa vai
 * para o login — em vez de ver dados vazios.
 */
export function useAuth() {
  const temToken = !!pb.authStore.token
  const [user, setUser] = useState<StudioUser | null>(() => toStudioUser())
  const [verificando, setVerificando] = useState<boolean>(temToken)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const unsub = pb.authStore.onChange(() => setUser(toStudioUser()))
    return unsub
  }, [])

  // Confere o token guardado contra o servidor, uma vez ao abrir.
  useEffect(() => {
    let ativo = true

    if (!pb.authStore.token) {
      setVerificando(false)
      return
    }

    ;(async () => {
      try {
        await pb.collection('users').authRefresh()
      } catch {
        // token recusado pelo servidor: limpa e manda para o login
        pb.authStore.clear()
      } finally {
        if (ativo) setVerificando(false)
      }
    })()

    return () => {
      ativo = false
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    setLoading(true)
    try {
      await pb.collection('users').authWithPassword(email, password)
    } finally {
      setLoading(false)
    }
  }, [])

  const logout = useCallback(() => {
    pb.authStore.clear()
  }, [])

  return { user, loading, login, logout, verificando }
}
