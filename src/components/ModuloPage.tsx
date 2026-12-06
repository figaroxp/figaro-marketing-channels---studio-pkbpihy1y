import { useEffect, useMemo, useState, type FormEvent } from 'react'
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
        Pendente de sync
      </Badge>
    ) : (
      <Badge
        variant="outline"
        className="whitespace-nowrap border-green-200 bg-green-50 text-green-700"
      >
        Sincronizado
      </Badge>
    )
  }

  if (bruto === undefined || bruto === null || bruto === '') return <span>—</span>

  if (campo?.tipo === 'categorias_multi') {
    const ids: string[] = bruto || []
    // A coleção é `categories` e o rótulo é `label_pt` (o antigo
    // `categorias`/`rotulo_pt` sumiu na migração 0018 e o badge saía branco).
    const nos = ((registro.expand?.categories as Any[] | undefined) || []).filter((c) =>
      ids.includes(c.id),
    )
    if (!nos.length) return <span>—</span>
    return (
      <div className="flex max-w-[280px] flex-wrap gap-1">
        {nos.map((c) => (
          <Badge
            key={c.id}
            variant="outline"
            className="whitespace-nowrap border-neutral-200 bg-neutral-50 font-normal text-neutral-700"
          >
            {c.label_pt}
          </Badge>
        ))}
      </div>
    )
  }
  if (campo?.tipo === 'bool') {
    return bruto ? (
      <span className="inline-flex items-center gap-1 text-green-700">
        <CheckCircle2 className="h-4 w-4" aria-hidden /> Sim
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 text-neutral-400">
        <XCircle className="h-4 w-4" aria-hidden /> Não
      </span>
    )
  }
  if (campo?.tipo === 'data') return <span className="whitespace-nowrap">{fmtData(bruto)}</span>
  if (campo?.tipo === 'url') return <span className="truncate">{fmtUrl(bruto)}</span>
  if (campo?.tipo === 'numero') return <span className="tabular-nums">{bruto}</span>
  if (campo?.tipo === 'multi') return <span>{(bruto as string[]).join(', ')}</span>
  if (campo?.tipo === 'relacao') {
    const expandido = registro.expand?.[col]
    return (
      <span className="block max-w-[180px] truncate">
        {expandido ? String(rotuloDe(expandido, campo.rotuloRelacao)) : String(bruto)}
      </span>
    )
  }
  if (campo?.tipo === 'select') {
    // O banco guarda o identificador (inglês); a tela mostra o rótulo (pt-BR).
    const visivel = campo.opcoesRotulo?.[String(bruto)] ?? bruto
    return (
      <Badge variant="outline" className="whitespace-nowrap border-red-200 bg-red-50 text-red-700">
        {visivel}
      </Badge>
    )
  }
  // Canal (ou qualquer campo de relação cujo rótulo carrega plataforma).
  if (col === 'target_channels') {
    const ids: string[] = bruto || []
    const canais = ((registro.expand?.target_channels as Any[] | undefined) || []).filter((c) =>
      ids.includes(c.id),
    )
    if (!canais.length) return <span>—</span>
    return (
      <div className="flex max-w-[280px] flex-wrap gap-1">
        {canais.map((c) => (
          <Badge
            key={c.id}
            variant="outline"
            className="whitespace-nowrap border-neutral-200 bg-neutral-50 font-normal text-neutral-700"
          >
            {String(c.code) + ' · ' + String(c.platform)}
          </Badge>
        ))}
      </div>
    )
  }
  return <span className="block max-w-[260px] truncate">{String(bruto)}</span>
}

/** Formulário de criar/editar a partir da configuração declarativa. */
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

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    salvar.mutate()
  }

  const inputId = (nome: string) => `campo-${config.colecao}-${nome}`

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {erro && (
        <p
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {erro}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {config.campos
          .filter((c) => !c.sistema)
          .map((c) => {
            const id = inputId(c.nome)
            const v = valores[c.nome]
            const set = (novo: unknown) => setValores((a: Any) => ({ ...a, [c.nome]: novo }))
            const larga = c.larga || c.tipo === 'textarea'
            return (
              <div key={c.nome} className={larga ? 'sm:col-span-2' : ''}>
                {c.tipo === 'bool' ? (
                  <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
                    <Label htmlFor={id} className="font-normal">
                      {c.rotulo}
                    </Label>
                    <Switch id={id} checked={!!v} onCheckedChange={set} />
                  </div>
                ) : (
                  <>
                    <Label htmlFor={id} className="mb-1.5 block">
                      {c.rotulo}
                      {c.obrigatorio && (
                        <span className="ml-0.5 text-red-600" aria-hidden>
                          *
                        </span>
                      )}
                    </Label>
                    {c.tipo === 'select' ? (
                      <Select value={(v as string) || undefined} onValueChange={set}>
                        <SelectTrigger id={id} className="w-full">
                          {/* A tela mostra o rótulo em português do valor
                              gravado em inglês. */}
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
                                  ativo
                                    ? (v as string[]).filter((x) => x !== op)
                                    : [...((v as string[]) || []), op],
                                )
                              }
                              className={
                                'rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 ' +
                                (ativo
                                  ? 'border-red-600 bg-red-600 text-white'
                                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50')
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
                                'rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 ' +
                                (ativo
                                  ? 'border-red-600 bg-red-600 text-white'
                                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50')
                              }
                            >
                              {rotuloR}
                            </button>
                          )
                        })}
                      </div>
                    ) : c.tipo === 'textarea' ? (
                      <Textarea
                        id={id}
                        value={(v as string) || ''}
                        onChange={(e) => set(e.target.value)}
                        rows={3}
                      />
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
                        value={(v as string) ?? ''}
                        onChange={(e) => set(e.target.value)}
                        placeholder={c.placeholder}
                      />
                    )}
                  </>
                )}
              </div>
            )
          })}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onFechar}>
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={salvar.isPending}
          className="bg-red-600 text-white hover:bg-red-700"
        >
          {salvar.isPending ? 'Salvando…' : 'Salvar'}
        </Button>
      </DialogFooter>
    </form>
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

  // Rótulo em português para o valor em inglês gravado no banco.
  const rotulosFiltro = useMemo(() => {
    const mapa: Record<string, Record<string, string>> = {}
    for (const f of config.filtros) {
      mapa[f] = config.campos.find((c) => c.nome === f)?.opcoesRotulo || {}
    }
    return mapa
  }, [config])

  const rotuloColuna = (col: string) =>
    config.campos.find((c) => c.nome === col)?.rotulo ?? col.replace(/_/g, ' ')

  const temFiltrosAtivos = Object.values(filtros).some(Boolean) || busca.trim() !== ''

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 lg:px-8">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight">{config.titulo}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{config.subtitulo}</p>
      </header>

      <Card className="border-neutral-200 shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutral-400" aria-hidden />
              <Input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder={`Buscar em ${config.titulo.toLowerCase()}…`}
                className="pl-8"
                aria-label={`Buscar em ${config.titulo}`}
              />
            </div>
            {config.filtros.map((f) => (
              <Select
                key={f}
                value={filtros[f] || 'todos'}
                onValueChange={(v) => setFiltros((p) => ({ ...p, [f]: v === 'todos' ? '' : v }))}
              >
                <SelectTrigger className="w-[150px]" aria-label={`Filtrar por ${rotuloColuna(f)}`}>
                  <SelectValue placeholder={rotuloColuna(f)} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  {(opcoesFiltro[f] || []).map((op) => (
                    <SelectItem key={op} value={op}>
                      {rotulosFiltro[f]?.[op] ?? op}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ))}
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

      <Dialog
        open={aberto}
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

/** Ponto de entrada: valida a chave contra MODULOS antes de montar os hooks. */
export default function ModuloPage({ chave }: { chave: string }) {
  const config = MODULOS[chave]
  if (!config) return <ConfigFaltando chave={chave} />
  return <PaginaModulo config={config} />
}

export { fmtData, fmtUrl }
