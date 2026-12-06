import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import pb from '@/lib/pocketbase/client'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  ExternalLink,
  FileText,
  Layers,
  Lightbulb,
  Radio,
  Sparkles,
  TrendingUp,
} from 'lucide-react'

/**
 * Dashboard — a primeira coisa que o Maestro vê.
 *
 * REGRA 06/12/2026 (pedido do Daniel):
 *   "o que vocês bots fizerem nas demais abas e que estejam prontas para eu
 *    conferir, aprovar e publicar aparece de cara para eu clicar e abrir pelo
 *    Dashboard... (pode estar em linhas com scroll lateral que posso ir
 *    clicando, abrindo, corrigindo, vendo e aprovando) para que eu não perca
 *    o timing do que precisa ser feito."
 *
 * Ordem da tela:
 *   1. AGUARDANDO VOCÊ — um card por item, em linha com scroll lateral. Cada
 *      card abre a tela NO registro exato (`?registro=<id>`), não na lista.
 *      É a fila que tem prazo; o que venceu aparece primeiro.
 *   2. NOVIDADES — o que mudou desde a última visita, por módulo, para ele não
 *      descobrir na véspera que algo apareceu.
 *   3. SUA FILA MAESTRO — pendências operacionais.
 *   4. MÉTRICAS e INSIGHTS.
 *
 * Nada de "tudo em dia" quando a leitura falhou: se uma consulta falha, o
 * aviso aparece no topo e a seção avisa que está incompleta. Uma tela que
 * mente sobre o trabalho pendente é pior que uma tela vazia.
 *
 * Regra de idioma: coleção e campo em inglês; tudo o que se lê em pt-BR.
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

/** Dias até uma data (negativo = atrasado). */
const diasAte = (iso?: string) => {
  if (!iso) return null
  const alvo = new Date(iso).getTime()
  if (Number.isNaN(alvo)) return null
  return Math.ceil((alvo - Date.now()) / 86400000)
}

const prazoTexto = (iso?: string) => {
  const d = diasAte(iso)
  if (d === null) return 'sem data'
  if (d < 0) return `vencido há ${Math.abs(d)}d`
  if (d === 0) return 'é hoje'
  if (d === 1) return 'amanhã'
  return `em ${d} dias`
}

/** Cor do selo de prazo: vermelho vencido, âmbar até 2 dias, neutro o resto. */
const corPrazo = (iso?: string) => {
  const d = diasAte(iso)
  if (d === null) return 'border-neutral-300 text-neutral-600'
  if (d < 0) return 'border-red-300 bg-red-50 text-red-700'
  if (d <= 2) return 'border-amber-300 bg-amber-50 text-amber-800'
  return 'border-neutral-300 text-neutral-600'
}

const CHAVE_VISITA = 'studio:dashboard:ultima-visita'

interface CardAprovacao {
  chave: string
  titulo: string
  contexto: string
  detalhe: string
  canal?: string
  codigo?: string
  prazo?: string
  modulo: string
  tipo: 'aprovar' | 'publicar' | 'revisar'
  quando: string
  aprovar?: () => Promise<unknown>
  publicar?: () => Promise<unknown>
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

  // Última visita (para "novidades"). Lida uma vez, gravada na montagem.
  const [visitaAnterior] = useState<string | null>(() => {
    try {
      return localStorage.getItem(CHAVE_VISITA)
    } catch {
      return null
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(CHAVE_VISITA, new Date().toISOString())
    } catch {
      /* navegador sem storage: só se perde o "novidades" */
    }
  }, [])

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
  const publicacoes = useQuery({
    queryKey: ['dashboard', 'publications'],
    queryFn: () =>
      pb
        .collection('publications')
        .getFullList({ expand: 'channel', sort: 'scheduled_for' }) as unknown as Promise<Any[]>,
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
  const ofertas = useQuery({
    queryKey: ['dashboard', 'offers'],
    queryFn: () => pb.collection('offers').getFullList() as unknown as Promise<Any[]>,
  })
  const experiencias = useQuery({
    queryKey: ['dashboard', 'experiences'],
    queryFn: () => pb.collection('experiences').getFullList() as unknown as Promise<Any[]>,
  })

  const carregandoAprovacao = publicacoes.isLoading || artigos.isLoading || pautas.isLoading

  /**
   * AGUARDANDO VOCÊ — o que precisa da decisão dele.
   *
   * Ordem: o já aprovado que só espera publicar (mais perto do Guest), depois
   * o que espera aprovação, depois o que está em revisão. No fim a lista é
   * ordenada por data prevista: o que venceu vem primeiro.
   */
  const aprovacao = useMemo<CardAprovacao[]>(() => {
    const itens: CardAprovacao[] = []
    const publicacoesData = publicacoes.data || []

    // 1. PUBLICAR — status `aprovado`: a decisão dele já foi tomada, falta sair.
    for (const p of publicacoesData) {
      if (p.status !== 'aprovado') continue
      itens.push({
        chave: `publicar-${p.id}`,
        titulo: p.title ?? '(sem título)',
        contexto: 'Aprovado — falta publicar',
        detalhe: p.body ? String(p.body).slice(0, 170) : 'Sem texto cadastrado.',
        canal: p.expand?.channel?.code,
        codigo: p.tracking_code,
        prazo: p.scheduled_for,
        modulo: `/materiais?registro=${p.id}`,
        tipo: 'publicar',
        quando: haDias(p.updated),
        publicar: () =>
          pb.collection('publications').update(p.id, {
            status: 'publicado',
            published_at: new Date().toISOString(),
          }),
      })
    }

    // 2. APROVAR — rascunho esperando o "sim" dele.
    for (const p of publicacoesData) {
      if (p.status !== 'rascunho') continue
      itens.push({
        chave: `aprovar-${p.id}`,
        titulo: p.title ?? '(sem título)',
        contexto: 'Rascunho — aguarda aprovação',
        detalhe: p.body ? String(p.body).slice(0, 170) : 'Sem texto cadastrado.',
        canal: p.expand?.channel?.code,
        codigo: p.tracking_code,
        prazo: p.scheduled_for,
        modulo: `/materiais?registro=${p.id}`,
        tipo: 'aprovar',
        quando: haDias(p.updated),
        aprovar: () => pb.collection('publications').update(p.id, { status: 'aprovado' }),
      })
    }

    // 3. ARTIGO pronto para o Core — a entrega do fluxo editorial.
    for (const a of artigos.data || []) {
      if (a.status !== 'pronto Core') continue
      itens.push({
        chave: `core-${a.id}`,
        titulo: a.title ?? '(sem título)',
        contexto: 'Artigo pronto para o Core',
        detalhe: a.subtitle || a.proposed_slug || 'Aguardando envio ao Core Engine.',
        modulo: `/artigos?registro=${a.id}`,
        tipo: 'revisar',
        quando: haDias(a.updated),
      })
    }

    // 4. PAUTA aprovada ou em teste esperando virar artigo.
    for (const b of pautas.data || []) {
      if (b.status !== 'aprovada' && b.status !== 'em teste') continue
      itens.push({
        chave: `pauta-${b.id}`,
        titulo: b.topic ?? '(sem tema)',
        contexto: b.status === 'aprovada' ? 'Pauta aprovada' : 'Pauta em teste',
        detalhe: b.angle || 'Aguardando virar artigo.',
        modulo: `/pautas?registro=${b.id}`,
        tipo: 'revisar',
        quando: haDias(b.updated),
      })
    }

    return itens.sort((a, b) => {
      const da = diasAte(a.prazo)
      const db = diasAte(b.prazo)
      if (da === null && db === null) return 0
      if (da === null) return 1
      if (db === null) return -1
      return da - db
    })
  }, [publicacoes.data, artigos.data, pautas.data])

  /** Atrasados: data prevista já passou e continua sem sair. */
  const atrasados = useMemo(() => aprovacao.filter((c) => (diasAte(c.prazo) ?? 0) < 0), [aprovacao])

  /**
   * NOVIDADES — o que mudou desde a última visita, por módulo.
   * Sem visita anterior, o painel diz que é a primeira e não inventa número.
   */
  const novidades = useMemo(() => {
    const modulos: { modulo: string; rotulo: string; dados?: Any[] }[] = [
      { modulo: '/pecas', rotulo: 'Peças', dados: pecas.data },
      { modulo: '/experiencias', rotulo: 'Experiências', dados: experiencias.data },
      { modulo: '/ofertas', rotulo: 'Ofertas', dados: ofertas.data },
      { modulo: '/materiais', rotulo: 'Materiais', dados: publicacoes.data },
      { modulo: '/pautas', rotulo: 'Pautas', dados: pautas.data },
      { modulo: '/artigos', rotulo: 'Artigos', dados: artigos.data },
      { modulo: '/traducoes', rotulo: 'Traduções', dados: traducoes.data },
      { modulo: '/decisoes', rotulo: 'Decisões', dados: decisoes.data },
    ]
    const desde = visitaAnterior ? new Date(visitaAnterior).getTime() : null
    return modulos
      .map((m) => {
        const dados = m.dados || []
        const novos = desde
          ? dados.filter((r) => (r.created ? new Date(r.created).getTime() : 0) > desde).length
          : 0
        const alterados = desde
          ? dados.filter((r) => (r.updated ? new Date(r.updated).getTime() : 0) > desde).length
          : 0
        return { ...m, total: dados.length, novos, alterados }
      })
      .filter((m) => m.total > 0)
  }, [
    visitaAnterior,
    pecas.data,
    experiencias.data,
    ofertas.data,
    publicacoes.data,
    pautas.data,
    artigos.data,
    traducoes.data,
    decisoes.data,
  ])

  const comNovidade = novidades.filter((n) => n.novos > 0 || n.alterados > 0)

  const metricas = useMemo(
    () => [
      {
        rotulo: 'Aguardando você',
        valor: aprovacao.length,
        icon: Bell,
        cor: 'bg-red-50 text-red-600',
      },
      {
        rotulo: 'Peças de conteúdo',
        valor: pecas.data?.length ?? 0,
        icon: Layers,
        cor: 'bg-amber-50 text-amber-600',
      },
      {
        rotulo: 'Canais ativos',
        valor: canais.data?.length ?? 0,
        icon: Radio,
        cor: 'bg-blue-50 text-blue-600',
      },
      {
        rotulo: 'Artigos no pipeline',
        valor: (artigos.data || []).filter((a) => a.status !== 'arquivado').length,
        icon: FileText,
        cor: 'bg-purple-50 text-purple-600',
      },
    ],
    [aprovacao.length, pecas.data, canais.data, artigos.data],
  )

  const fila = useMemo<ItemFila[]>(() => {
    const itens: ItemFila[] = []

    // Tradução com problema — variants, relação `asset`
    for (const t of traducoes.data || []) {
      if (t.status === 'com problema') {
        itens.push({
          id: `traducao-${t.id}`,
          modulo: `/traducoes?registro=${t.id}`,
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
          modulo: `/auditoria-seo?registro=${a.id}`,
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
          modulo: `/prontidao-core?registro=${p.id}`,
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
          modulo: `/pautas?registro=${p.id}`,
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

  const carregando = traducoes.isLoading || auditorias.isLoading || prontidoes.isLoading

  // Se alguma consulta falhar, a tela NÃO pode dizer "tudo em dia".
  const falhas = [
    canais.isError && 'canais',
    decisoes.isError && 'decisões',
    pecas.isError && 'peças',
    publicacoes.isError && 'materiais',
    pautas.isError && 'pautas',
    artigos.isError && 'artigos',
    traducoes.isError && 'traduções',
    auditorias.isError && 'auditoria SEO',
    prontidoes.isError && 'prontidão Core',
    ofertas.isError && 'ofertas',
    experiencias.isError && 'experiências',
  ].filter(Boolean) as string[]

  const invalidar = () => {
    qc.invalidateQueries({ queryKey: ['dashboard'] })
    qc.invalidateQueries({ queryKey: ['modulo'] })
  }

  const acao = async (rotulo: string, fn?: () => Promise<unknown>) => {
    if (!fn) return
    try {
      await fn()
      toast.success(rotulo)
      invalidar()
    } catch (e) {
      toast.error(getErrorMessage(e))
    }
  }

  const resolver = async (item: ItemFila) => {
    try {
      await item.atualizar()
      toast.success('Item resolvido.')
      invalidar()
    } catch (e) {
      toast.error(getErrorMessage(e))
    }
  }

  const insights = useMemo(() => {
    const prontosCore = (artigos.data || []).filter((a) => a.status === 'pronto Core').length
    const idsComArtigo = new Set((artigos.data || []).map((a) => String(a.brief)).filter(Boolean))
    const semArtigo = (pautas.data || []).filter(
      (p) => p.status !== 'descartada' && !idsComArtigo.has(String(p.id)),
    ).length
    const publicados = (publicacoes.data || []).filter((p) => p.status === 'publicado').length

    return [
      {
        rotulo: 'Prontos para o Core',
        valor: String(prontosCore),
        descricao: 'Artigos com status “pronto Core” aguardando envio.',
      },
      {
        rotulo: 'Pautas sem artigo',
        valor: String(semArtigo),
        descricao: 'Pautas aprovadas ou sugeridas que ainda não viraram artigo.',
      },
      {
        rotulo: 'Publicações no ar',
        valor: String(publicados),
        descricao: 'Peças já publicadas nos canais.',
      },
    ]
  }, [artigos.data, pautas.data, publicacoes.data])

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 lg:px-8">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          O que precisa de você, o que é novo e o que já está no ar.
        </p>
      </header>

      {falhas.length > 0 && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800"
        >
          <strong>Leitura incompleta.</strong> Estas consultas falharam: {falhas.join(', ')}.
          Enquanto isso, os números e as filas abaixo podem estar menores do que a realidade —{' '}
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

      {/* ══════════════════════════════════════════════════════════════
          AGUARDANDO VOCÊ — a fila que tem prazo, em linha com scroll.
          ══════════════════════════════════════════════════════════════ */}
      <section aria-labelledby="aguardando-titulo" className="mt-8">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h2 id="aguardando-titulo" className="flex items-center gap-2 text-xl font-bold">
            <Bell className="h-5 w-5 text-red-600" aria-hidden />
            Aguardando você
            <Badge className="ml-1 bg-red-600 text-white hover:bg-red-600">
              {aprovacao.length}
            </Badge>
          </h2>
          {atrasados.length > 0 && (
            <p className="text-sm font-semibold text-red-700">
              {atrasados.length} já passou da data
            </p>
          )}
        </div>
        <p className="mb-3 text-sm text-muted-foreground">
          Abra o card, confira e decida. O que está mais perto do prazo aparece primeiro.
        </p>

        {carregandoAprovacao ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Carregando…</p>
        ) : !aprovacao.length ? (
          <div className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-white p-6 text-sm text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 text-green-600" aria-hidden />
            Nada esperando decisão sua.
          </div>
        ) : (
          <div
            className="flex snap-x gap-3 overflow-x-auto pb-3"
            role="list"
            aria-label="Itens aguardando aprovação"
          >
            {aprovacao.map((c) => (
              <article
                key={c.chave}
                role="listitem"
                className="flex w-[320px] shrink-0 snap-start flex-col rounded-xl border border-neutral-200 bg-white p-4 shadow-sm"
              >
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  <Badge
                    className={
                      c.tipo === 'publicar'
                        ? 'bg-green-600 text-white hover:bg-green-600'
                        : c.tipo === 'aprovar'
                          ? 'bg-red-600 text-white hover:bg-red-600'
                          : 'bg-amber-500 text-white hover:bg-amber-500'
                    }
                  >
                    {c.tipo === 'publicar'
                      ? 'Falta publicar'
                      : c.tipo === 'aprovar'
                        ? 'Aprovar'
                        : 'Em revisão'}
                  </Badge>
                  {c.canal && (
                    <Badge variant="outline" className="border-neutral-300">
                      {c.canal}
                    </Badge>
                  )}
                  {c.prazo && (
                    <Badge variant="outline" className={corPrazo(c.prazo)}>
                      {prazoTexto(c.prazo)}
                    </Badge>
                  )}
                </div>

                <h3 className="line-clamp-2 text-base font-bold leading-snug">{c.titulo}</h3>
                <p className="mt-0.5 text-xs font-semibold text-red-700">{c.contexto}</p>
                <p className="mt-2 line-clamp-3 flex-1 text-sm text-neutral-600">{c.detalhe}</p>

                <div className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-neutral-400">
                  {c.codigo && <span className="font-mono">{c.codigo}</span>}
                  {c.prazo && <span>· {fmtData(c.prazo)}</span>}
                  {c.quando && <span>· alterado {c.quando}</span>}
                </div>

                <div className="mt-3 flex items-center gap-2 border-t border-neutral-100 pt-3">
                  <Button asChild size="sm" variant="outline" className="border-neutral-300">
                    <Link to={c.modulo}>
                      Abrir
                      <ExternalLink className="ml-1.5 h-3.5 w-3.5" aria-hidden />
                    </Link>
                  </Button>
                  {c.aprovar && (
                    <Button
                      size="sm"
                      className="bg-red-600 text-white hover:bg-red-700"
                      onClick={() => acao('Aprovado.', c.aprovar)}
                    >
                      <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                      Aprovar
                    </Button>
                  )}
                  {c.publicar && (
                    <Button
                      size="sm"
                      className="bg-green-600 text-white hover:bg-green-700"
                      onClick={() => acao('Marcado como publicado.', c.publicar)}
                    >
                      <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                      Publicar
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* ══════════════════════════════════════════════════════════════
          NOVIDADES desde a última visita
          ══════════════════════════════════════════════════════════════ */}
      <section aria-labelledby="novidades-titulo" className="mt-8">
        <h2 id="novidades-titulo" className="flex items-center gap-2 text-xl font-bold">
          <Sparkles className="h-5 w-5 text-amber-500" aria-hidden />
          Novidades
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {visitaAnterior
            ? `O que mudou desde ${new Date(visitaAnterior).toLocaleString('pt-BR')}.`
            : 'Primeira visita registrada — a partir de agora eu marco o que mudou.'}
        </p>

        {comNovidade.length > 0 ? (
          <div className="mt-3 flex snap-x gap-3 overflow-x-auto pb-3" role="list">
            {comNovidade.map((n) => (
              <Link
                key={n.modulo}
                to={n.modulo}
                role="listitem"
                className="group flex w-[210px] shrink-0 snap-start flex-col rounded-xl border border-neutral-200 bg-white p-4 shadow-sm transition hover:border-red-300 hover:shadow"
              >
                <p className="text-sm font-bold">{n.rotulo}</p>
                <p className="mt-2 text-2xl font-bold tabular-nums text-red-600">
                  {n.novos + n.alterados}
                </p>
                <p className="text-xs text-neutral-500">
                  {n.novos > 0 && `${n.novos} novo${n.novos > 1 ? 's' : ''}`}
                  {n.novos > 0 && n.alterados > 0 && ' · '}
                  {n.alterados > 0 && `${n.alterados} alterado${n.alterados > 1 ? 's' : ''}`}
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-red-700 group-hover:underline">
                  Abrir
                  <ArrowRight className="h-3 w-3" aria-hidden />
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-lg border border-neutral-200 bg-white p-5 text-sm text-muted-foreground">
            {visitaAnterior
              ? 'Nada mudou desde a última visita.'
              : 'Ainda não há novidade para comparar.'}
          </p>
        )}
      </section>

      {/* ══════════════════════════════════════════════════════════════
          SUA FILA MAESTRO — pendências operacionais
          ══════════════════════════════════════════════════════════════ */}
      <section aria-labelledby="fila-titulo" className="mt-8">
        <h2 id="fila-titulo" className="flex items-center gap-2 text-xl font-bold">
          <Lightbulb className="h-5 w-5 text-amber-500" aria-hidden />
          Sua fila Maestro
          <Badge className="ml-1 bg-neutral-700 text-white hover:bg-neutral-700">
            {fila.length}
          </Badge>
        </h2>
        <Card className="mt-3 border-neutral-200 shadow-sm">
          <CardContent className="space-y-2 pt-6">
            {carregando ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Carregando…</p>
            ) : !fila.length ? (
              <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
                <CheckCircle2 className="h-4 w-4 text-green-600" aria-hidden />
                Nada pendente aqui.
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
                              ? 'bg-neutral-600 text-white hover:bg-neutral-600'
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
      </section>

      <section aria-labelledby="insights-titulo" className="mt-8">
        <h2 id="insights-titulo" className="mb-3 flex items-center gap-2 text-xl font-bold">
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
