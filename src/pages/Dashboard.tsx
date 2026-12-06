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
  Layers,
  Radio,
  Sparkles,
  TrendingUp,
} from 'lucide-react'

/**
 * Dashboard — visão geral do Studio.
 *
 * CORRIGIDO 06/12/2026. Este arquivo estava inteiro no mundo pré-0018:
 * consultava `canais`, `decisoes`, `pautas`, `artigos`, `traducoes`,
 * `auditoria_seo` e `prontidao_core` — sete coleções que a migração 0018
 * renomeou. Todas davam 404, TODAS as queries voltavam vazias, e a tela
 * exibia "Nada pendente — tudo em dia" com a fila do Maestro lotada.
 * Uma tela que mente sobre o trabalho pendente é pior que uma tela vazia.
 *
 * Regra de idioma: coleção e campo em inglês; rótulo na tela em pt-BR.
 *   channels · decisions · briefs · assets · variants · seo_audits ·
 *   core_readiness · content_pieces
 * Valores de select continuam em português de propósito (são rótulo).
 */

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
    queryKey: ['dashboard', 'channels'],
    queryFn: () => pb.collection('channels').getFullList() as unknown as Promise<Any[]>,
  })
  const decisoes = useQuery({
    queryKey: ['dashboard', 'decisions'],
    queryFn: () => pb.collection('decisions').getFullList() as unknown as Promise<Any[]>,
  })
  const pecas = useQuery({
    queryKey: ['dashboard', 'content_pieces'],
    queryFn: () => pb.collection('content_pieces').getFullList() as unknown as Promise<Any[]>,
  })
  const pautas = useQuery({
    queryKey: ['dashboard', 'briefs'],
    queryFn: () =>
      pb.collection('briefs').getFullList({ expand: 'sources' }) as unknown as Promise<Any[]>,
  })
  const artigos = useQuery({
    queryKey: ['dashboard', 'assets'],
    queryFn: () => pb.collection('assets').getFullList() as unknown as Promise<Any[]>,
  })
  const traducoes = useQuery({
    queryKey: ['dashboard', 'variants'],
    queryFn: () =>
      pb.collection('variants').getFullList({ expand: 'asset' }) as unknown as Promise<Any[]>,
  })
  const auditorias = useQuery({
    queryKey: ['dashboard', 'seo_audits'],
    queryFn: () =>
      pb.collection('seo_audits').getFullList({ expand: 'asset' }) as unknown as Promise<Any[]>,
  })
  const prontidoes = useQuery({
    queryKey: ['dashboard', 'core_readiness'],
    queryFn: () =>
      pb.collection('core_readiness').getFullList({ expand: 'asset' }) as unknown as Promise<Any[]>,
  })

  const metricas = useMemo(
    () => [
      {
        rotulo: 'Peças de conteúdo',
        valor: pecas.data?.length ?? 0,
        icon: Layers,
        cor: 'bg-red-50 text-red-600',
      },
      {
        rotulo: 'Canais ativos',
        valor: canais.data?.length ?? 0,
        icon: Radio,
        cor: 'bg-blue-50 text-blue-600',
      },
      {
        rotulo: 'Decisões registradas',
        valor: decisoes.data?.length ?? 0,
        icon: Sparkles,
        cor: 'bg-amber-50 text-amber-600',
      },
      {
        rotulo: 'Artigos no pipeline',
        valor: (artigos.data || []).filter((a) => a.status !== 'arquivado').length,
        icon: FileText,
        cor: 'bg-purple-50 text-purple-600',
      },
    ],
    [pecas.data, canais.data, decisoes.data, artigos.data],
  )

  const fila = useMemo<ItemFila[]>(() => {
    const itens: ItemFila[] = []

    // Tradução com problema — variants, relação `asset`
    for (const t of traducoes.data || []) {
      if (t.status === 'com problema') {
        itens.push({
          id: `traducao-${t.id}`,
          modulo: '/traducoes',
          tipo: 'ATENÇÃO',
          titulo: `Tradução com problema: ${t.expand?.asset?.title ?? t.title ?? 'artigo'}`,
          descricao: `Idioma ${t.locale} — ${t.adjustments || 'revisar e corrigir a tradução.'}`,
          quando: haDias(t.updated),
          atualizar: () => pb.collection('variants').update(t.id, { status: 'revisado' }),
        })
      }
    }

    // SEO a corrigir — seo_audits
    for (const a of auditorias.data || []) {
      if (a.status === 'corrigir') {
        itens.push({
          id: `seo-${a.id}`,
          modulo: '/auditoria-seo',
          tipo: 'CRÍTICO',
          titulo: `Corrigir SEO: ${a.expand?.asset?.title ?? 'artigo'}`,
          descricao: `Score ${a.score ?? '—'} · idioma ${a.locale} — ${a.suggestions || 'aplicar as sugestões da auditoria.'}`,
          quando: haDias(a.updated),
          atualizar: () => pb.collection('seo_audits').update(a.id, { status: 'corrigido' }),
        })
      }
    }

    // Prontidão pendente — core_readiness
    for (const p of prontidoes.data || []) {
      if (p.status === 'pendente') {
        itens.push({
          id: `prontidao-${p.id}`,
          modulo: '/prontidao-core',
          tipo: 'ATENÇÃO',
          titulo: `Prontidão pendente: ${p.expand?.asset?.title ?? 'artigo'}`,
          descricao: `Score ${p.score ?? '—'} — ${p.blockers || 'resolver os bloqueios para enviar ao Core.'}`,
          quando: haDias(p.updated),
          atualizar: () => pb.collection('core_readiness').update(p.id, { status: 'pronto' }),
        })
      }
    }

    // Pauta sugerida — briefs
    for (const p of pautas.data || []) {
      if (p.status === 'sugerida') {
        itens.push({
          id: `pauta-${p.id}`,
          modulo: '/pautas',
          tipo: 'INFO',
          titulo: `Pauta sugerida: ${p.topic ?? 'sem tema'}`,
          descricao: p.angle || 'Revisar e aprovar ou descartar a pauta.',
          quando: haDias(p.created),
          atualizar: () => pb.collection('briefs').update(p.id, { status: 'aprovada' }),
        })
      }
    }

    return itens
  }, [traducoes.data, auditorias.data, prontidoes.data, pautas.data])

  const carregando =
    traducoes.isLoading || auditorias.isLoading || prontidoes.isLoading || pautas.isLoading

  // Se alguma consulta falhar, a tela NÃO pode dizer "tudo em dia".
  const falhas = [
    canais.isError && 'canais',
    decisoes.isError && 'decisões',
    pecas.isError && 'peças',
    pautas.isError && 'pautas',
    artigos.isError && 'artigos',
    traducoes.isError && 'traduções',
    auditorias.isError && 'auditoria SEO',
    prontidoes.isError && 'prontidão Core',
  ].filter(Boolean) as string[]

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
        descricao: `${melhor.expand?.asset?.title ?? 'Artigo'} está mais próximo do Core.`,
      })
    }

    const prontosCore = (artigos.data || []).filter((a) => a.status === 'pronto Core').length
    itens.push({
      rotulo: 'Prontos para o Core',
      valor: String(prontosCore),
      descricao: 'Artigos com status “pronto Core” aguardando envio.',
    })

    const idsComArtigo = new Set((artigos.data || []).map((a) => String(a.brief)).filter(Boolean))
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

      {falhas.length > 0 && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800"
        >
          <strong>Leitura incompleta.</strong> Estas consultas falharam: {falhas.join(', ')}.
          Enquanto isso, os números e a fila abaixo podem estar menores do que a realidade —{' '}
          <strong>não significa que não há nada pendente</strong>.
        </div>
      )}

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
                    <Button variant="ghost" size="sm" onClick={() => resolver(item)}>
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
