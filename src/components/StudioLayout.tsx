import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import ErrorBoundary from '@/components/ErrorBoundary'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { ICON_F, LOGO_FUNDO_CLARO } from '@/lib/branding'
import {
  LayoutDashboard,
  Radio,
  Gavel,
  Lightbulb,
  FileText,
  Languages,
  SearchCheck,
  Image,
  BookOpen,
  Library,
  Target,
  BarChart3,
  CalendarDays,
  LogOut,
  Users,
  Send,
  Tag,
  Network,
  Layers,
  Ticket,
  Sparkles,
  Link2,
  UserPen,
  MousePointerClick,
} from 'lucide-react'

// Ordem do menu segue o fluxo de trabalho:
//   ideia (Peças) → catálogo (Experiências/Ofertas/Links) → execução por canal
//   (Materiais) → eixos (Canais, Taxonomia) → registro (Decisões) → editorial
//   (Pautas, Matérias, Traduções, Auditoria, Mídias) → apoio.
//
// EXPERIÊNCIAS vem antes de OFERTAS de propósito: uma oferta é sempre ligada
// a uma experiência, mas uma experiência não precisa ter oferta (modelo do
// Daniel, 06/12/2026 — igual ao Core).
//
// 08/12/2026 — o que mudou e por quê:
//   · "Artigos" virou "Matérias": o Core não tem blog, tem matéria de portal
//     jornalístico (correção do Daniel). A rota continua /artigos para não
//     quebrar link salvo, mas o nome que se lê é Matérias.
//   · entraram CTAs, Autores, Formatos e Links — as três últimas são os
//     catálogos; sem elas, o campo aparece no formulário e ninguém sabe de
//     onde vem o valor.
const itens = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/pecas', label: 'Peças', icon: Layers },
  { to: '/experiencias', label: 'Experiências', icon: Ticket },
  { to: '/ofertas', label: 'Ofertas', icon: Tag },
  { to: '/links', label: 'Links', icon: Link2 },
  { to: '/materiais', label: 'Materiais', icon: Send },
  { to: '/canais', label: 'Canais', icon: Radio },
  { to: '/categorias', label: 'Taxonomia', icon: Network },
  { to: '/decisoes', label: 'Decisões', icon: Gavel },
  { to: '/pautas', label: 'Pautas', icon: Lightbulb },
  { to: '/artigos', label: 'Matérias', icon: FileText },
  { to: '/ctas', label: 'CTAs', icon: MousePointerClick },
  { to: '/autores', label: 'Autores', icon: UserPen },
  { to: '/formatos', label: 'Formatos de publicação', icon: Sparkles },
  { to: '/traducoes', label: 'Traduções', icon: Languages },
  { to: '/auditoria-seo', label: 'Auditoria SEO', icon: SearchCheck },
  { to: '/midias', label: 'Mídias', icon: Image },
  { to: '/glossario', label: 'Glossário', icon: BookOpen },
  { to: '/fontes', label: 'Fontes', icon: Library },
  { to: '/prontidao-core', label: 'Prontidão Core', icon: Target },
  { to: '/metricas', label: 'Métricas', icon: BarChart3 },
  { to: '/calendario', label: 'Calendário', icon: CalendarDays },
]

// Itens visíveis só para perfil admin.
const itensAdmin = [{ to: '/equipe', label: 'Equipe', icon: Users, end: false }]

export default function StudioLayout() {
  const { user, logout } = useAuth()
  // A fronteira por página é recriada a cada troca de rota: navegar pelo menu
  // limpa o estado de erro e a página volta a tentar renderizar do zero.
  const location = useLocation()
  const paginaKey = location.pathname
  const navigate = useNavigate()
  const menu = user?.isAdmin ? [...itens, ...itensAdmin] : itens

  const sair = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-dvh bg-neutral-50">
      <aside className="sticky top-0 flex h-dvh w-64 shrink-0 flex-col border-r border-neutral-200 bg-white">
        <div className="flex items-center gap-3 border-b border-neutral-200 px-5 py-4">
          <img
            src={LOGO_FUNDO_CLARO}
            alt="Figaro XP — Studio Canais"
            className="h-8 w-auto shrink-0"
            width={450}
            height={120}
          />
          <span className="text-xs leading-tight text-neutral-500">Central de Marketing</span>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Menu principal">
          {menu.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600',
                  isActive
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'text-neutral-700 hover:bg-neutral-100',
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-neutral-200 p-3">
          <div className="rounded-lg bg-neutral-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-neutral-900">
                  {user?.name || 'Sem nome'}
                </p>
                <p className="truncate text-xs text-neutral-500">{user?.email}</p>
              </div>
              <Badge className="shrink-0 bg-red-600 text-white hover:bg-red-600">Equipe</Badge>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={sair}
              className="mt-2 w-full justify-start text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="mr-2 h-4 w-4" aria-hidden />
              Sair
            </Button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <ErrorBoundary key={paginaKey} compacto>
          <Outlet />
        </ErrorBoundary>
      </div>
    </div>
  )
}
