// Autoria automática nas coleções com regra de dono.
//
// ATUALIZADO 06/12/2026:
//   · incluído `content_pieces` — sem ele, uma peça criada pela tela ficava
//     sem responsável, e o registro perdia a noção de quem criou;
//   · incluído `glossary` — era a pendência apontada na auditoria de 05/12:
//     o Gossip criava termo por API e o `owner` saía vazio.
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
    nome === 'core_readiness' ||
    nome === 'glossary'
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
    nome === 'core_readiness' ||
    nome === 'glossary'
  ) {
    const original = e.record.original()
    e.record.set('owner', original.getString('owner'))
  }
  e.next()
})
