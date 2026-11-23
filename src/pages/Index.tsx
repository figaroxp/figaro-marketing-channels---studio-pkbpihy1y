import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import pb from '@/lib/pocketbase/client'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

type Any = Record<string, any>

function useCol(collection: string, sort: string) {
  return useQuery({
    queryKey: [collection, sort],
    queryFn: async () => {
      const res = await pb.collection(collection).getFullList({ sort, expand: 'canal' })
      return res as unknown as Any[]
    },
  })
}

const fmtDate = (d?: string) => {
  if (!d) return '—'
  const dt = new Date(d)
  return dt.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function StatusBadge({ status }: { status?: string }) {
  const map: Record<string, string> = {
    publicado: 'bg-green-600',
    aprovado: 'bg-blue-600',
    rascunho: 'bg-slate-500',
    descartado: 'bg-red-700',
    ativa: 'bg-green-600',
    revisar: 'bg-amber-600',
    usado: 'bg-slate-500',
    novo: 'bg-blue-600',
    expirado: 'bg-red-700',
  }
  return (
    <Badge className={`${map[status || ''] || 'bg-slate-500'} text-white`}>{status || '—'}</Badge>
  )
}

function ValidBadge({ v }: { v?: string }) {
  if (!v) return <span className="text-muted-foreground">—</span>
  const map: Record<string, string> = {
    confirmado: 'bg-green-100 text-green-800 border-green-300',
    'em análise': 'bg-amber-100 text-amber-800 border-amber-300',
    pendente: 'bg-red-100 text-red-800 border-red-300',
  }
  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 text-xs ${map[v] || ''}`}>
      {v}
    </span>
  )
}

function Empty({ msg }: { msg: string }) {
  return <p className="py-10 text-center text-sm text-muted-foreground">{msg}</p>
}

export default function Index() {
  const [tab, setTab] = useState('materiais')
  const materiais = useCol('materiais', '-data_prevista')
  const decisoes = useCol('decisoes', '-data')
  const ofertas = useCol('ofertas', '-created')
  const canais = useCol('canais', 'nome')

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <header className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Figaro XP · Canais de WhatsApp
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Registro de decisões, materiais produzidos e ofertas dos partners.
        </p>
      </header>

      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {canais.isLoading
          ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)
          : (canais.data || []).map((c: Any) => (
              <Card key={c.id}>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center justify-between text-sm font-semibold">
                    <span>{c.nome}</span>
                    <Badge variant={c.tem_audiencia ? 'default' : 'outline'}>
                      {c.tem_audiencia ? 'com guests' : 'sem guests'}
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs font-medium">{c.titulo}</p>
                  <p className="mt-1 line-clamp-3 text-xs text-muted-foreground">{c.observacoes}</p>
                </CardContent>
              </Card>
            ))}
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-4 flex-wrap">
          <TabsTrigger value="materiais">
            Materiais {materiais.data ? `(${materiais.data.length})` : ''}
          </TabsTrigger>
          <TabsTrigger value="decisoes">
            Decisões {decisoes.data ? `(${decisoes.data.length})` : ''}
          </TabsTrigger>
          <TabsTrigger value="ofertas">
            Ofertas {ofertas.data ? `(${ofertas.data.length})` : ''}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="materiais">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Peças produzidas</CardTitle>
            </CardHeader>
            <CardContent>
              {materiais.isLoading ? (
                <Skeleton className="h-40" />
              ) : !materiais.data?.length ? (
                <Empty msg="Nenhum material registrado ainda." />
              ) : (
                <ScrollArea className="w-full">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Data</TableHead>
                        <TableHead>Canal</TableHead>
                        <TableHead>Peça</TableHead>
                        <TableHead>Pilar</TableHead>
                        <TableHead>Funil</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Validação</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {materiais.data.map((m: Any) => (
                        <TableRow key={m.id}>
                          <TableCell className="whitespace-nowrap text-xs">
                            {fmtDate(m.data_prevista)}
                          </TableCell>
                          <TableCell className="text-xs font-medium">
                            {m.expand?.canal?.nome || '—'}
                          </TableCell>
                          <TableCell className="max-w-[280px] text-xs">
                            <div className="font-medium">{m.titulo}</div>
                            {m.codigo_rastreio && (
                              <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                                {m.codigo_rastreio}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs">{m.pilar || '—'}</TableCell>
                          <TableCell className="text-xs">{m.estagio_funil || '—'}</TableCell>
                          <TableCell>
                            <StatusBadge status={m.status} />
                          </TableCell>
                          <TableCell>
                            <ValidBadge v={m.validacao} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="decisoes">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Decisões registradas</CardTitle>
            </CardHeader>
            <CardContent>
              {decisoes.isLoading ? (
                <Skeleton className="h-40" />
              ) : !decisoes.data?.length ? (
                <Empty msg="Nenhuma decisão registrada ainda." />
              ) : (
                <div className="space-y-3">
                  {decisoes.data.map((d: Any) => (
                    <div key={d.id} className="rounded-lg border p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-muted-foreground">{fmtDate(d.data)}</span>
                        <Badge variant="outline" className="text-[10px]">
                          {d.tema}
                        </Badge>
                        <StatusBadge status={d.status} />
                      </div>
                      <p className="mt-1 font-semibold">{d.titulo}</p>
                      <p className="mt-1 text-sm">{d.decisao}</p>
                      {d.motivo && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          <span className="font-medium">Por quê: </span>
                          {d.motivo}
                        </p>
                      )}
                      {d.alternativas && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          <span className="font-medium">Descartado: </span>
                          {d.alternativas}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ofertas">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Banco de ofertas dos partners</CardTitle>
            </CardHeader>
            <CardContent>
              {ofertas.isLoading ? (
                <Skeleton className="h-40" />
              ) : !ofertas.data?.length ? (
                <Empty msg="Nenhuma oferta registrada ainda." />
              ) : (
                <ScrollArea className="w-full">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Partner</TableHead>
                        <TableHead>Produto</TableHead>
                        <TableHead>Benefício</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead>Reserva até</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {ofertas.data.map((o: Any) => (
                        <TableRow key={o.id}>
                          <TableCell className="whitespace-nowrap text-xs font-medium">
                            {o.partner}
                          </TableCell>
                          <TableCell className="max-w-[240px] text-xs">{o.produto}</TableCell>
                          <TableCell className="text-xs font-semibold">{o.desconto}</TableCell>
                          <TableCell className="text-xs">
                            <span
                              className={
                                o.tipo_beneficio === 'Desconto ao guest'
                                  ? 'text-green-700'
                                  : 'text-amber-700'
                              }
                            >
                              {o.tipo_beneficio}
                            </span>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs">
                            {fmtDate(o.reserva_ate)}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={o.status} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <p className="mt-8 text-xs text-muted-foreground">
        Apenas ofertas com tipo «Desconto ao guest» viram conteúdo de canal. Comissão B2B, cortesia
        e sorteio são decisão de margem, não peça.
      </p>
    </div>
  )
}
