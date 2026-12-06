import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CheckCircle2, Pencil, Plus, Search, XCircle } from 'lucide-react'
import pb from '@/lib/pocketbase/client'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { MODULOS, type Campo, type ModuloConfig } from '@/lib/studio-schema'
import { CategoriasSelect } from '@/components/CategoriasSelect'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

type Any = Record<string, any>

const fmtData = (d?: string) => {
  if (!d) return '—'
  const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '—'
}

const fmtUrl = (u?: string) => {
  if (!u) return '—'
  try {
    const parsed = new URL(u)
    return parsed.host + parsed.pathname.slice(0, 24)
  } catch {
    return u.slice(0, 32)
  }
}

/**
 * Rótulo de um registro de relação. Ordem: o campo indicado pelo módulo,
 * depois os rótulos reais das coleções (title, label_pt, name).
 * O `termo` que existia aqui era do esquema anterior à migração 0018 e
 * fazia a opção aparecer vazia nos selects de relação.
 */
const rotuloDe = (registro: Any, campo?: string) => {
  const base = registro[campo ?? 'title'] ?? registro.label_pt ?? registro.name ?? registro.id
  // Canal: o `code` sozinho fica ambíguo assim que entra outra plataforma
  // (dois "PT" de plataformas diferentes). Mostra "PT · WhatsApp".
  if (campo === 'code' && registro.platform) return String(base) + ' · ' + registro.platform
  return base
}

/** Renderiza o valor de uma coluna da lista conforme o campo. */
function ValorCelula({
  config,
  col,
  registro,
}: {
  config: ModuloConfig
  col: string
  registro: Any
}) {
  const campo = config.campos.find((c) => c.nome === col)
  const bruto = registro[col]

  // Indicador discreto de sync (buffer de rascunho → Supabase via Worker).
  if (col === 'sync_pending') {
    return bruto ? (
      <Badge
        variant="outline"
        className="whitespace-nowrap border-amber-300 bg-amber-50 text-amber-800"
      >
        Pendente
      </Badge>
    ) : (
      <span className="text-neutral-400">—</span>
    )
  }

  if (bruto === undefined || bruto === null || bruto === '') {
    return <span className="text-neutral-400">—</span>
  }

  if (campo?.tipo === 'data') return <span className="whitespace-nowrap">{fmtData(bruto)}</span>
  if (campo?.tipo === 'url')
    return (
      <span className="whitespace-nowrap text-neutral-600" title={String(bruto)}>
        {fmtUrl(String(bruto))}
      </span>
    )
  if (campo?.tipo === 'bool')
    return bruto ? (
      <Badge variant="outline" className="border-green-300 bg-green-50 text-green-800">
        Sim
      </Badge>
    ) : (
      <span className="text-neutral-400">Não</span>
    )

  if (campo?.tipo === 'select') {
    // o banco guarda o identificador; a tela mostra o rótulo em português
    return <span>{campo.opcoesRotulo?.[String(bruto)] ?? String(bruto)}</span>
  }

  if (campo?.tipo === 'relacao') {
    const expandido = registro.expand?.[col]
    return (
      <span className="whitespace-nowrap">
        {expandido ? String(rotuloDe(expandido, campo.rotuloRelacao)) : String(bruto)}
      </span>
    )
  }

  if (campo?.tipo === 'relacao_multi' || campo?.tipo === 'categorias_multi') {
    const ids = Array.isArray(bruto) ? bruto : [bruto]
    const expandido = registro.expand?.[col]
    const lista = Array.isArray(expandido) ? expandido : expandido ? [expandido] : []
    if (lista.length) {
      const rotulos = lista.map((r: Any) =>
        campo.tipo === 'categorias_multi'
          ? String(r.label_pt ?? r.slug ?? r.id)
          : String(rotuloDe(r, campo.rotuloRelacao)),
      )
      return (
        <span className="whitespace-nowrap" title={rotulos.join(', ')}>
          {rotulos.slice(0, 2).join(', ')}
          {rotulos.length > 2 && ` +${rotulos.length - 2}`}
        </span>
      )
    }
    return <span className="whitespace-nowrap">{ids.length} vínculo(s)</span>
  }

  if (campo?.tipo === 'multi') {
    const v = Array.isArray(bruto) ? bruto : [bruto]
    return <span className="whitespace-nowrap">{v.join(', ')}</span>
  }

  if (campo?.tipo === 'numero') return <span className="tabular-nums">{String(bruto)}</span>

  const texto = String(bruto)
  return (
    <span className="block max-w-[280px] truncate" title={texto}>
      {texto}
    </span>
  )
}

/** Modal de criação/edição de um registro de qualquer módulo. */
function FormRegistro({
  config,
  registro,
  onFechar,
}: {
  config: ModuloConfig
  registro: Any | null
  onFechar: () => void
}) {
  const qc = useQueryClient()
  const editando = !!registro
  const [valores, setValores] = useState<Any>(() => {
    const inicial: Any = {}
    for (const c of config.campos) {
      inicial[c.nome] =
        registro?.[c.nome] ??
        (c.tipo === 'multi' || c.tipo === 'categorias_multi' || c.tipo === 'relacao_multi'
          ? []
          : c.tipo === 'bool'
            ? false
            : '')
    }
    return inicial
  })
  const [erro, setErro] = useState('')

  // Opções das relações usadas por este módulo (uma busca por coleção).
  //
  // `bloquearInativos`: a relação só oferece registros ATIVOS. É o caso de
  // Ofertas → Experiência: uma experiência esgotada ou expirada fica
  // `inativa`, e conteúdo não se faz para experiência inativa (Daniel,
  // 06/12/2026). O registro que já aponta para ela continua legível — o que
  // fica barrado é escolher de novo.
  const relacoes = config.campos.filter((c) => c.tipo === 'relacao' || c.tipo === 'relacao_multi')
  const dadosRelacoes = useQuery({
    queryKey: [
      'relacoes',
      config.colecao,
      relacoes
        .filter((r) => r.bloquearInativos)
        .map((r) => r.colecao)
        .join(','),
    ],
    queryFn: async () => {
      const mapa: Record<string, Any[]> = {}
      for (const r of relacoes) {
        let lista = (await pb
          .collection(r.colecao!)
          .getFullList({ sort: '-created' })) as unknown as Any[]
        if (r.bloquearInativos) {
          lista = lista.filter((reg) => reg.status !== 'inativa')
        }
        mapa[r.colecao!] = lista
      }
      return mapa
    },
    enabled: relacoes.length > 0,
  })

  const salvar = useMutation({
    mutationFn: async () => {
      const payload: Any = {}
      for (const c of config.campos) {
        if (c.sistema) continue // campos de sistema (ex: sync_pending) nunca vão no form
        const v = valores[c.nome]
        if (c.tipo === 'numero') payload[c.nome] = v === '' || v === null ? null : Number(v)
        else if (c.tipo === 'multi' || c.tipo === 'categorias_multi' || c.tipo === 'relacao_multi')
          // relação múltipla é lista de ids: mandar string quebraria o PATCH
          payload[c.nome] = Array.isArray(v) ? v : v ? [v] : []
        else payload[c.nome] = v === '' ? '' : v
      }
      if (editando) await pb.collection(config.colecao).update(registro!.id, payload)
      else await pb.collection(config.colecao).create(payload)
    },
    onSuccess: () => {
      toast.success(editando ? 'Registro atualizado.' : 'Registro criado.')
      qc.invalidateQueries({ queryKey: ['modulo'] })
      qc.invalidateQueries({ queryKey: ['relacoes'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      onFechar()
    },
    onError: (e) => setErro(getErrorMessage(e)),
  })

  useEffect(() => {
    setErro('')
  }, [registro])

  const set = (nome: string, valor: unknown) => setValores((v) => ({ ...v, [nome]: valor }))

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    setErro('')
    salvar.mutate()
  }

  const inputId = (nome: string) => `campo-${config.colecao}-${nome}`

  return (
    <form onSubmit={enviar} className="space-y-4">
      {config.campos
        .filter((c) => !c.sistema)
        .map((c) => {
          const id = inputId(c.nome)
          const v = valores[c.nome]
          return (
            <div key={c.nome} className={c.larga ? '' : 'grid gap-1.5'}>
              <Label htmlFor={id} className="mb-1.5 block">
                {c.rotulo}
                {c.obrigatorio && <span className="ml-1 text-red-600">*</span>}
              </Label>

              {c.tipo === 'bool' ? (
                <div className="flex items-center gap-2">
                  <Switch
                    id={id}
                    checked={!!v}
                    onCheckedChange={(checado) => set(c.nome, checado)}
                  />
                  <span className="text-sm text-neutral-600">{v ? 'Sim' : 'Não'}</span>
                </div>
              ) : c.tipo === 'textarea' ? (
                <Textarea
                  id={id}
                  value={(v as string) || ''}
                  onChange={(e) => set(c.nome, e.target.value)}
                  rows={4}
                  placeholder={c.placeholder}
                />
              ) : c.tipo === 'select' ? (
                <Select value={(v as string) || ''} onValueChange={(valor) => set(c.nome, valor)}>
                  <SelectTrigger id={id} className="w-full">
                    {/* O valor gravado é o identificador (em inglês, no caso
                        do Pilar AEC). Sem este mapa o Select abriria vazio. */}
                    <SelectValue placeholder="Selecione">
                      {c.opcoesRotulo?.[String(v)] ?? (v as string) ?? undefined}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {(c.opcoes || []).map((op) => (
                      <SelectItem key={op} value={op}>
                        {c.opcoesRotulo?.[op] ?? op}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : c.tipo === 'multi' ? (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={c.rotulo}>
                  {(c.opcoes || []).map((op) => {
                    const ativo = ((v as string[]) || []).includes(op)
                    return (
                      <button
                        type="button"
                        key={op}
                        aria-pressed={ativo}
                        onClick={() =>
                          set(
                            c.nome,
                            ativo
                              ? ((v as string[]) || []).filter((x) => x !== op)
                              : [...((v as string[]) || []), op],
                          )
                        }
                        className={
                          ativo
                            ? 'rounded-full border border-red-600 bg-red-600 px-3 py-1 text-xs font-medium text-white'
                            : 'rounded-full border border-neutral-300 px-3 py-1 text-xs font-medium text-neutral-700 hover:border-red-300'
                        }
                      >
                        {op}
                      </button>
                    )
                  })}
                </div>
              ) : c.tipo === 'categorias_multi' ? (
                <CategoriasSelect value={(v as string[]) || []} onChange={set} />
              ) : c.tipo === 'relacao' ? (
                <Select value={(v as string) || undefined} onValueChange={set}>
                  <SelectTrigger id={id} className="w-full">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {dadosRelacoes.isLoading ? (
                      <div className="px-3 py-2 text-sm text-muted-foreground">
                        Carregando opções…
                      </div>
                    ) : !(dadosRelacoes.data?.[c.colecao!] || []).length ? (
                      <div className="px-3 py-2 text-sm text-muted-foreground">
                        {c.bloquearInativos
                          ? 'Nenhuma opção ativa em "' +
                            c.colecao +
                            '". Registro esgotado ou expirado fica inativo e não recebe conteúdo.'
                          : 'Nenhum registro em "' +
                            c.colecao +
                            '" ainda — cadastre um antes de preencher este campo.'}
                      </div>
                    ) : (
                      (dadosRelacoes.data?.[c.colecao!] || []).map((r: Any) => (
                        <SelectItem key={r.id} value={r.id}>
                          {String(rotuloDe(r, c.rotuloRelacao))}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              ) : c.tipo === 'relacao_multi' ? (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={c.rotulo}>
                  {(dadosRelacoes.data?.[c.colecao!] || []).map((r: Any) => {
                    const rotuloR = String(rotuloDe(r, c.rotuloRelacao))
                    const ativos = (v as string[]) || []
                    const ativo = ativos.includes(r.id)
                    return (
                      <button
                        type="button"
                        key={r.id}
                        aria-pressed={ativo}
                        onClick={() =>
                          set(ativo ? ativos.filter((x) => x !== r.id) : [...ativos, r.id])
                        }
                        className={
                          ativo
                            ? 'rounded-full border border-red-600 bg-red-600 px-3 py-1 text-xs font-medium text-white'
                            : 'rounded-full border border-neutral-300 px-3 py-1 text-xs font-medium text-neutral-700 hover:border-red-300'
                        }
                      >
                        {rotuloR}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <Input
                  id={id}
                  type={
                    c.tipo === 'numero'
                      ? 'number'
                      : c.tipo === 'data'
                        ? 'date'
                        : c.tipo === 'url'
                          ? 'url'
                          : 'text'
                  }
                  value={
                    c.tipo === 'data' && typeof v === 'string'
                      ? v.slice(0, 10)
                      : (v as string) || ''
                  }
                  onChange={(e) => set(c.nome, e.target.value)}
                  placeholder={c.placeholder}
                />
              )}
            </div>
          )
        })}

      {erro && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800"
        >
          {erro}
        </div>
      )}

      <DialogFooter className="gap-2">
        <Button type="button" variant="ghost" onClick={onFechar}>
          <XCircle className="mr-1.5 h-4 w-4" aria-hidden />
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={salvar.isPending}
          className="bg-red-600 text-white hover:bg-red-700"
        >
          <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden />
          {salvar.isPending ? 'Salvando…' : editando ? 'Salvar alterações' : 'Criar'}
        </Button>
      </DialogFooter>
    </form>
  )
}

/**
 * PainelRevisao — a tela de decidir de uma publicação.
 *
 * Pedido do Daniel (06/12/2026):
 *   "O que falta é o modal/botão de 'não aprovado' ... eu posso justificar
 *    porque não aprovei e volta para a fila de produção para corrigir para
 *    quem fez (inclusive o bot) e posso colocar as notas."
 *   "Para quando aprovo, o sistema deve me apresentar o conteúdo para copiar
 *    para que eu possa publicar ou agendar."
 *   "...duas etapas: aprovado, que libera conteúdo pronto para copiar e
 *    colar, com passo a passo completo de como fazer no canal ... e depois
 *    que esse processo é feito, seria legal ter uma coluna de realizado."
 *
 * Estrutura, de cima para baixo:
 *   1. SITUAÇÃO — aguardando aprovação, aprovado ou realizado.
 *   2. O CONTEÚDO — o texto exato para copiar. Se estiver vazio, a tela DIZ
 *      isso; não deixa a pessoa achar que é falha de tela (6 das 9
 *      publicações estão sem corpo).
 *   3. COMO PUBLICAR — o passo a passo do canal, com a hora sugerida.
 *   4. DECISÃO — aprovar, não aprovar com motivo, ou marcar como realizado.
 *
 * AO APROVAR O PAINEL NÃO FECHA. Descoberto testando: fechar obrigava a
 * reabrir o card para copiar o texto — o oposto do que ele pediu. Agora
 * aprovar mantém o painel aberto, já em estado "aprovado", com o texto à mão.
 *
 * "Não aprovado" volta o status para `rascunho` e soma em `revision`: o
 * motivo fica em `review_note`, que é o que quem produziu lê ao reabrir.
 * Ver a migração 0065 para o porquê de não criar um 5º status.
 */

const PLATAFORMAS_WHATSAPP = 'WhatsApp'

/** Passo a passo por plataforma. Texto, não estrutura: muda com o canal. */
function passosDePublicacao(plataforma?: string, canal?: string): string[] {
  if (!plataforma || plataforma === PLATAFORMAS_WHATSAPP) {
    return [
      'Abra o WhatsApp e entre no canal "' + (canal || 'da Figaro XP') + '".',
      'Toque em Publicar / Nova atualização do canal.',
      'Cole o texto abaixo inteiro — não corte a última linha, é ela que traz o link.',
      'Confira o link do Concierge antes de publicar: é ele que leva ao atendimento.',
      'Publique e volte aqui para marcar como realizado.',
    ]
  }
  if (plataforma === 'Instagram') {
    return [
      'Abra o Instagram do perfil "' + (canal || '') + '".',
      'Crie o post (imagem ou carrossel) e cole a legenda abaixo.',
      'Se a peça tiver stories, publique a sequência na mesma hora.',
      'Publique e volte aqui para marcar como realizado.',
    ]
  }
  return [
    'Abra a plataforma "' + (plataforma || 'do canal') + '".',
    'Cole o texto abaixo no campo de publicação.',
    'Publique e volte aqui para marcar como realizado.',
  ]
}

const fmtDataHora = (d?: string, hora?: string) => {
  if (!d) return 'sem data'
  const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/)
  const dia = m ? `${m[3]}/${m[2]}/${m[1]}` : '—'
  return hora ? `${dia} às ${hora}` : dia
}

function Situacao({ publicacao }: { publicacao: Any }) {
  const status = publicacao.status
  const realizado = !!publicacao.realized_at

  if (realizado) {
    return (
      <div className="rounded-lg border border-green-300 bg-green-50 p-3 text-sm text-green-900">
        <strong>Realizado</strong> em {fmtDataHora(publicacao.realized_at)}.
        {publicacao.realized_note ? ' ' + publicacao.realized_note : ''}
      </div>
    )
  }
  if (status === 'publicado') {
    return (
      <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
        <strong>Marcado como publicado</strong>, mas ainda sem confirmação de que saiu no canal.
        Marque como realizado depois de colar.
      </div>
    )
  }
  if (status === 'aprovado') {
    return (
      <div className="rounded-lg border border-blue-300 bg-blue-50 p-3 text-sm text-blue-900">
        <strong>Aprovado.</strong> Copie o texto, publique no canal e marque como realizado.
        {publicacao.scheduled_time ? ' Hora sugerida: ' + publicacao.scheduled_time + '.' : ''}
      </div>
    )
  }
  if (status === 'rascunho' && (publicacao.revision || 0) > 0) {
    return (
      <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">
        <strong>Voltou para produção</strong> ({publicacao.revision}ª revisão).
        {publicacao.review_note ? ' Motivo: ' + publicacao.review_note : ''}
      </div>
    )
  }
  return (
    <div className="rounded-lg border border-neutral-300 bg-neutral-50 p-3 text-sm text-neutral-700">
      <strong>Rascunho.</strong> Aguardando a primeira decisão.
    </div>
  )
}

export function PainelRevisao({
  publicacao: publicacaoInicial,
  onFechar,
  onEditar,
  onAtualizado,
}: {
  publicacao: Any
  onFechar: () => void
  /** Abre o formulário completo — para corrigir o texto sem sair da tela. */
  onEditar?: () => void
  /** Avisa a página para recarregar a lista depois de uma decisão. */
  onAtualizado?: () => void
}) {
  const qc = useQueryClient()
  const [decisao, setDecisao] = useState<'aprovar' | 'reprovar' | 'realizar' | null>(null)
  const [motivo, setMotivo] = useState('')
  const [aviso, setAviso] = useState('')

  // Estado local do registro: aprovar NÃO fecha o painel (ver comentário do
  // componente), então ele precisa refletir o novo status sem recarregar.
  const [pub, setPub] = useState<Any>(publicacaoInicial)
  const publicacao = pub

  const corpo = String(publicacao.body || '')
  const canal = publicacao.expand?.channel
  const passos = passosDePublicacao(canal?.platform, canal?.title || canal?.code)

  const invalidar = () => {
    qc.invalidateQueries({ queryKey: ['modulo'] })
    qc.invalidateQueries({ queryKey: ['dashboard'] })
    qc.invalidateQueries({ queryKey: ['relacoes'] })
  }

  type Resultado = { mensagem: string; fechar: boolean; publicacao?: Any }

  const aplicar = useMutation<Resultado | undefined>({
    mutationFn: async () => {
      if (!decisao) return
      const agora = new Date().toISOString()

      if (decisao === 'aprovar') {
        await pb.collection('publications').update(publicacao.id, {
          status: 'aprovado',
          approved_at: agora,
          reviewed_at: agora,
          review_note: motivo.trim(),
        })
        return {
          mensagem: 'Aprovado. O texto está aqui para copiar.',
          fechar: false,
          publicacao: {
            ...publicacao,
            status: 'aprovado',
            approved_at: agora,
            reviewed_at: agora,
            review_note: motivo.trim(),
          },
        }
      }

      if (decisao === 'reprovar') {
        if (!motivo.trim()) {
          throw new Error('Escreva o motivo: é ele que volta para quem produziu.')
        }
        const revisaoAtual = Number(publicacao.revision || 0)
        await pb.collection('publications').update(publicacao.id, {
          status: 'rascunho',
          reviewed_at: agora,
          review_note: motivo.trim(),
          revision: revisaoAtual + 1,
          approved_at: '',
        })
        return {
          mensagem: 'Não aprovado. Voltou para produção com o motivo.',
          fechar: true,
        }
      }

      // realizar: confirma que saiu no canal
      await pb.collection('publications').update(publicacao.id, {
        status: 'publicado',
        published_at: publicacao.published_at || agora,
        realized_at: agora,
        realized_note: motivo.trim(),
      })
      return { mensagem: 'Marcado como realizado.', fechar: true }
    },
    onSuccess: (resultado) => {
      if (resultado?.mensagem) toast.success(resultado.mensagem)
      invalidar()
      onAtualizado?.()

      if (resultado?.fechar) {
        onFechar()
        return
      }

      // Aprovado: o painel FICA ABERTO, já no estado aprovado, com o texto
      // à mão para copiar. É o que o Daniel pediu.
      if (resultado?.publicacao) setPub(resultado.publicacao)
      setDecisao(null)
      setMotivo('')
    },
    onError: (e) => setAviso(getErrorMessage(e)),
  })

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(corpo)
      toast.success('Texto copiado.')
    } catch {
      toast.error('O navegador não deixou copiar. Selecione o texto e copie à mão.')
    }
  }

  const podeRealizar = publicacao.status === 'aprovado' || publicacao.status === 'publicado'

  return (
    <Dialog open onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="max-h-[92dvh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="pr-6 leading-snug">{publicacao.title}</DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {publicacao.tracking_code && (
              <span className="font-mono text-xs">{publicacao.tracking_code}</span>
            )}
            {canal && <span>{canal.title || canal.code}</span>}
            {canal?.platform && <span>{canal.platform}</span>}
            <span>{fmtDataHora(publicacao.scheduled_for, publicacao.scheduled_time)}</span>
            {publicacao.validation && <span>validação: {publicacao.validation}</span>}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <Situacao publicacao={publicacao} />

          {/* ── 2. O CONTEÚDO ─────────────────────────────────────── */}
          <section>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">Conteúdo para copiar</h3>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="border-red-600 text-red-600 hover:bg-red-50"
                onClick={copiar}
                disabled={!corpo}
              >
                Copiar texto
              </Button>
            </div>
            {corpo ? (
              <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg border border-neutral-200 bg-neutral-50 p-3 font-sans text-sm leading-relaxed">
                {corpo}
              </pre>
            ) : (
              <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800">
                <p className="font-semibold">Esta publicação não tem texto cadastrado.</p>
                <p className="mt-1">
                  Não é falha da tela: o campo de corpo está vazio no banco. Quem produziu precisa
                  escrever o texto antes de você aprovar — ou você mesmo pode escrever no botão
                  “Editar tudo”, abaixo.
                </p>
              </div>
            )}
          </section>

          {/* ── 3. COMO PUBLICAR ──────────────────────────────────── */}
          <section>
            <h3 className="mb-2 text-sm font-bold">Como publicar neste canal</h3>
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-neutral-700">
              {passos.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ol>
            {publicacao.scheduled_time && (
              <p className="mt-2 text-sm text-neutral-600">
                Hora sugerida pelo conteúdo: <strong>{publicacao.scheduled_time}</strong>
              </p>
            )}
          </section>

          {/* ── 4. DECISÃO ────────────────────────────────────────── */}
          <section className="rounded-lg border border-neutral-200 p-4">
            <h3 className="mb-3 text-sm font-bold">Sua decisão</h3>

            {!decisao ? (
              <div className="flex flex-wrap gap-2">
                {publicacao.status !== 'aprovado' && publicacao.status !== 'publicado' && (
                  <Button
                    type="button"
                    className="bg-green-600 text-white hover:bg-green-700"
                    onClick={() => setDecisao('aprovar')}
                  >
                    <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden />
                    Aprovar
                  </Button>
                )}
                {publicacao.status !== 'publicado' && publicacao.status !== 'descartado' && (
                  <Button
                    type="button"
                    variant="outline"
                    className="border-red-600 text-red-600 hover:bg-red-50"
                    onClick={() => setDecisao('reprovar')}
                  >
                    <XCircle className="mr-1.5 h-4 w-4" aria-hidden />
                    Não aprovar
                  </Button>
                )}
                {podeRealizar && (
                  <Button
                    type="button"
                    className="bg-blue-600 text-white hover:bg-blue-700"
                    onClick={() => setDecisao('realizar')}
                  >
                    <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden />
                    Marcar como realizado
                  </Button>
                )}
              </div>
            ) : (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  setAviso('')
                  aplicar.mutate()
                }}
              >
                <p className="text-sm font-semibold">
                  {decisao === 'aprovar'
                    ? 'Aprovar esta publicação'
                    : decisao === 'reprovar'
                      ? 'Não aprovar — o motivo volta para quem produziu'
                      : 'Confirmar que saiu no canal'}
                </p>
                <div>
                  <Label htmlFor="motivo-revisao" className="mb-1.5 block">
                    {decisao === 'reprovar'
                      ? 'Por que não aprovo (obrigatório)'
                      : 'Observação (opcional)'}
                  </Label>
                  <Textarea
                    id="motivo-revisao"
                    value={motivo}
                    onChange={(e) => setMotivo(e.target.value)}
                    rows={3}
                    placeholder={
                      decisao === 'reprovar'
                        ? 'Ex.: falta o preço e a data de validade da oferta; o tom está genérico.'
                        : decisao === 'realizar'
                          ? 'Ex.: publiquei no canal PT às 18h05.'
                          : 'Ex.: aprovado, pode publicar hoje às 18h.'
                    }
                  />
                </div>

                {aviso && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800"
                  >
                    {aviso}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="submit"
                    disabled={aplicar.isPending}
                    className={
                      decisao === 'reprovar'
                        ? 'bg-red-600 text-white hover:bg-red-700'
                        : decisao === 'realizar'
                          ? 'bg-blue-600 text-white hover:bg-blue-700'
                          : 'bg-green-600 text-white hover:bg-green-700'
                    }
                  >
                    {aplicar.isPending
                      ? 'Salvando…'
                      : decisao === 'reprovar'
                        ? 'Confirmar não aprovado'
                        : decisao === 'realizar'
                          ? 'Confirmar realizado'
                          : 'Confirmar aprovação'}
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setDecisao(null)}>
                    Voltar
                  </Button>
                </div>
              </form>
            )}

            {publicacao.review_note && !decisao && (
              <p className="mt-3 rounded bg-neutral-50 p-3 text-sm text-neutral-600">
                <strong>Última observação:</strong> {publicacao.review_note}
              </p>
            )}
          </section>

          <DialogFooter className="gap-2">
            {onEditar && (
              <Button type="button" variant="outline" onClick={onEditar}>
                <Pencil className="mr-1.5 h-4 w-4" aria-hidden />
                Editar tudo
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={onFechar}>
              Fechar
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Mensagem clara quando a chave do wrapper não existe em MODULOS — no lugar de
 * um crash de runtime (tela branca). */
function ConfigFaltando({ chave }: { chave: string }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 lg:px-8">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight">Módulo indisponível</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          A configuração do módulo “{chave}” não foi encontrada. A chave usada pelo wrapper em{' '}
          <code>src/pages</code> precisa existir em <code>MODULOS</code>, em{' '}
          <code>src/lib/studio-schema.ts</code>.
        </p>
      </header>
    </div>
  )
}

/** Página de módulo CRUD: lista, filtros, busca, novo e editar (modal). */
function PaginaModulo({ config }: { config: ModuloConfig }) {
  const [busca, setBusca] = useState('')
  const [filtros, setFiltros] = useState<Record<string, string>>({})
  const [aberto, setAberto] = useState(false)
  const [editando, setEditando] = useState<Any | null>(null)
  // Duas telas para o mesmo registro em Materiais:
  //   'revisao' — decide e publica (o fluxo do Maestro)
  //   'edicao'  — mexe em todos os campos (o formulário genérico)
  // Pedido do Daniel (06/12): o card tem de abrir o conteúdo para copiar e
  // decidir, não um formulário de 25 campos.
  const [modo, setModo] = useState<'revisao' | 'edicao'>('edicao')

  // Abrir direto num registro: `?registro=<id>`.
  //
  // É o que faz o card do Dashboard levar a pessoa EXATAMENTE no item, em vez
  // de na lista: com a lista longa, "abrir a tela" custa procurar — e o
  // pedido foi não perder o timing do que precisa ser feito.
  const [parametros, setParametros] = useSearchParams()
  const idParaAbrir = parametros.get('registro')
  // O efeito que consome `idParaAbrir` fica DEPOIS de `lista`, porque usa
  // `lista.data`: aqui em cima ele estaria em TDZ e quebraria a tela.

  const lista = useQuery({
    queryKey: ['modulo', config.colecao],
    // Nada é engolido: o status HTTP e a mensagem crua do PocketBase vão
    // para a tela e para o console. Antes, falha de leitura e coleção vazia
    // tinham exatamente a mesma aparência ("nenhum registro").
    queryFn: async () => {
      try {
        return (await pb.collection(config.colecao).getFullList({
          sort: config.ordenar,
          expand: config.expandir,
        })) as unknown as Any[]
      } catch (e: any) {
        const status = e?.status ?? e?.statusCode ?? '?'
        const msg =
          e?.response?.message ?? e?.message ?? (typeof e === 'string' ? e : 'erro desconhecido')
        const dados = e?.response?.data ? JSON.stringify(e.response.data) : ''
        console.error('[lista] ' + config.colecao + ' falhou', status, msg, dados)
        throw new Error('HTTP ' + status + ' — ' + msg + (dados ? ' — ' + dados : ''))
      }
    },
    retry: false,
  })

  // Consome `?registro=` uma vez e limpa o parâmetro, para que fechar o modal
  // não o reabra. Só roda quando os dados já chegaram.
  useEffect(() => {
    if (!idParaAbrir) return
    if (!lista.data) return
    const alvo = lista.data.find((r) => r.id === idParaAbrir)
    if (alvo) {
      setEditando(alvo)
      setModo(temFluxoDeAprovacao(config.colecao) ? 'revisao' : 'edicao')
      setAberto(true)
    }
    const proximos = new URLSearchParams(parametros)
    proximos.delete('registro')
    setParametros(proximos, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idParaAbrir, lista.data])

  const registros = useMemo(() => {
    let rs = lista.data || []
    for (const [campo, valor] of Object.entries(filtros)) {
      if (valor) rs = rs.filter((r) => r[campo] === valor)
    }
    if (busca.trim()) {
      const t = busca.toLowerCase()
      rs = rs.filter((r) =>
        config.busca.some((c) =>
          String(r[c] ?? '')
            .toLowerCase()
            .includes(t),
        ),
      )
    }
    return rs
  }, [lista.data, filtros, busca, config])

  const opcoesFiltro = useMemo(() => {
    const mapa: Record<string, string[]> = {}
    for (const f of config.filtros) {
      mapa[f] = config.campos.find((c) => c.nome === f)?.opcoes || []
    }
    return mapa
  }, [config])

  const rotuloColuna = (col: string) => {
    const campo = config.campos.find((c) => c.nome === col)
    return campo?.rotulo || col
  }

  const temFiltrosAtivos = busca.trim() !== '' || Object.values(filtros).some(Boolean)

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 lg:px-8">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{config.titulo}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{config.subtitulo}</p>
        </div>
        <Badge variant="outline" className="border-neutral-300 text-neutral-600">
          {lista.data?.length ?? 0} registro(s)
        </Badge>
      </header>

      <Card className="border-neutral-200 shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                aria-hidden
              />
              <Input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar…"
                className="pl-9"
                aria-label="Buscar registros"
              />
            </div>

            {config.filtros.map((f) => {
              const campo = config.campos.find((c) => c.nome === f)
              return (
                <Select
                  key={f}
                  value={filtros[f] || 'todos'}
                  onValueChange={(valor) =>
                    setFiltros((atual) => ({ ...atual, [f]: valor === 'todos' ? '' : valor }))
                  }
                >
                  <SelectTrigger
                    className="w-[170px]"
                    aria-label={`Filtrar por ${rotuloColuna(f)}`}
                  >
                    <SelectValue placeholder={rotuloColuna(f)} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos — {rotuloColuna(f)}</SelectItem>
                    {(opcoesFiltro[f] || []).map((op) => (
                      <SelectItem key={op} value={op}>
                        {campo?.opcoesRotulo?.[op] ?? op}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )
            })}

            {temFiltrosAtivos && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setBusca('')
                  setFiltros({})
                }}
              >
                Limpar
              </Button>
            )}
            <Button
              onClick={() => {
                setEditando(null)
                setModo('edicao')
                setAberto(true)
              }}
              className="ml-auto bg-red-600 text-white hover:bg-red-700"
            >
              <Plus className="mr-1.5 h-4 w-4" aria-hidden />
              Novo
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {lista.isLoading ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Carregando…</p>
          ) : lista.isError ? (
            <div
              role="alert"
              className="my-8 rounded-lg border border-red-300 bg-red-50 p-5 text-sm text-red-800"
            >
              <p className="font-semibold">Não foi possível ler “{config.titulo}”.</p>
              <p className="mt-1">
                A consulta falhou — isto <strong>não</strong> significa que não há registros. Os
                dados podem existir e a leitura estar quebrada.
              </p>
              <p className="mt-2 break-words rounded bg-white/70 p-2 font-mono text-xs">
                {getErrorMessage(lista.error)}
              </p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => lista.refetch()}>
                Tentar de novo
              </Button>
            </div>
          ) : !registros.length ? (
            <div className="py-14 text-center">
              <p className="text-sm font-medium text-neutral-700">Nenhum registro ainda</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {temFiltrosAtivos
                  ? 'Nada corresponde aos filtros ativos — limpe a busca ou os filtros.'
                  : 'Crie o primeiro registro com o botão “Novo” acima.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    {config.colunas.map((col) => (
                      <TableHead key={col} className="whitespace-nowrap">
                        {rotuloColuna(col)}
                      </TableHead>
                    ))}
                    <TableHead className="w-12">
                      <span className="sr-only">Ações</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {registros.map((r) => (
                    <TableRow key={r.id} className="odd:bg-red-50/40">
                      {config.colunas.map((col) => (
                        <TableCell key={col} className="text-sm">
                          <ValorCelula config={config} col={col} registro={r} />
                        </TableCell>
                      ))}
                      <TableCell>
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-red-600 text-red-600 hover:bg-red-50 hover:text-red-700"
                          onClick={() => {
                            setEditando(r)
                            setModo(temFluxoDeAprovacao(config.colecao) ? 'revisao' : 'edicao')
                            setAberto(true)
                          }}
                        >
                          <Pencil className="mr-1 h-3.5 w-3.5" aria-hidden />
                          Abrir
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {aberto && modo === 'revisao' && editando ? (
        <PainelRevisao
          publicacao={editando}
          onFechar={() => {
            setAberto(false)
            setEditando(null)
          }}
          onEditar={() => setModo('edicao')}
          onAtualizado={() => lista.refetch()}
        />
      ) : null}

      <Dialog
        open={aberto && modo === 'edicao'}
        onOpenChange={(o) => {
          setAberto(o)
          if (!o) setEditando(null)
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editando
                ? `Editar ${config.titulo.toLowerCase()}`
                : `Novo registro — ${config.titulo}`}
            </DialogTitle>
            <DialogDescription>
              {editando
                ? 'Altere os campos e salve para atualizar o registro.'
                : 'Preencha os campos para criar o registro.'}
            </DialogDescription>
          </DialogHeader>
          <FormRegistro
            key={editando?.id ?? 'novo'}
            config={config}
            registro={editando}
            onFechar={() => {
              setAberto(false)
              setEditando(null)
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}

/**
 * Coleções com fluxo de aprovação: abrem no painel de decisão, não no
 * formulário de campos. Hoje só `publications` — é onde o Maestro aprova e
 * publica. As outras continuam abrindo no formulário normal.
 */
const temFluxoDeAprovacao = (colecao: string) => colecao === 'publications'

/** Ponto de entrada: valida a chave contra MODULOS antes de montar os hooks. */
export default function ModuloPage({ chave }: { chave: string }) {
  const config = MODULOS[chave]
  if (!config) return <ConfigFaltando chave={chave} />
  return <PaginaModulo config={config} />
}

export { fmtData, fmtUrl }
