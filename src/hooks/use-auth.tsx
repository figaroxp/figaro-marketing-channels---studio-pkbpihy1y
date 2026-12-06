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
 * Conferência da sessão guardada, UMA vez por carregamento do app.
 *
 * Precisa ser única: `authRefresh` gira o token no servidor, então dois
 * pedidos simultâneos com o mesmo token fazem o segundo falhar — e, como
 * falha limpa a sessão, isso deslogaria quem está entrando. `useAuth` é
 * chamado em vários pontos (App, StudioLayout, RequireAuth, RequireAdmin),
 * por isso a promessa fica no módulo, não no hook.
 */
let conferencia: Promise<void> | null = null

function conferirSessao(): Promise<void> {
  if (conferencia) return conferencia

  conferencia = (async () => {
    if (!pb.authStore.token) return

    try {
      await pb.collection('users').authRefresh()
    } catch (e: any) {
      const status = e?.status ?? e?.statusCode ?? 0

      // Só a resposta DO SERVIDOR diz que o token morreu. O acontece quando a
      // senha é trocada: o PocketBase gira o tokenKey e todo token antigo
      // deixa de valer. Sem limpar aqui, a pessoa fica "dentro" com sessão
      // morta e todas as listas voltam vazias com status 200 — o sintoma
      // exato de "não há registros".
      //
      // Sem status (queda de rede, servidor fora) NÃO se limpa nada: derrubar
      // a sessão por instabilidade momentânea seria pior que o bug original.
      if (status === 401 || status === 403 || status === 404) {
        pb.authStore.clear()
      }
    }
  })()

  return conferencia
}

/** Limpa a conferência (usado no login/logout, para valer no próximo acesso). */
function esquecerConferencia() {
  conferencia = null
}

/**
 * Sessão do PocketBase: usuário atual, login e logout. Não há cadastro
 * público: acessos são criados por convite (módulo Equipe).
 *
 * `verificando` fica true enquanto a sessão guardada está sendo conferida
 * contra o servidor; as rotas esperam por isso antes de decidir entre abrir
 * o painel e mandar para o login.
 */
export function useAuth() {
  const [user, setUser] = useState<StudioUser | null>(() => toStudioUser())
  const [verificando, setVerificando] = useState<boolean>(() => !!pb.authStore.token)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const unsub = pb.authStore.onChange(() => setUser(toStudioUser()))
    return unsub
  }, [])

  useEffect(() => {
    let ativo = true

    if (!pb.authStore.token) {
      setVerificando(false)
      return
    }

    conferirSessao().finally(() => {
      if (ativo) setVerificando(false)
    })

    return () => {
      ativo = false
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    setLoading(true)
    esquecerConferencia()
    try {
      await pb.collection('users').authWithPassword(email, password)
    } finally {
      setLoading(false)
    }
  }, [])

  const logout = useCallback(() => {
    esquecerConferencia()
    pb.authStore.clear()
  }, [])

  return { user, loading, login, logout, verificando }
}
