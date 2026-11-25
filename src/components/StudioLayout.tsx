import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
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
  CalendarDays,
  LogOut,
} from 'lucide-react'

const itens = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/canais', label: 'Canais', icon: Radio },
  { to: '/decisoes', label: 'Decisões', icon: Gavel },
  { to: '/pautas', label: 'Pautas', icon: Lightbulb },
  { to: '/artigos', label: 'Artigos', icon: FileText },
  { to: '/traducoes', label: 'Traduções', icon: Languages },
  { to: '/auditoria-seo', label: 'Auditoria SEO', icon: SearchCheck },
  { to: '/midias', label: 'Mídias', icon: Image },
  { to: '/glossario', label: 'Glossário', icon: BookOpen },
  { to: '/fontes', label: 'Fontes', icon: Library },
  { to: '/prontidao-core', label: 'Prontidão Core', icon: Target },
  { to: '/calendario', label: 'Calendário', icon: CalendarDays },
]

export default function StudioLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const sair = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-dvh bg-neutral-50">
      <aside className="sticky top-0 flex h-dvh w-64 shrink-0 flex-col border-r border-neutral-200 bg-white">
        <div className="flex items-center gap-2 border-b border-neutral-200 px-5 py-4">
          <span className="text-xl font-extrabold tracking-tight">
            <span className="text-red-600">F</span>
            <span className="text-foreground">igaro</span>
            <span className="align-super text-[10px] font-bold text-red-600">XP</span>
          </span>
          <span className="text-xs leading-tight text-neutral-500">
            <span className="block font-semibold text-neutral-800">Studio Canais</span>
            Central de Marketing
          </span>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Menu principal">
          {itens.map(({ to, label, icon: Icon, end }) => (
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
        <Outlet />
      </div>
    </div>
  )
}
