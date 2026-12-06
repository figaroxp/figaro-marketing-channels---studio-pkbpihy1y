/**
 * Campo "Categorias" — seleção múltipla opcional da taxonomia (4 níveis).
 *
 * CORRIGIDO 06/12/2026 — este componente estava apontando para o mundo
 * pré-0018: consultava a coleção `categorias` (renomeada para `categories`)
 * e lia campos que não existem mais (`nivel`, `ordem`, `rotulo_pt`).
 * Resultado: 404 silencioso, lista vazia, "Nenhum item neste nível" em
 * TODAS as telas que usam categorias. Não quebrava a página — só sumia
 * com a função, que é pior.
 *
 * Regra de idioma: coleção e campo em INGLÊS (`categories`, `level`,
 * `sort_order`, `label_pt`); valor de select também em inglês
 * (`macro`, `category`, `subcategory`, `segment`); rótulo na tela em pt-BR.
 *
 * Mostra a hierarquia macro → categoria → subcategoria → segmento em
 * cascata: escolha um nível, o seguinte lista só os filhos. Cada nível
 * adicionado vira uma "trilha" (chip) na seleção — é permitido marcar um nó
 * de qualquer nível e combinar nós de ramos diferentes.
 *
 * Visual/UX:
 * - popover contido (largura fixa ~20rem, altura máx. com scroll interno),
 *   aberto em portal para não ser cortado pelo overflow do modal;
 * - breadcrumb clicável com o rótulo do nó escolhido em cada nível;
 * - o rótulo digitado na busca é mantido ao descer um nível.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ChevronRight, ChevronsUpDown, X } from 'lucide-react'

/** Nó da taxonomia como o banco devolve (nomes em inglês). */
export interface CategoriaOpcao {
  id: string
  slug: string
  level: 'macro' | 'category' | 'subcategory' | 'segment'
  parent: string
  sort_order: number
  label_pt: string
  label_en: string
  label_it: string
  label_fr: string
  label_es: string
  label_de: string
}

const NIVEIS = ['macro', 'category', 'subcategory', 'segment'] as const
type Nivel = (typeof NIVEIS)[number]

const ROTULO_NIVEL: Record<Nivel, string> = {
  macro: 'Macrocategoria',
  category: 'Categoria',
  subcategory: 'Subcategoria',
  segment: 'Segmento',
}

const ROTULO_NIVEL_CURTO: Record<Nivel, string> = {
  macro: 'macro',
  category: 'cat',
  subcategory: 'sub',
  segment: 'seg',
}

let cache: CategoriaOpcao[] | null = null

export async function carregarCategorias(): Promise<CategoriaOpcao[]> {
  if (cache) return cache
  cache = (await pb.collection('categories').getFullList({
    sort: 'sort_order',
    fields: 'id,slug,level,parent,sort_order,label_pt,label_en,label_it,label_fr,label_es,label_de',
  })) as unknown as CategoriaOpcao[]
  return cache
}

interface Trilha {
  nivel: Nivel
  /** rótulo do nó escolhido no nível ANTERIOR (o pai desta lista) */
  rotuloPai?: string
  /** opções do próximo nível (filhos do nó escolhido) */
  filhos: CategoriaOpcao[]
}

const RAIZ: Trilha = { nivel: 'macro', filhos: [] }

export function CategoriasSelect({
  value,
  onChange,
  disabled,
}: {
  value: string[]
  onChange: (ids: string[]) => void
  disabled?: boolean
}) {
  const [opcoes, setOpcoes] = useState<CategoriaOpcao[] | null>(null)
  const [aberto, setAberto] = useState(false)
  const [trilhas, setTrilhas] = useState<Trilha[]>([RAIZ])
  const [busca, setBusca] = useState('')
  const refTrilhas = useRef(trilhas)
  refTrilhas.current = trilhas

  useEffect(() => {
    let vivo = true
    carregarCategorias()
      .then((lista) => {
        if (vivo) setOpcoes(lista)
      })
      .catch(() => {
        if (vivo) setOpcoes([])
      })
    return () => {
      vivo = false
    }
  }, [])

  const porId = useMemo(() => new Map((opcoes ?? []).map((o) => [o.id, o])), [opcoes])

  const filhosDe = useMemo(() => {
    const mapa = new Map<string, CategoriaOpcao[]>()
    for (const o of opcoes ?? []) {
      const chave = o.parent || 'raiz'
      const lista = mapa.get(chave) ?? []
      lista.push(o)
      mapa.set(chave, lista)
    }
    return mapa
  }, [opcoes])

  const selecionar = (no: CategoriaOpcao) => {
    if (value.includes(no.id)) {
      onChange(value.filter((id) => id !== no.id))
    } else {
      onChange([...value, no.id])
    }
  }

  /** Desce um nível: empilha a lista de filhos e limpa a busca. */
  const descender = (no: CategoriaOpcao) => {
    const idx = NIVEIS.indexOf(no.level)
    const proximo = NIVEIS[idx + 1]
    if (!proximo) return
    const filhos = filhosDe.get(no.id) ?? []
    if (filhos.length === 0) return
    setBusca('')
    setTrilhas((atuais) => [
      ...atuais.slice(0, idx),
      { nivel: no.level, rotuloPai: no.label_pt, filhos: [] },
      { nivel: proximo, filhos },
    ])
  }

  /** Sobe para o nível do breadcrumb clicado (0 = raiz), sem fechar. */
  const voltarPara = (indice: number) => {
    setBusca('')
    setTrilhas(refTrilhas.current.slice(0, Math.max(1, indice + 1)))
  }

  const trilhaAtual = trilhas[trilhas.length - 1]
  const nivelAtual = trilhaAtual?.nivel ?? 'macro'
  const naRaiz = trilhas.length === 1

  // Na raiz, os filhos vêm do mapa (a trilha inicial não guarda filhos).
  const filhosNivelAtual = useMemo(
    () => (naRaiz ? (filhosDe.get('raiz') ?? []) : (trilhaAtual?.filhos ?? [])),
    [naRaiz, trilhaAtual, filhosDe],
  )

  return (
    <div className="space-y-2">
      <Popover open={aberto} onOpenChange={setAberto}>
        <div className="relative w-full">
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={aberto}
              aria-haspopup="listbox"
              className="w-full justify-between font-normal"
              disabled={disabled || !opcoes}
            >
              <span className={cn('truncate', value.length === 0 && 'text-muted-foreground')}>
                {opcoes === null
                  ? 'Carregando categorias…'
                  : value.length === 0
                    ? 'Selecione uma ou mais categorias (opcional)'
                    : `${value.length} categoria${value.length > 1 ? 's' : ''} selecionada${value.length > 1 ? 's' : ''}`}
              </span>
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
        </div>
        <PopoverContent
          align="start"
          sideOffset={4}
          className="w-[min(20rem,calc(100vw-2rem))] p-0"
        >
          <Command shouldFilter={false} className="overflow-hidden rounded-lg">
            {/* Breadcrumb: o último nível é o atual; os anteriores são botões
                que voltam direto àquele nível sem fechar o popover. */}
            <nav
              aria-label="Níveis da taxonomia"
              className="flex flex-wrap items-center gap-0.5 border-b px-2 py-1.5 text-xs"
            >
              {trilhas.map((t, i) => {
                const atual = i === trilhas.length - 1
                return (
                  <span key={t.nivel} className="flex min-w-0 items-center">
                    {i > 0 && (
                      <ChevronRight
                        aria-hidden
                        className="h-3 w-3 shrink-0 text-muted-foreground"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => voltarPara(i)}
                      disabled={atual}
                      aria-current={atual ? 'true' : undefined}
                      className={cn(
                        'rounded px-1 py-0.5 disabled:cursor-default',
                        atual
                          ? 'font-semibold text-foreground'
                          : 'text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring',
                      )}
                      aria-label={
                        atual
                          ? `Nível atual: ${ROTULO_NIVEL[t.nivel]}`
                          : `Voltar para ${ROTULO_NIVEL[t.nivel]}${t.rotuloPai ? ` (${t.rotuloPai})` : ''}`
                      }
                    >
                      {i === 0 ? 'Início' : (t.rotuloPai ?? ROTULO_NIVEL[t.nivel])}
                    </button>
                  </span>
                )
              })}
            </nav>
            <CommandInput
              value={busca}
              onValueChange={setBusca}
              placeholder={`Buscar em ${ROTULO_NIVEL[nivelAtual].toLowerCase()}s…`}
            />
            <CommandList className="max-h-[min(16rem,40dvh)]">
              <CommandEmpty>
                {busca.trim() ? 'Nenhum resultado.' : 'Nenhum item neste nível.'}
              </CommandEmpty>
              <CommandGroup>
                {filhosNivelAtual.map((no) => {
                  const temFilhos = (filhosDe.get(no.id) ?? []).length > 0
                  const ultimoNivel = no.level === 'segment'
                  const selecionado = value.includes(no.id)
                  return (
                    <CommandItem
                      key={no.id}
                      value={no.label_pt}
                      onSelect={() => selecionar(no)}
                      className="cursor-pointer aria-selected:bg-accent/50"
                    >
                      <span
                        aria-hidden
                        className={cn(
                          'mr-2 flex h-4 w-4 items-center justify-center rounded-sm border',
                          selecionado
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-muted',
                        )}
                      >
                        {selecionado ? '✓' : ''}
                      </span>
                      <span className="flex-1 truncate">{no.label_pt}</span>
                      <Badge variant="outline" className="ml-2 shrink-0 text-[10px] uppercase">
                        {ROTULO_NIVEL_CURTO[no.level]}
                      </Badge>
                      {temFilhos && !ultimoNivel && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="ml-1 h-6 px-1.5 text-xs"
                          onClick={(e) => {
                            e.stopPropagation()
                            descender(no)
                          }}
                          aria-label={`Abrir subníveis de ${no.label_pt}`}
                        >
                          <ChevronsUpDown className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </CommandItem>
                  )
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((id) => {
            const no = porId.get(id)
            if (!no) return null
            return (
              <Badge key={id} variant="secondary" className="gap-1 pr-1">
                <span className="text-[10px] uppercase text-muted-foreground">
                  {ROTULO_NIVEL_CURTO[no.level]}
                </span>
                {no.label_pt}
                <button
                  type="button"
                  className="rounded-sm p-0.5 hover:bg-background/60"
                  onClick={() => selecionar(no)}
                  aria-label={`Remover ${no.label_pt}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )
          })}
        </div>
      )}
    </div>
  )
}
