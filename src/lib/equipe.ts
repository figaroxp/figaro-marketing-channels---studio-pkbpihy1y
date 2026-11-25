import pb from '@/lib/pocketbase/client'

export type Perfil = 'admin' | 'membro'

export interface UsuarioEquipe {
  id: string
  email: string
  name: string
  perfil: Perfil
  desativado: boolean
  created: string
}

export interface NovoAcesso {
  nome: string
  email: string
  senha: string
  perfil: Perfil
}

/** Lista as contas do Studio. A regra da coleção só devolve a lista inteira para admins. */
export async function listarUsuarios(): Promise<UsuarioEquipe[]> {
  const itens = await pb.collection('users').getFullList({ sort: 'created' })
  return itens.map((r) => ({
    id: r.id,
    email: String(r.email ?? ''),
    name: String(r.name ?? ''),
    perfil: r.role === 'admin' ? 'admin' : 'membro',
    desativado: Boolean(r.desativado),
    created: String(r.created ?? ''),
  }))
}

/** Cria um acesso por convite com senha inicial definida pelo admin. */
export function criarAcesso(dados: NovoAcesso) {
  return pb.collection('users').create({
    name: dados.nome,
    email: dados.email,
    password: dados.senha,
    passwordConfirm: dados.senha,
    role: dados.perfil,
    desativado: false,
  })
}

export function definirDesativado(id: string, desativado: boolean) {
  return pb.collection('users').update(id, { desativado })
}

export async function removerAcesso(id: string): Promise<void> {
  await pb.collection('users').delete(id)
}
