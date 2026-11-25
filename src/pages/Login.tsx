import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

const logo = (
  <span className="text-3xl font-extrabold tracking-tight">
    <span className="text-red-600">F</span>
    <span className="text-foreground">igaro</span>
    <span className="ml-1 align-super text-sm font-bold text-red-600">XP</span>
  </span>
)

export default function LoginPage() {
  const { user, login, signup, loading } = useAuth()
  const navigate = useNavigate()

  const [loginEmail, setLoginEmail] = useState('')
  const [loginSenha, setLoginSenha] = useState('')
  const [nome, setNome] = useState('')
  const [cadEmail, setCadEmail] = useState('')
  const [cadSenha, setCadSenha] = useState('')
  const [erro, setErro] = useState('')

  if (user) return <Navigate to="/" replace />

  const onSubmitLogin = async (e: FormEvent) => {
    e.preventDefault()
    setErro('')
    try {
      await login(loginEmail, loginSenha)
      navigate('/', { replace: true })
    } catch (err) {
      setErro(getErrorMessage(err) || 'Não foi possível entrar. Verifique e-mail e senha.')
    }
  }

  const onSubmitCadastro = async (e: FormEvent) => {
    e.preventDefault()
    setErro('')
    try {
      await signup(nome, cadEmail, cadSenha)
      navigate('/', { replace: true })
    } catch (err) {
      setErro(getErrorMessage(err) || 'Não foi possível criar a conta.')
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-neutral-50 px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-1">
          {logo}
          <p className="text-sm text-muted-foreground">Central de Marketing · Studio de Canais</p>
        </div>

        <Card className="border-neutral-200 shadow-sm">
          <Tabs defaultValue="entrar">
            <CardHeader>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="entrar">Entrar</TabsTrigger>
                <TabsTrigger value="criar">Criar conta</TabsTrigger>
              </TabsList>
              <CardDescription className="sr-only">
                Acesse o Studio de Canais com e-mail e senha
              </CardDescription>
            </CardHeader>
            <CardContent>
              {erro && (
                <p
                  role="alert"
                  className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                >
                  {erro}
                </p>
              )}

              <TabsContent value="entrar">
                <form onSubmit={onSubmitLogin} className="space-y-4" noValidate>
                  <div className="space-y-2">
                    <Label htmlFor="login-email">E-mail</Label>
                    <Input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      placeholder="voce@figaroxp.com"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="login-senha">Senha</Label>
                    <Input
                      id="login-senha"
                      type="password"
                      autoComplete="current-password"
                      placeholder="Sua senha"
                      value={loginSenha}
                      onChange={(e) => setLoginSenha(e.target.value)}
                      required
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-red-600 text-white hover:bg-red-700"
                  >
                    {loading ? 'Entrando…' : 'Entrar'}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="criar">
                <form onSubmit={onSubmitCadastro} className="space-y-4" noValidate>
                  <div className="space-y-2">
                    <Label htmlFor="cad-nome">Nome</Label>
                    <Input
                      id="cad-nome"
                      type="text"
                      autoComplete="name"
                      placeholder="Seu nome"
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="cad-email">E-mail</Label>
                    <Input
                      id="cad-email"
                      type="email"
                      autoComplete="email"
                      placeholder="voce@figaroxp.com"
                      value={cadEmail}
                      onChange={(e) => setCadEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="cad-senha">Senha</Label>
                    <Input
                      id="cad-senha"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Mínimo de 8 caracteres"
                      value={cadSenha}
                      onChange={(e) => setCadSenha(e.target.value)}
                      required
                      minLength={8}
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-red-600 text-white hover:bg-red-700"
                  >
                    {loading ? 'Criando…' : 'Criar conta e entrar'}
                  </Button>
                </form>
              </TabsContent>
            </CardContent>
          </Tabs>
        </Card>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Acesso restrito à equipe da Central de Marketing. Todos os usuários têm o mesmo nível de
          acesso ao Studio.
        </p>
      </div>
    </div>
  )
}
