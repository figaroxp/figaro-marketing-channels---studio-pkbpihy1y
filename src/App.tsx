/* Main App Component - Handles routing (using react-router-dom), query client and other providers - use this file to add all routes */
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import ErrorBoundary from '@/components/ErrorBoundary'
import { useAuth } from '@/hooks/use-auth'
import type { ReactNode } from 'react'
import Dashboard from './pages/Dashboard'
import NotFound from './pages/NotFound'
import LoginPage from './pages/Login'
import StudioLayout from './components/StudioLayout'
import Canais from './pages/Canais'
import Decisoes from './pages/Decisoes'
import Pautas from './pages/Pautas'
import Artigos from './pages/Artigos'
import Traducoes from './pages/Traducoes'
import AuditoriaSEO from './pages/AuditoriaSEO'
import Midias from './pages/Midias'
import Glossario from './pages/Glossario'
import Fontes from './pages/Fontes'
import ProntidaoCore from './pages/ProntidaoCore'
import Metricas from './pages/Metricas'
import Calendario from './pages/Calendario'
import Equipe from './pages/Equipe'
import Materiais from './pages/Materiais'
import Pecas from './pages/Pecas'
import Experiencias from './pages/Experiencias'
import Ofertas from './pages/Ofertas'
import Categorias from './pages/Categorias'
import Ctas from './pages/Ctas'
import Autores from './pages/Autores'
import Formatos from './pages/Formatos'
import Links from './pages/Links'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
})

/** Enquanto a sessão guardada é conferida contra o servidor. */
function TelaVerificando() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-neutral-50">
      <p className="text-sm text-muted-foreground">Verificando a sessão…</p>
    </div>
  )
}

// Todas as rotas do Studio ficam atrás do login: sem sessão válida, qualquer
// caminho cai na tela de autenticação (a rota / nunca abre sem sessão).
//
// A espera por `verificando` não é cosmética: o token guardado pode ser
// recusado pelo servidor (acontece quando a senha é trocada, porque o
// PocketBase gira o tokenKey). Sem conferir, a pessoa fica "dentro" com uma
// sessão morta e todas as listas voltam vazias — sem erro nenhum na tela.
function RequireAuth({ children }: { children: ReactNode }) {
  const { user, verificando } = useAuth()
  if (verificando) return <TelaVerificando />
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

// Módulo Equipe: só perfil admin entra; os demais voltam ao painel.
function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, verificando } = useAuth()
  if (verificando) return <TelaVerificando />
  if (!user?.isAdmin) return <Navigate to="/" replace />
  return <>{children}</>
}

function RotasStudio() {
  const { user, verificando } = useAuth()
  return (
    <Routes>
      <Route
        path="/login"
        element={
          verificando ? <TelaVerificando /> : user ? <Navigate to="/" replace /> : <LoginPage />
        }
      />
      <Route
        element={
          <RequireAuth>
            <StudioLayout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<Dashboard />} />
        <Route path="/canais" element={<Canais />} />
        <Route path="/decisoes" element={<Decisoes />} />
        <Route path="/pautas" element={<Pautas />} />
        <Route path="/artigos" element={<Artigos />} />
        <Route path="/ctas" element={<Ctas />} />
        <Route path="/autores" element={<Autores />} />
        <Route path="/formatos" element={<Formatos />} />
        <Route path="/links" element={<Links />} />
        <Route path="/traducoes" element={<Traducoes />} />
        <Route path="/auditoria-seo" element={<AuditoriaSEO />} />
        <Route path="/midias" element={<Midias />} />
        <Route path="/glossario" element={<Glossario />} />
        <Route path="/fontes" element={<Fontes />} />
        <Route path="/prontidao-core" element={<ProntidaoCore />} />
        <Route path="/metricas" element={<Metricas />} />
        <Route path="/calendario" element={<Calendario />} />
        <Route path="/pecas" element={<Pecas />} />
        <Route path="/experiencias" element={<Experiencias />} />
        <Route path="/ofertas" element={<Ofertas />} />
        <Route path="/materiais" element={<Materiais />} />
        <Route path="/categorias" element={<Categorias />} />
        <Route
          path="/equipe"
          element={
            <RequireAdmin>
              <Equipe />
            </RequireAdmin>
          }
        />
      </Route>
      <Route path="*" element={user ? <NotFound /> : <Navigate to="/login" replace />} />
    </Routes>
  )
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ErrorBoundary>
      <BrowserRouter>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <RotasStudio />
        </TooltipProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </QueryClientProvider>
)

export default App
