import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Editor do CORPO DA MATÉRIA — os 6 tipos de bloco do Core.
 *
 * Por que existe como componente próprio: `body_blocks` é um campo JSON, e o
 * formulário genérico só sabe renderizar texto. Sem isto, o corpo da matéria
 * ficaria uma caixa de texto onde se digita JSON à mão — o que garante erro.
 *
 * O CONTRATO (levantado do código de produção do Core, 06/12) e travado pelo
 * hook `valida_estrutura.pb.js`:
 *   text    → { type, content }            HTML sanitizado, SEM markdown
 *   heading → { type, level: 2|3, content } ≤160 caracteres
 *   image   → { type, url, alt, caption, credit, license, license_ref,
 *              photographer, ai_generated, ai_tool }
 *   quote   → { type, content, author }
 *   cta     → { type, cta_key }  (ou cta_id, depois de importado)
 *   video   → { type, url, provider }      só YouTube e TikTok geram embed
 *
 * REGRA QUE NÃO SE NEGOCIA: tipo fora desses 6 NÃO dá erro no Core — o bloco
 * desaparece na renderização. Por isso a lista é fechada aqui também.
 */

export type Bloco = Record<string, unknown> & { type: string }

const TIPOS = [
  { valor: 'text', rotulo: '+ text' },
  { valor: 'heading', rotulo: '+ heading' },
  { valor: 'image', rotulo: '+ image' },
  { valor: 'quote', rotulo: '+ quote' },
  { valor: 'cta', rotulo: '+ cta' },
  { valor: 'video', rotulo: '+ video' },
] as const

const LICENCAS = ['figaro_commercial', 'copyright', 'guest_consent', 'CC_BY', 'CC_BY_SA', 'CC0']

function vazio(tipo: string): Bloco {
  switch (tipo) {
    case 'heading':
      return { type: 'heading', level: 2, content: '' }
    case 'image':
      return { type: 'image', url: '', alt: '', caption: '', license: '', photographer: '' }
    case 'quote':
      return { type: 'quote', content: '', author: '' }
    case 'cta':
      return { type: 'cta', cta_key: '' }
    case 'video':
      return { type: 'video', url: '', provider: 'youtube' }
    default:
      return { type: 'text', content: '' }
  }
}

export function BlocosEditor({
  valor,
  onChange,
}: {
  valor: Bloco[]
  onChange: (novo: Bloco[]) => void
}) {
  const lista: Bloco[] = Array.isArray(valor) ? valor : []

  const trocar = (i: number, campo: string, v: unknown) => {
    const copia = lista.map((b, idx) => (idx === i ? { ...b, [campo]: v } : b))
    onChange(copia)
  }

  const mover = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= lista.length) return
    const copia = [...lista]
    const tmp = copia[i]
    copia[i] = copia[j]
    copia[j] = tmp
    onChange(copia)
  }

  const remover = (i: number) => onChange(lista.filter((_, idx) => idx !== i))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {TIPOS.map((t) => (
          <Button
            key={t.valor}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange([...lista, vazio(t.valor)])}
            className="border-red-200 text-red-700 hover:bg-red-50"
          >
            {t.rotulo}
          </Button>
        ))}
      </div>

      {lista.length === 0 && (
        <p className="rounded-md border border-dashed border-neutral-300 p-4 text-sm text-neutral-500">
          Nenhum bloco. Adicione acima.
        </p>
      )}

      {lista.map((b, i) => (
        <div key={i} className="rounded-lg border border-neutral-200 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-semibold text-white">
              {b.type}
            </span>
            <div className="flex gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Subir"
                onClick={() => mover(i, -1)}
                disabled={i === 0}
              >
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Descer"
                onClick={() => mover(i, 1)}
                disabled={i === lista.length - 1}
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Apagar"
                onClick={() => remover(i)}
                className="text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {b.type === 'heading' && (
            <div className="flex gap-2">
              <Select
                value={String(b.level ?? 2)}
                onValueChange={(v) => trocar(i, 'level', Number(v))}
              >
                <SelectTrigger className="w-24">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2">H2</SelectItem>
                  <SelectItem value="3">H3</SelectItem>
                </SelectContent>
              </Select>
              <Input
                value={String(b.content ?? '')}
                maxLength={160}
                placeholder="Subtítulo da seção"
                onChange={(e) => trocar(i, 'content', e.target.value)}
              />
            </div>
          )}

          {b.type === 'text' && (
            <div className="space-y-1">
              <Textarea
                rows={6}
                value={String(b.content ?? '')}
                placeholder="Texto do parágrafo. Use HTML: <strong>, <em>, <ul><li>."
                onChange={(e) => trocar(i, 'content', e.target.value)}
              />
              <p className="text-xs text-neutral-500">
                Markdown (**, ##, -) publica cru no Core — escreva em HTML.
              </p>
            </div>
          )}

          {b.type === 'quote' && (
            <div className="space-y-2">
              <Textarea
                rows={2}
                value={String(b.content ?? '')}
                placeholder="Citação"
                onChange={(e) => trocar(i, 'content', e.target.value)}
              />
              <Input
                value={String(b.author ?? '')}
                placeholder="Autor da citação"
                onChange={(e) => trocar(i, 'author', e.target.value)}
              />
            </div>
          )}

          {b.type === 'image' && (
            <div className="space-y-2">
              <Input
                value={String(b.url ?? '')}
                placeholder="URL da imagem"
                onChange={(e) => trocar(i, 'url', e.target.value)}
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  value={String(b.caption ?? '')}
                  placeholder="Legenda visível abaixo da imagem"
                  onChange={(e) => trocar(i, 'caption', e.target.value)}
                />
                <Input
                  value={String(b.alt ?? '')}
                  placeholder="Alt (acessibilidade)"
                  onChange={(e) => trocar(i, 'alt', e.target.value)}
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Select
                  value={String(b.license ?? '')}
                  onValueChange={(v) => trocar(i, 'license', v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Licença" />
                  </SelectTrigger>
                  <SelectContent>
                    {LICENCAS.map((l) => (
                      <SelectItem key={l} value={l}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  value={String(b.photographer ?? '')}
                  placeholder="Autor / fotógrafo (exigido em CC)"
                  onChange={(e) => trocar(i, 'photographer', e.target.value)}
                />
              </div>
            </div>
          )}

          {b.type === 'cta' && (
            <div className="space-y-1">
              <Input
                value={String(b.cta_key ?? '')}
                placeholder="Chave da CTA (ex.: concierge-pt) — cadastre em CTAs"
                onChange={(e) => trocar(i, 'cta_key', e.target.value)}
              />
              <p className={cn('text-xs', 'text-neutral-500')}>
                A CTA vive na coleção CTAs. A escrita aqui é a chave; o Core resolve o id.
              </p>
            </div>
          )}

          {b.type === 'video' && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={String(b.url ?? '')}
                placeholder="URL YouTube/TikTok/Vimeo"
                onChange={(e) => trocar(i, 'url', e.target.value)}
                className="flex-1"
              />
              <Select
                value={String(b.provider ?? 'youtube')}
                onValueChange={(v) => trocar(i, 'provider', v)}
              >
                <SelectTrigger className="sm:w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="youtube">YouTube</SelectItem>
                  <SelectItem value="tiktok">TikTok</SelectItem>
                  <SelectItem value="vimeo">Vimeo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export default BlocosEditor
