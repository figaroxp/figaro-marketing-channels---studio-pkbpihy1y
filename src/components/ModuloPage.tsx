import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CheckCircle2, Pencil, Plus, Search, XCircle } from 'lucide-react'
import pb from '@/lib/pocketbase/client'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { extractFieldErrors } from '@/lib/pocketbase/errors'
import { MODULOS, type Campo, type ModuloConfig } from '@/lib/studio-schema'
import { CategoriasSelect } from '@/components/CategoriasSelect'
import { BlocosEditor, type Bloco } from '@/components/BlocosEditor'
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
      // Um campo `select` obrigatório que abre vazio bloqueia a gravação com
      // erro genérico — foi assim que a criação de Matéria falhou no teste de
      // 08/12 mesmo com título e slug preenchidos. Obrigatório abre no PRIMEIRO
      // valor válido; o resto abre vazio.
      const primeiraOpcao = c.obrigatorio && c.tipo === 'select' ? (c.opcoes?.[0] ?? '') : ''
      inicial[c.nome] =
        registro?.[c.nome] ??
        (c.tipo === 'multi' || c.tipo === 'categorias_multi' || c.tipo === 'relacao_multi'
          ? []
          : c.tipo === 'bool'
            ? false
            : primeiraOpcao)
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
      // Upload precisa de FormData: um File dentro de JSON vira "{}" e o
      // PocketBase grava a mídia sem arquivo. Só usa FormData quando existe
      // arquivo escolhido; o resto continua JSON puro (mais simples de depurar).
      const form = new FormData()
      let temArquivo = false

      for (const c of config.campos) {
        if (c.sistema) continue // campos de sistema (ex: sync_pending) nunca vão no form
        const v = valores[c.nome]

        if (c.tipo === 'arquivo') {
          if (v instanceof File) {
            temArquivo = true
            form.append(c.nome, v)
          }
          continue // sem arquivo escolhido, não manda nada (não apaga o atual)
        }

        if (c.tipo === 'body_blocks') {
          // O campo é uma LISTA. Mandar '' (string vazia) é recusado pelo hook
          // com "body_blocks precisa ser uma lista de blocos, não texto" — e
          // era exatamente o que acontecia ao criar matéria sem bloco: o
          // valor inicial é '' e caía no ramo genérico. Provado por HTTP em
          // 08/12: '' dá 400, [] dá 200.
          payload[c.nome] = Array.isArray(v) ? v : []
        } else if (c.tipo === 'numero') payload[c.nome] = v === '' || v === null ? null : Number(v)
        else if (c.tipo === 'multi' || c.tipo === 'categorias_multi' || c.tipo === 'relacao_multi')
          // relação múltipla é lista de ids: mandar string quebraria o PATCH
          payload[c.nome] = Array.isArray(v) ? v : v ? [v] : []
        else payload[c.nome] = v === '' ? '' : v
      }

      if (temArquivo) {
        for (const chave of Object.keys(payload)) {
          const valor = payload[chave]
          // `body_blocks` é uma LISTA DE OBJETOS. Com FormData, `String(objeto)`
          // vira "[object Object]" e o corpo da matéria chega vazio ao banco —
          // e como o upload da capa força FormData, isso aconteceria sempre que
          // houvesse capa. Vai como JSON numa chave só.
          if (chave === 'body_blocks') {
            form.append(chave, JSON.stringify(valor ?? []))
            continue
          }
          if (Array.isArray(valor)) valor.forEach((x) => form.append(chave + '[]', String(x)))
          else if (valor !== null && valor !== undefined) form.append(chave, String(valor))
        }
        if (editando) await pb.collection(config.colecao).update(registro!.id, form)
        else await pb.collection(config.colecao).create(form)
      } else if (editando) {
        await pb.collection(config.colecao).update(registro!.id, payload)
      } else {
        await pb.collection(config.colecao).create(payload)
      }
    },
    onSuccess: () => {
      toast.success(editando ? 'Registro atualizado.' : 'Registro criado.')
      qc.invalidateQueries({ queryKey: ['modulo'] })
      qc.invalidateQueries({ queryKey: ['relacoes'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      onFechar()
    },
    onError: (e) => {
      // "Something went wrong." NÃO é a mensagem do PocketBase — é o que sobra
      // quando a resposta de erro não traz `data` por campo. Nesse caso o
      // detalhe (error.message e o status) fica escondido e a tela vira um
      // beco sem saída: o modal não fecha, nada é gravado e ninguém sabe por
      // quê. Foi o que aconteceu na criação de Matéria em 08/12.
      const generico = getErrorMessage(e)
      let detalhe = ''
      const qualquer = e as Any
      if (qualquer && qualquer.status) detalhe += ` [HTTP ${qualquer.status}]`
      if (qualquer && qualquer.response && qualquer.response.message) {
        detalhe += ` ${qualquer.response.message}`
      }
      // campos recusados, quando existirem
      const campos = extractFieldErrors(e)
      const lista = Object.keys(campos)
        .map((k) => `${k}: ${campos[k]}`)
        .join(' · ')
      setErro(`${generico}${detalhe}${lista ? ` — ${lista}` : ''}`)
    },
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
              ) : c.tipo === 'arquivo' ? (
                <div className="space-y-2">
                  <Input
                    id={id}
                    type="file"
                    accept={c.aceita}
                    onChange={(e) => set(c.nome, e.target.files?.[0] ?? '')}
                  />
                  {/* Edição: o arquivo atual não volta para o input, então
                      dizemos o que está gravado e que escolher outro troca. */}
                  {editando && registro?.[c.nome] && !(v instanceof File) && (
                    <p className="text-xs text-neutral-500">
                      Arquivo atual: {String(registro[c.nome]).slice(0, 40)} — escolha outro para
                      substituir.
                    </p>
                  )}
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
                // CategoriasSelect chama onChange(ids) com UM argumento. Passar
                // `set` direto fazia o ARRAY virar o nome do campo e o valor
                // undefined: o checkbox não marcava e a categoria nunca chegava
                // ao banco (bug do modal de Fontes). Empacotar com o nome —
                // mesmo padrão dos chips de relacao_multi abaixo.
                <CategoriasSelect
                  value={(v as string[]) || []}
                  onChange={(ids) => set(c.nome, ids)}
                />
              ) : c.tipo === 'body_blocks' ? (
                // editor dos 6 tipos de bloco do Core (contrato de 06/12).
                // `set` recebe (nomeDoCampo, valor) — passar `set` direto faria
                // o ARRAY virar o nome do campo e o valor undefined, e nenhum
                // bloco apareceria. Erro pego abrindo a tela, não no build.
                <BlocosEditor valor={(v as Bloco[]) || []} onChange={(novo) => set(c.nome, novo)} />
              ) : c.tipo === 'relacao' ? (
                <Select
                  value={(v as string) || undefined}
                  onValueChange={(valor) => set(c.nome, valor)}
                >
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
                          set(c.nome, ativo ? ativos.filter((x) => x !== r.id) : [...ativos, r.id])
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

              {c.nome in (valores as Any) && erro && null}
            </div>
          )
        })}

      {erro && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {erro}
        </div>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onFechar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={salvar.isPending}>
          {salvar.isPending ? 'Salvando…' : editando ? 'Salvar' : 'Criar'}
        </Button>
      </DialogFooter>
    </form>
  )
}

/**
 * Painel de revisão — o que o Maestro vê ao abrir uma publicação.
 *
 * Não é o formulário de 25 campos: é a peça pronta, com o que precisa ser
 * decidido. Corpo vazio aparece com aviso explícito (é o banco, não a tela).
 * "Não aprovar" exige motivo e volta o registro para `rascunho` somando
 * `revision` — o mesmo caminho de quem produziu. Aprovar NÃO fecha o painel:
 * fechar obrigaria a reabrir para copiar, e o pedido é o oposto.
 */
function PainelRevisao({
  registro,
  onFechar,
  onEditar,
}: {
  registro: Any
  onFechar: () => void
  onEditar: () => void
}) {
  const qc = useQueryClient()
  const [reprovando, setReprovando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState('')

  const atualizar = useMutation({
    mutationFn: async (mudanca: Any) => {
      await pb.collection('publications').update(registro.id, mudanca)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['modulo'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (e) => setErro(getErrorMessage(e)),
  })

  const aprovar = () => {
    setErro('')
    atualizar.mutate({
      status: 'aprovado',
      review_note: '',
      reviewed_at: new Date().toISOString(),
    })
    toast.success('Aprovado. O conteúdo está liberado para copiar abaixo.')
  }

  const reprovar = () => {
    if (motivo.trim() === '') {
      setErro('Escreva o motivo — é o que quem produziu vai ler.')
      return
    }
    setErro('')
    atualizar.mutate({
      status: 'rascunho',
      review_note: motivo.trim(),
      revision: Number(registro.revision || 0) + 1,
      reviewed_at: new Date().toISOString(),
    })
    toast.success('Devolvido para a produção com o seu motivo.')
    setReprovando(false)
    onFechar()
  }

  const realizado = () => {
    setErro('')
    atualizar.mutate({
      realized_at: new Date().toISOString(),
      realized_note: motivo.trim(),
      status: 'publicado',
    })
    toast.success('Marcado como realizado.')
    onFechar()
  }

  const corpo = String(registro.body || '')
  const canal = registro.expand?.channel
  const aprovado = registro.status === 'aprovado'
  const publicado = registro.status === 'publicado'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge variant="outline">{String(registro.tracking_code || '—')}</Badge>
        <Badge>{String(registro.status || '—')}</Badge>
        {canal && (
          <Badge variant="outline">
            {String(canal.code || '')} · {String(canal.platform || '')}
          </Badge>
        )}
        {Number(registro.revision || 0) > 0 && (
          <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800">
            revisão {Number(registro.revision)}
          </Badge>
        )}
        {registro.scheduled_for && (
          <span className="text-neutral-600">
            {fmtData(registro.scheduled_for)}
            {registro.scheduled_time ? ' às ' + String(registro.scheduled_time) : ''}
          </span>
        )}
      </div>

      {registro.review_note && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <strong>Motivo da última devolução:</strong> {String(registro.review_note)}
        </div>
      )}

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <Label>Conteúdo para copiar</Label>
          {corpo && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(corpo)
                toast.success('Texto copiado.')
              }}
            >
              Copiar
            </Button>
          )}
        </div>
        {corpo ? (
          <Textarea readOnly value={corpo} rows={12} className="font-normal" />
        ) : (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            Este registro está <strong>sem texto no banco</strong>. Não é problema da tela: o campo{' '}
            <code>body</code> está vazio. Volte para a produção antes de publicar.
          </div>
        )}
      </div>

      {canal && (
        <div className="rounded-md border border-neutral-200 bg-neutral-50 p-3 text-sm">
          <strong className="mb-1 block">Como publicar no canal</strong>
          <ol className="ml-4 list-decimal space-y-1 text-neutral-700">
            <li>Abra o canal {String(canal.title || canal.code || '')}.</li>
            <li>Copie o texto acima e cole na mensagem.</li>
            <li>
              Anexe a imagem ou o vídeo previsto
              {registro.scheduled_time ? ' e agende para ' + String(registro.scheduled_time) : ''}.
            </li>
            <li>Volte aqui e marque "Realizado" — é o que mede o ritmo de verdade.</li>
          </ol>
        </div>
      )}

      {erro && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {erro}
        </div>
      )}

      {reprovando ? (
        <div className="space-y-2">
          <Label htmlFor="motivo-reprovacao">Por que não aprovar?</Label>
          <Textarea
            id="motivo-reprovacao"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            rows={3}
            placeholder="Ex.: a oferta expirou em 02/12; atualizar a data antes de publicar."
          />
          <div className="flex gap-2">
            <Button type="button" variant="destructive" onClick={reprovar}>
              Devolver para produção
            </Button>
            <Button type="button" variant="outline" onClick={() => setReprovando(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <DialogFooter className="flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={onEditar}>
            <Pencil className="mr-2 h-4 w-4" /> Editar
          </Button>
          {!publicado && (
            <Button type="button" variant="outline" onClick={() => setReprovando(true)}>
              <XCircle className="mr-2 h-4 w-4" /> Não aprovar
            </Button>
          )}
          {!aprovado && !publicado && (
            <Button type="button" onClick={aprovar} disabled={atualizar.isPending}>
              <CheckCircle2 className="mr-2 h-4 w-4" /> Aprovar
            </Button>
          )}
          {aprovado && (
            <Button type="button" onClick={realizado} disabled={atualizar.isPending}>
              <CheckCircle2 className="mr-2 h-4 w-4" /> Marcar como realizado
            </Button>
          )}
          <Button type="button" variant="ghost" onClick={onFechar}>
            Fechar
          </Button>
        </DialogFooter>
      )}
    </div>
  )
}

function ConfigFaltando({ chave }: { chave: string }) {
  return (
    <Card>
      <CardHeader>
        <h2 className="text-lg font-semibold">Módulo "{chave}" não configurado</h2>
      </CardHeader>
      <CardContent className="text-sm text-neutral-600">
        Este módulo não está declarado em <code>src/lib/studio-schema.ts</code>. Se ele deveria
        existir, falta uma entrada no mapa <code>MODULOS</code>.
      </CardContent>
    </Card>
  )
}

function PaginaModulo({ config }: { config: ModuloConfig }) {
  const qc = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [busca, setBusca] = useState('')
  const [filtros, setFiltros] = useState<Any>({})
  const [modal, setModal] = useState<{ aberto: boolean; registro: Any | null }>({
    aberto: false,
    registro: null,
  })

  const lista = useQuery({
    queryKey: ['modulo', config.colecao, busca, filtros],
    queryFn: async () => {
      const partes: string[] = []
      if (busca.trim()) {
        const campos = config.busca.length ? config.busca : [config.campoTitulo]
        const ou = campos.map((c) => `${c} ~ "${busca.trim()}"`).join(' || ')
        partes.push(`(${ou})`)
      }
      for (const chave of Object.keys(filtros)) {
        const valor = filtros[chave]
        if (valor) partes.push(`${chave} = "${valor}"`)
      }
      const filtro = partes.join(' && ')
      const registros = (await pb.collection(config.colecao).getFullList({
        sort: config.ordenar,
        expand: config.expandir,
        filter: filtro || undefined,
      })) as unknown as Any[]
      return registros
    },
  })

  // `?registro=<id>` abre o item direto — é o que o card do Dashboard usa
  // para não obrigar a procurar na lista.
  //
  // O efeito fica DEPOIS do useQuery de `lista`, de propósito: se viesse
  // antes, `lista.data` estaria em TDZ e a tela quebrava.
  const jaAbriu = useMemo(() => ({ feito: false }), [])
  useEffect(() => {
    const id = searchParams.get('registro')
    if (!id || !lista.data || jaAbriu.feito) return
    const achado = lista.data.find((r) => r.id === id)
    if (achado) {
      jaAbriu.feito = true
      setModal({ aberto: true, registro: achado })
      const proximo = new URLSearchParams(searchParams)
      proximo.delete('registro')
      setSearchParams(proximo, { replace: true })
    }
  }, [lista.data, searchParams, setSearchParams, jaAbriu])

  const remover = useMutation({
    mutationFn: async (id: string) => {
      await pb.collection(config.colecao).delete(id)
    },
    onSuccess: () => {
      toast.success('Registro apagado.')
      qc.invalidateQueries({ queryKey: ['modulo'] })
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  })

  const abrirNovo = () => setModal({ aberto: true, registro: null })
  const abrirEdicao = (r: Any) => setModal({ aberto: true, registro: r })
  const fechar = () => setModal({ aberto: false, registro: null })

  // Em Materiais, abrir um registro cai no Painel de Revisão — não no
  // formulário de 25 campos. O formulário fica atrás de "Editar".
  const [editandoNoPainel, setEditandoNoPainel] = useState(false)

  const abrirRegistro = (r: Any) => {
    setEditandoNoPainel(false)
    setModal({ aberto: true, registro: r })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{config.titulo}</h1>
          <p className="text-sm text-neutral-600">{config.subtitulo}</p>
        </div>
        <Button onClick={abrirNovo}>
          <Plus className="mr-2 h-4 w-4" /> Novo
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-neutral-400" />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar…"
            className="w-64 pl-8"
          />
        </div>
        {config.filtros.map((f) => {
          const campo = config.campos.find((c) => c.nome === f)
          if (!campo || campo.tipo !== 'select' || !campo.opcoes) return null
          return (
            <Select
              key={f}
              value={filtros[f] || ''}
              onValueChange={(valor) =>
                setFiltros((atual) => ({ ...atual, [f]: valor === '__todos__' ? '' : valor }))
              }
            >
              <SelectTrigger className="w-44">
                <SelectValue placeholder={campo.rotulo} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__todos__">Todos</SelectItem>
                {campo.opcoes.map((op) => (
                  <SelectItem key={op} value={op}>
                    {campo.opcoesRotulo?.[op] ?? op}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )
        })}
      </div>

      <Card>
        <CardContent className="p-0">
          {lista.isLoading ? (
            <div className="p-6 text-sm text-neutral-500">Carregando…</div>
          ) : lista.isError ? (
            <div className="p-6 text-sm text-red-700">
              Não foi possível ler "{config.colecao}". {getErrorMessage(lista.error)}
            </div>
          ) : !lista.data?.length ? (
            <div className="p-6 text-sm text-neutral-500">
              Nenhum registro. Use "Novo" para criar o primeiro.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {config.colunas.map((col) => {
                    const campo = config.campos.find((c) => c.nome === col)
                    return <TableHead key={col}>{campo?.rotulo ?? col}</TableHead>
                  })}
                  <TableHead className="w-24 text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lista.data.map((r) => (
                  <TableRow key={r.id}>
                    {config.colunas.map((col) => (
                      <TableCell key={col} className="align-top">
                        <ValorCelula config={config} col={col} registro={r} />
                      </TableCell>
                    ))}
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            config.colecao === 'publications' ? abrirRegistro(r) : abrirEdicao(r)
                          }
                        >
                          {config.colecao === 'publications' ? 'Abrir' : 'Editar'}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-red-700 hover:text-red-800"
                          onClick={() => {
                            if (confirm('Apagar este registro?')) remover.mutate(r.id)
                          }}
                        >
                          Apagar
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={modal.aberto} onOpenChange={(aberto) => !aberto && fechar()}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {modal.registro
                ? String(modal.registro[config.campoTitulo] || 'Registro')
                : 'Novo registro'}
            </DialogTitle>
            <DialogDescription>{config.titulo}</DialogDescription>
          </DialogHeader>

          {modal.registro && config.colecao === 'publications' && !editandoNoPainel ? (
            <PainelRevisao
              registro={modal.registro}
              onFechar={fechar}
              onEditar={() => setEditandoNoPainel(true)}
            />
          ) : (
            <FormRegistro config={config} registro={modal.registro} onFechar={fechar} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function ModuloPage({ chave }: { chave: string }) {
  const config = MODULOS[chave]
  if (!config) return <ConfigFaltando chave={chave} />
  return <PaginaModulo config={config} />
}

export { fmtData, fmtUrl }
