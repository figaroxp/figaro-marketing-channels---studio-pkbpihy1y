import ModuloPage from '@/components/ModuloPage'

/**
 * Peças — a IDEIA do conteúdo, separada da execução por canal.
 *
 * Uma peça é um assunto. As publicações por canal e idioma (as "execuções")
 * vivem em Materiais, e serão ligadas a ela na parte 2 da migração.
 * Por isso a BF D1 aparece aqui UMA vez, mesmo tendo saído em PT, EN e IT.
 */
export default function Pecas() {
  return <ModuloPage chave="pieces" />
}
