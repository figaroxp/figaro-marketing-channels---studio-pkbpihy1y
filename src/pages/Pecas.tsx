import ModuloPage from '@/components/ModuloPage'

/**
 * Peças — a IDEIA do conteúdo, separada da execução por canal.
 *
 * Uma peça é um assunto. As publicações por canal e idioma (as "execuções")
 * vivem em Materiais, e são ligadas a ela.
 *
 * A CHAVE É `content_pieces` — a coleção real. Antes aqui estava `pieces`, que
 * não existe em MODULOS, e a tela abria em "Módulo não configurado": as 7 peças
 * do banco nunca apareceram. Corrigido em 08/12/2026.
 */
export default function Pecas() {
  return <ModuloPage chave="content_pieces" />
}
