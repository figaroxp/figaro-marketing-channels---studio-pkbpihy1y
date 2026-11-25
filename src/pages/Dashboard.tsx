import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import pb from '@/lib/pocketbase/client'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Bell,
  CheckCircle2,
  ExternalLink,
  FileText,
  Lightbulb,
  Radio,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react'

type Any = Record<string, any>

const fmtData = (d?: string) => {
  if (!d) return '—'
  const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '—'
}

/** Tempo relativo simples em dias ("há X dias"). */
const haDias = (iso?: string) => {
  if (!iso) return ''
  const dias = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000))
  if (dias === 0) return 'hoje'
  return `há ${dias} ${dias === 1 ? 'dia' : 'dias'}`
}

interface ItemFila {
  id: string
  colecao: string
  modulo: string
  tipo: 'INFO' | 'ATENÇÃO' | 'CRÍTICO'
  titulo: string
  descricao: string
  quando: string
  atualizar: () => Promise<unknown>
}

export default function Dashboard() {
  const qc = useQueryClient()

  const canais = useQuery({
    queryKey: ['dashboard', 'canais'],
    queryFn: () => pb.collection('canais').getFullList() as unknown as Promise<Any[]>,
  })
  const decisoes = useQuery({
    queryKey: ['dashboard', 'decisoes'],
    queryFn: () => pb.collection('decisoes').getFullList() as unknown as Promise<Any[]>,
  })
  const pautas = useQuery({
    queryKey: ['dashboard', 'pautas'],
    queryFn: () =>
      pb.collection('pautas').getFullList({ expand: 'fontes' }) as unknown as Promise<Any[]>,
  })
  const artigos = useQuery({
    queryKey: ['dashboard', 'artigos'],
    queryFn: () => pb.collection('artigos').getFullList() as unknown as Promise<Any[]>,
  })
  const traducoes = useQuery({
    queryKey: ['dashboard', 'traducoes'],
    queryFn: () =>
      pb.collection('traducoes').getFullList({ expand: 'artigo' }) as unknown as Promise<Any[]>,
  })
  const auditorias = useQuery({
    queryKey: ['dashboard', 'auditoria_seo'],
    queryFn: () =>
      pb.collection('auditoria_seo').getFullList({ expand: 'artigo' }) as unknown as Promise<Any[]>,
  })
  const prontidoes = useQuery({
    queryKey: ['dashboard', 'prontidao_core'],
    queryFn: () =>
      pb.collection('prontidao_core').getFullList({ expand: 'artigo' }) as unknown as Promise<
        Any[]
      >,
  })

  const metricas = useMemo(
    () => [
      {
        rotulo: 'Canais ativos',
        valor: canais.data?.length ?? 0,
        icon: Radio,
        cor: 'bg-red-50 text-red-600',
      },
      {
        rotulo: 'Decisões registradas',
        valor: decisoes.data?.length ?? 0,
        icon: Sparkles,
        cor: 'bg-amber-50 text-amber-600',
      },
      {
        rotulo: 'Pautas em aberto',
        valor: (pautas.data || []).filter((p) => p.status !== 'descartada').length,
        icon: Lightbulb,
        cor: 'bg-blue-50 text-blue-600',
      },
      {
        rotulo: 'Artigos no pipeline',
        valor: (artigos.data || []).filter((a) => a.status !== 'arquivado').length,
        icon: FileText,
        cor: 'bg-purple-50 text-purple-600',
      },
    ],
    [canais.data, decisoes.data, pautas.data, artigos.data],
  )

  const fila = useMemo<ItemFila[]>(() => {
    const itens: ItemFila[] = []
    const invalidar = ['dashboard'] as const

    for (const t of traducoes.data || []) {
      if (t.status === 'com problema') {
        itens.push({
          id: `traducao-${t.id}`,
          colecao: 'traducoes',
          modulo: '/traducoes',
          tipo: 'ATENÇÃO',
          titulo: `Tradução com problema: ${t.expand?.artigo?.titulo ?? t.titulo ?? 'artigo'}`,
          descricao: `Idioma ${t.locale} — ${t.ajustes || 'revisar e corrigir a tradução.'}`,
          quando: haDias(t.updated),
          atualizar: () => pb.collection('traducoes').update(t.id, { status: 'revisado' }),
        })
      }
    }
    for (const a of auditorias.data || []) {
      if (a.status === 'corrigir') {
        itens.push({
          id: `seo-${a.id}`,
          colecao: 'auditoria_seo',
          modulo: '/auditoria-seo',
          tipo: 'CRÍTICO',
          titulo: `Corrigir SEO: ${a.expand?.artigo?.titulo ?? 'artigo'}`,
          descricao: `Score ${a.score ?? '—'} · idioma ${a.locale} — ${a.sugestoes || 'aplicar as sugestões da auditoria.'}`,
          quando: haDias(a.updated),
          atualizar: () => pb.collection('auditoria_seo').update(a.id, { status: 'corrigido' }),
        })
      }
    }
    for (const p of prontidoes.data || []) {
      if (p.status === 'pendente') {
        itens.push({
          id: `prontidao-${p.id}`,
          colecao: 'prontidao_core',
          modulo: '/prontidao-core',
          tipo: 'ATENÇÃO',
          titulo: `Prontidão pendente: ${p.expand?.artigo?.titulo ?? 'artigo'}`,
          descricao: `Score ${p.score ?? '—'} — ${p.bloqueios || 'resolver os bloqueios para enviar ao Core.'}`,
          quando: haDias(p.updated),
          atualizar: () => pb.collection('prontidao_core').update(p.id, { status: 'pronto' }),
        })
      }
    }
    for (const p of pautas.data || []) {
      if (p.status === 'sugerida') {
        itens.push({
          id: `pauta-${p.id}`,
          colecao: 'pautas',
          modulo: '/pautas',
          tipo: 'INFO',
          titulo: `Pauta sugerida: ${p.tema}`,
          descricao: p.angulo || 'Revisar e aprovar ou descartar a pauta.',
          quando: haDias(p.created),
          atualizar: () => pb.collection('pautas').update(p.id, { status: 'aprovada' }),
        })
      }
    }
    return itens
  }, [traducoes.data, auditorias.data, prontidoes.data, pautas.data])

  const carregando =
    traducoes.isLoading || auditorias.isLoading || prontidoes.isLoading || pautas.isLoading

  const resolver = async (item: ItemFila) => {
    try {
      await item.atualizar()
      toast.success('Item resolvido.')
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['modulo'] })
    } catch (e) {
      toast.error(getErrorMessage(e))
    }
  }

  const insights = useMemo(() => {
    const itens: { rotulo: string; valor: string; descricao: string }[] = []

    const melhor = [...(prontidoes.data || [])].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0]
    if (melhor) {
      itens.push({
        rotulo: 'Maior score de prontidão',
        valor: String(melhor.score ?? 0),
        descricao: `${melhor.expand?.artigo?.titulo ?? 'Artigo'} está mais próximo do Core.`,
      })
    }

    const prontosCore = (artigos.data || []).filter((a) => a.status === 'pronto Core').length
    itens.push({
      rotulo: 'Prontos para o Core',
      valor: String(prontosCore),
      descricao: 'Artigos com status “pronto Core” aguardando envio.',
    })

    const idsComArtigo = new Set((artigos.data || []).map((a) => String(a.pauta)).filter(Boolean))
    const semArtigo = (pautas.data || []).filter(
      (p) => p.status !== 'descartada' && !idsComArtigo.has(String(p.id)),
    ).length
    itens.push({
      rotulo: 'Pautas sem artigos',
      valor: String(semArtigo),
      descricao: 'Pautas aprovadas ou sugeridas que ainda não viraram artigo.',
    })

    return itens
  }, [prontidoes.data, artigos.data, pautas.data])

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 lg:px-8">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">Visão geral do seu Studio de Canais</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metricas.map(({ rotulo, valor, icon: Icon, cor }) => (
          <Card key={rotulo} className="border-neutral-200 shadow-sm">
            <CardContent className="flex items-center gap-4 pt-0">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                aria-hidden
              >
                <Icon className={`h-5 w-5 ${cor}`} />
              </div>
              <div>
                <p className="text-sm text-neutral-500">{rotulo}</p>
                <p className="text-2xl font-bold tabular-nums">{valor}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="mt-6 border-neutral-200 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg font-bold">
            <Bell className="h-5 w-5 text-red-600" aria-hidden />
            Sua fila Maestro
            <Badge className="ml-1 bg-red-600 text-white hover:bg-red-600">{fila.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {carregando ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Carregando…</p>
          ) : !fila.length ? (
            <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-green-600" aria-hidden />
              Nada pendente — tudo em dia.
            </div>
          ) : (
            fila.map((item, i) => (
              <div
                key={item.id}
                className={
                  i % 2 === 0
                    ? 'rounded-lg border border-neutral-100 bg-red-50/50 p-4'
                    : 'rounded-lg border border-neutral-100 p-4'
                }
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        className={
                          item.tipo === 'INFO'
                            ? 'bg-red-600 text-white hover:bg-red-600'
                            : item.tipo === 'ATENÇÃO'
                              ? 'bg-amber-500 text-white hover:bg-amber-500'
                              : 'bg-red-800 text-white hover:bg-red-800'
                        }
                      >
                        {item.tipo}
                      </Badge>
                      <span className="font-bold">{item.titulo}</span>
                    </div>
                    <p className="mt-1 text-sm text-neutral-600">{item.descricao}</p>
                    <p className="mt-1 text-xs text-neutral-400">{item.quando}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="border-red-600 text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <Link to={item.modulo}>
                        Abrir
                        <ExternalLink className="ml-1.5 h-3.5 w-3.5" aria-hidden />
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => resolver(item)}
                      disabled={false}
                    >
                      <CheckCircle2 className="mr-1.5 h-3.5 w-3.5 text-green-600" aria-hidden />
                      Resolver
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <section aria-labelledby="insights-titulo" className="mt-6">
        <h2 id="insights-titulo" className="mb-3 flex items-center gap-2 text-lg font-bold">
          <TrendingUp className="h-5 w-5 text-red-600" aria-hidden />
          Insights
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {insights.map((i) => (
            <Card key={i.rotulo} className="border-neutral-200 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-neutral-500">{i.rotulo}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-red-600">{i.valor}</p>
                <p className="mt-1 text-sm text-muted-foreground">{i.descricao}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  )
}
