// Autoria automática nas coleções com regra de dono.
//
// AUDITORIA 06/12/2026 — correção de um resto sem sentido:
//   `glossary` estava nesta lista, mas a coleção NÃO TEM campo `owner`
//   (confirmado no schema). O `e.record.set('owner', ...)` era então um
//   no-op silencioso: não gravava nada e não avisava. Pior, dava a impressão
//   de que o Glossário tinha dono — a auditoria de 05/12 apontou "owner fica
//   vazio quando o Gossip cria por API" e a conclusão certa era outra: o
//   campo não existe, então nunca vai preencher.
//
//   Duas saídas possíveis: (a) tirar `glossary` daqui, ou (b) criar o campo
//   `owner` em `glossary`. Isso depende de o Glossário precisar de dono —
//   pergunta em aberto para o Daniel. Até lá, `glossary` SAI desta lista:
//   manter um set() em campo inexistente é Frankenstein, não proteção.
//
// Regras (não mudam):
// - no create, carimba `owner` com e.auth.id — NUNCA do corpo da requisição;
// - no update, restaura o `owner` gravado (o campo é imutável via API).
//
// Nota (JSVM): a lista fica inline em cada callback, porque o VM do handler
// não enxerga declaração de nível superior.

onRecordCreateRequest((e) => {
  const nome = e.collection.name
  if (
    nome === 'publications' ||
    nome === 'content_pieces' ||
    nome === 'assets' ||
    nome === 'briefs' ||
    nome === 'variants' ||
    nome === 'media' ||
    nome === 'seo_audits' ||
    nome === 'core_readiness'
  ) {
    e.record.set('owner', e.auth.id)
  }
  e.next()
})

onRecordUpdateRequest((e) => {
  const nome = e.collection.name
  if (
    nome === 'publications' ||
    nome === 'content_pieces' ||
    nome === 'assets' ||
    nome === 'briefs' ||
    nome === 'variants' ||
    nome === 'media' ||
    nome === 'seo_audits' ||
    nome === 'core_readiness'
  ) {
    const original = e.record.original()
    e.record.set('owner', original.getString('owner'))
  }
  e.next()
})
