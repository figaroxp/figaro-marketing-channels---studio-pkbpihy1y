import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuth } from '@/hooks/use-auth'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import {
  criarAcesso,
  definirDesativado,
  listarUsuarios,
  removerAcesso,
  type Perfil,
} from '@/lib/equipe'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const CHAVE = ['equipe', 'usuarios'] as const

export default function Equipe() {
  const { user } = useAuth()
  const qc = useQueryClient()

  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [perfil, setPerfil] = useState<Perfil>('membro')

  const usuarios = useQuery({ queryKey: CHAVE, queryFn: listarUsuarios })

  const atualizar = () => qc.invalidateQueries({ queryKey: CHAVE })

  const convidar = useMutation({
    mutationFn: () => criarAcesso({ nome, email, senha, perfil }),
    onSuccess: () => {
      toast.success('Acesso criado. Envie a senha inicial ao novo usuário por um canal seguro.')
      setNome('')
      setEmail('')
      setSenha('')
      setPerfil('membro')
      atualizar()
    },
    onError: (err) => toast.error(getErrorMessage(err) || 'Não foi possível criar o acesso.'),
  })

  const alternarAtivo = useMutation({
    mutationFn: ({ id, desativado }: { id: string; desativado: boolean }) =>
      definirDesativado(id, desativado),
    onSuccess: (_, v) => {
      toast.success(v.desativado ? 'Acesso desativado.' : 'Acesso reativado.')
      atualizar()
    },
    onError: (err) => toast.error(getErrorMessage(err) || 'Não foi possível alterar o acesso.'),
  })

  const remover = useMutation({
    mutationFn: (id: string) => removerAcesso(id),
    onSuccess: () => {
      toast.success('Acesso removido.')
      atualizar()
    },
    onError: (err) => toast.error(getErrorMessage(err) || 'Não foi possível remover o acesso.'),
  })

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    convidar.mutate()
  }

  const confirmarRemocao = (id: string, emailUsuario: string) => {
    if (window.confirm(`Remover o acesso de ${emailUsuario}? Esta ação não pode ser desfeita.`)) {
      remover.mutate(id)
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-6 md:p-8">
      <header>
        <h1 className="text-2xl font-semibold text-neutral-900">Equipe</h1>
        <p className="text-sm text-neutral-500">
          Crie acessos por convite e gerencie quem entra no Studio de Canais.
        </p>
      </header>

      <Card className="border-neutral-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">Novo acesso</CardTitle>
          <CardDescription>
            Defina a senha inicial. O novo usuário poderá trocá-la depois.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2" noValidate>
            <div className="space-y-2">
              <Label htmlFor="eq-nome">Nome</Label>
              <Input
                id="eq-nome"
                type="text"
                autoComplete="off"
                placeholder="Nome da pessoa"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="eq-email">E-mail</Label>
              <Input
                id="eq-email"
                type="email"
                autoComplete="off"
                placeholder="pessoa@figaroxp.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="eq-senha">Senha inicial</Label>
              <Input
                id="eq-senha"
                type="password"
                autoComplete="new-password"
                placeholder="Mínimo de 8 caracteres"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                minLength={8}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="eq-perfil">Perfil</Label>
              <select
                id="eq-perfil"
                value={perfil}
                onChange={(e) => setPerfil(e.target.value as Perfil)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
              >
                <option value="membro">Membro</option>
                <option value="admin">Admin (gerencia a equipe)</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <Button
                type="submit"
                disabled={convidar.isPending}
                className="bg-red-600 text-white hover:bg-red-700"
              >
                {convidar.isPending ? 'Criando…' : 'Criar acesso'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="border-neutral-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">Usuários do Studio</CardTitle>
        </CardHeader>
        <CardContent>
          {usuarios.isError && (
            <p role="alert" className="text-sm text-red-700">
              Não foi possível carregar a lista de usuários.
            </p>
          )}
          {usuarios.data && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Perfil</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead>
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {usuarios.data.map((u) => {
                  const eu = u.id === user?.id
                  return (
                    <TableRow key={u.id}>
                      <TableCell>{u.name || '—'}</TableCell>
                      <TableCell>{u.email}</TableCell>
                      <TableCell>
                        <Badge variant={u.perfil === 'admin' ? 'default' : 'secondary'}>
                          {u.perfil === 'admin' ? 'Admin' : 'Membro'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {u.desativado ? 'Desativado' : 'Ativo'}
                        {eu && <span className="ml-2 text-xs text-neutral-500">(você)</span>}
                      </TableCell>
                      <TableCell className="space-x-2 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={eu || alternarAtivo.isPending}
                          onClick={() =>
                            alternarAtivo.mutate({ id: u.id, desativado: !u.desativado })
                          }
                        >
                          {u.desativado ? 'Reativar' : 'Desativar'}
                          <span className="sr-only"> o acesso de {u.email}</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                          disabled={eu || remover.isPending}
                          onClick={() => confirmarRemocao(u.id, u.email)}
                        >
                          Remover
                          <span className="sr-only"> o acesso de {u.email}</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </main>
  )
}
