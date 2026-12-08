import ModuloPage from '@/components/ModuloPage'

// "Matérias" é o nome real: o Core não tem blog — tem matéria de portal
// jornalístico (correção do Daniel, 08/12/2026). A rota continua /artigos
// para não quebrar link salvo.
export default function Artigos() {
  return <ModuloPage chave="assets" />
}
