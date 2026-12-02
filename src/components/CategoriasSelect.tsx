/**
 * Campo "Categorias" — seleção múltipla opcional da taxonomia (4 níveis).
 *
 * Mostra a hierarquia macrocategoria → categoria → subcategoria → segmento
 * em cascata: escolhe um nível, o seguinte lista só os filhos. Cada nível
 * adicionado vira uma "trilha" (chip) na seleção — é permitido marcar um nó
 * de qualquer nível (ex.: só a macrocategoria "Ingressos Ao Vivo", ou a
 * subcategoria "Opera & Classical") e combinar nós de ramos diferentes.
 */

import { useEffect, useMemo, useState } from 'react'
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
import { ChevronsUpDown, X } from 'lucide-react'

export interface CategoriaOpcao {
  id: string
  slug: string
  nivel: 'macrocategoria' | 'categoria' | 'subcategoria' | 'segmento'
  parent: string
  ordem: number
  rotulo_pt: string
  rotulo_en: string
  rotulo_it: string
  rotulo_fr: string
  rotulo_es: string
  rotulo_de: string
}

const NIVEIS = ['macrocategoria', 'categoria', 'subcategoria', 'segmento'] as const
type Nivel = (typeof NIVEIS)[number]

const ROTULO_NIVEL: Record<Nivel, string> = {
  macrocategoria: 'Macrocategoria',
  categoria: 'Categoria',
  subcategoria: 'Subcategoria',
  segmento: 'Segmento',
}

const ROTULO_NIVEL_CURTO: Record<Nivel, string> = {
  macrocategoria: 'macro',
  categoria: 'cat',
  subcategoria: 'sub',
  segmento: 'seg',
}

let cache: CategoriaOpcao[] | null = null

export async function carregarCategorias(): Promise<CategoriaOpcao[]> {
  if (cache) return cache
  cache = (await pb.collection('categorias').getFullList({
    sort: 'ordem',
    fields:
      'id,slug,nivel,parent,ordem,rotulo_pt,rotulo_en,rotulo_it,rotulo_fr,rotulo_es,rotulo_de',
  })) as unknown as CategoriaOpcao[]
  return cache
}

interface Trilha {
  nivel: Nivel
  /** ids das opções do próximo nível (filhos do nó escolhido) */
  filhos: CategoriaOpcao[]
}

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
  const [trilhas, setTrilhas] = useState<Trilha[]>([{ nivel: 'macrocategoria', filhos: [] }])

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

  const descender = (no: CategoriaOpcao) => {
    const idx = NIVEIS.indexOf(no.nivel)
    const proximo = NIVEIS[idx + 1]
    if (!proximo) return
    const filhos = filhosDe.get(no.id) ?? []
    if (filhos.length === 0) return
    setTrilhas((atuais) => [
      ...atuais.slice(0, idx),
      { nivel: no.nivel, filhos: [] },
      { nivel: proximo, filhos },
    ])
  }

  const voltarPara = (indice: number) => {
    setTrilhas((atuais) => atuais.slice(0, indice + 1))
  }

  const trilhaAtual = trilhas[trilhas.length - 1]
  const nivelAtual = trilhaAtual?.nivel ?? 'macrocategoria'

  // Na raiz, os filhos vêm do mapa (a trilha inicial não guarda filhos).
  const filhosNivelAtual = useMemo(
    () => (trilhas.length === 1 ? (filhosDe.get('raiz') ?? []) : (trilhaAtual?.filhos ?? [])),
    [trilhas, filhosDe],
  )

  return (
    <div className="space-y-2">
      <Popover open={aberto} onOpenChange={setAberto}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={aberto}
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
        <PopoverContent className="w-[22rem] p-0" align="start">
          <Command>
            <div className="flex items-center gap-1 border-b px-3 py-2 text-xs">
              {trilhas.map((t, i) => (
                <button
                  key={t.nivel}
                  type="button"
                  onClick={() => voltarPara(i)}
                  className={cn(
                    'rounded px-1.5 py-0.5 hover:bg-accent',
                    i === trilhas.length - 1
                      ? 'font-semibold text-foreground'
                      : 'text-muted-foreground',
                  )}
                  aria-label={`Voltar para o nível ${ROTULO_NIVEL[t.nivel]}`}
                >
                  {ROTULO_NIVEL[t.nivel]}
                </button>
              ))}
            </div>
            <CommandInput placeholder={`Buscar em ${ROTULO_NIVEL[nivelAtual].toLowerCase()}s…`} />
            <CommandList>
              <CommandEmpty>Nenhum resultado.</CommandEmpty>
              <CommandGroup>
                {filhosNivelAtual.map((no) => {
                  const temFilhos = (filhosDe.get(no.id) ?? []).length > 0
                  const ultimoNivel = no.nivel === 'segmento'
                  const selecionado = value.includes(no.id)
                  return (
                    <CommandItem
                      key={no.id}
                      value={no.rotulo_pt}
                      onSelect={() => selecionar(no)}
                      className="cursor-pointer"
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
                      <span className="flex-1 truncate">{no.rotulo_pt}</span>
                      <Badge variant="outline" className="ml-2 shrink-0 text-[10px] uppercase">
                        {ROTULO_NIVEL_CURTO[no.nivel]}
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
                          aria-label={`Abrir subníveis de ${no.rotulo_pt}`}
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
                  {ROTULO_NIVEL_CURTO[no.nivel]}
                </span>
                {no.rotulo_pt}
                <button
                  type="button"
                  className="rounded-sm p-0.5 hover:bg-background/60"
                  onClick={() => selecionar(no)}
                  aria-label={`Remover ${no.rotulo_pt}`}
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
