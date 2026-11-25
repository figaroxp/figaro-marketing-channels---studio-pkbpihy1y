import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LOGO_FUNDO_CLARO } from '@/lib/branding'

export default function LoginPage() {
  const { user, login, loading } = useAuth()
  const navigate = useNavigate()

  const [loginEmail, setLoginEmail] = useState('')
  const [loginSenha, setLoginSenha] = useState('')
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

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-neutral-50 px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-2">
          <img
            src={LOGO_FUNDO_CLARO}
            alt="Figaro XP"
            className="h-16 w-auto"
            width={450}
            height={120}
          />
          <p className="text-sm text-muted-foreground">Central de Marketing · Studio de Canais</p>
        </div>

        <Card className="border-neutral-200 shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl">Entrar</CardTitle>
            <CardDescription>
              Acesso por convite. Use o e-mail e a senha que a equipe cadastrou para você.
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
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Acesso restrito à equipe da Central de Marketing. Não há cadastro público: peça o acesso a
          um administrador do Studio.
        </p>
      </div>
    </div>
  )
}
