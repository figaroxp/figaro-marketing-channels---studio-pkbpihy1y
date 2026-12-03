// Autoria automática nas coleções com regra de dono.
//
// ATUALIZADO 03/12/2026: nomes de coleção e campo em inglês (`owner`).
// - no create, carimba `owner` com e.auth.id — NUNCA do corpo da requisição;
// - no update, restaura o `owner` gravado (o campo é imutável via API).
//
// Nota (JSVM): a lista fica inline em cada callback, porque o VM do handler
// não enxerga declaração de nível superior.

onRecordCreateRequest((e) => {
  const nome = e.collection.name
  if (
    nome === 'publications' ||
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
