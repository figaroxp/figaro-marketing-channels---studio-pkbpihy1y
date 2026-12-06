import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Lightbulb, FileText } from 'lucide-react'
import pb from '@/lib/pocketbase/client'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

type Any = Record<string, any>

/** Segunda-feira da semana da data informada. */
const inicioSemana = (d: Date) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const dia = (x.getDay() + 6) % 7
  x.setDate(x.getDate() - dia)
  return x
}

const MESSES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]
const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

interface Evento {
  data: string // yyyy-mm-dd
  titulo: string
  tipo: 'pauta' | 'artigo'
  id: string
}

export default function Calendario() {
  const navigate = useNavigate()
  const [modo, setModo] = useState<'semana' | 'mes'>('semana')
  const [ref, setRef] = useState(() => new Date())

  // CORRIGIDO 06/12/2026: este arquivo também estava no mundo pré-0018 —
  // consultava `pautas`/`artigos` (hoje `briefs`/`assets`) e lia `semana`,
  // `tema` e `publicado_em`. Tudo 404 e campo vazio: o calendário aparecia
  // em branco, como se não houvesse pauta nem publicação nenhuma.
  const pautas = useQuery({
    queryKey: ['calendario', 'briefs'],
    queryFn: () => pb.collection('briefs').getFullList() as unknown as Promise<Any[]>,
  })
  const artigos = useQuery({
    queryKey: ['calendario', 'assets'],
    queryFn: () => pb.collection('assets').getFullList() as unknown as Promise<Any[]>,
  })

  const eventos = useMemo<Evento[]>(() => {
    const evs: Evento[] = []
    for (const p of pautas.data || []) {
      if (p.week && p.status !== 'descartada') {
        evs.push({
          data: String(p.week).slice(0, 10),
          titulo: p.topic ?? 'Pauta',
          tipo: 'pauta',
          id: p.id,
        })
      }
    }
    for (const a of artigos.data || []) {
      if (a.published_at) {
        evs.push({
          data: String(a.published_at).slice(0, 10),
          titulo: a.title ?? 'Artigo',
          tipo: 'artigo',
          id: a.id,
        })
      }
    }
    return evs
  }, [pautas.data, artigos.data])

  const chave = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

  const celulas = useMemo(() => {
    if (modo === 'semana') {
      const ini = inicioSemana(ref)
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(ini)
        d.setDate(ini.getDate() + i)
        return { data: d, fora: false, grande: true }
      })
    }
    const primeiro = new Date(ref.getFullYear(), ref.getMonth(), 1)
    const ini = inicioSemana(primeiro)
    const total = new Date(ref.getFullYear(), ref.getMonth() + 1, 0).getDate()
    const off = (primeiro.getDay() + 6) % 7
    return Array.from({ length: Math.ceil((off + total) / 7) * 7 }, (_, i) => {
      const d = new Date(ini)
      d.setDate(ini.getDate() + i)
      return { data: d, fora: d.getMonth() !== ref.getMonth(), grande: false }
    })
  }, [modo, ref])

  const deslocar = (dir: 1 | -1) => {
    setRef((r) => {
      const d = new Date(r)
      if (modo === 'semana') d.setDate(d.getDate() + dir * 7)
      else d.setMonth(d.getMonth() + dir)
      return d
    })
  }

  const hoje = chave(new Date())

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 lg:px-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Calendário</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pautas da semana e artigos publicados — clique em um evento para editar o registro.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => deslocar(-1)} aria-label="Anterior">
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </Button>
          <span className="min-w-[170px] text-center text-sm font-semibold capitalize">
            {modo === 'semana'
              ? `Semana de ${inicioSemana(ref).getDate()} de ${MESSES[inicioSemana(ref).getMonth()].slice(0, 3)}`
              : `${MESSES[ref.getMonth()]} de ${ref.getFullYear()}`}
          </span>
          <Button variant="outline" size="icon" onClick={() => deslocar(1)} aria-label="Próximo">
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Button>
          <Select value={modo} onValueChange={(v) => setModo(v as 'semana' | 'mes')}>
            <SelectTrigger className="w-[130px]" aria-label="Modo do calendário">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="semana">Semanal</SelectItem>
              <SelectItem value="mes">Mensal</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </header>

      <Card className="border-neutral-200 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-4 text-sm font-medium text-neutral-500">
            <span className="inline-flex items-center gap-1.5">
              <Lightbulb className="h-4 w-4 text-red-600" aria-hidden /> Pautas
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-4 w-4 text-blue-600" aria-hidden /> Artigos
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-1" role="grid" aria-label="Calendário de conteúdo">
            {DIAS.map((d) => (
              <div key={d} className="pb-1 text-center text-xs font-semibold text-neutral-400">
                {d}
              </div>
            ))}
            {celulas.map(({ data, fora, grande }) => {
              const k = chave(data)
              const evs = eventos.filter((e) => e.data === k)
              return (
                <div
                  key={k}
                  role="gridcell"
                  aria-label={`${data.getDate()} de ${MESSES[data.getMonth()]}`}
                  className={cn(
                    'min-h-[84px] rounded-lg border border-neutral-100 bg-white p-1.5',
                    fora && 'bg-neutral-50 opacity-60',
                    k === hoje && 'border-red-300 bg-red-50/40',
                    grande && 'min-h-[120px]',
                  )}
                >
                  <p className="mb-1 text-right text-xs font-semibold text-neutral-400">
                    {data.getDate()}
                  </p>
                  <div className="space-y-1">
                    {evs.map((e) => (
                      <button
                        key={e.tipo + e.id}
                        type="button"
                        onClick={() => navigate(e.tipo === 'pauta' ? '/pautas' : '/artigos')}
                        className="block w-full truncate rounded px-1.5 py-0.5 text-left text-xs focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-red-600"
                        title={e.titulo}
                      >
                        <Badge
                          className={cn(
                            'mr-1 px-1.5 text-[10px]',
                            e.tipo === 'pauta'
                              ? 'bg-red-600 text-white hover:bg-red-600'
                              : 'bg-blue-600 text-white hover:bg-blue-600',
                          )}
                        >
                          {e.tipo === 'pauta' ? 'Pauta' : 'Artigo'}
                        </Badge>
                        <span className="align-middle">{e.titulo}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
