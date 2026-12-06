// Autoria automática nas coleções com regra de dono.
//
// ATUALIZADO 06/12/2026 (auditoria de Frankenstein):
//   · `offers` ENTROU na lista. A auditoria mostrou `offers.owner => 0/16`:
//     quem cria oferta nunca ficava gravado, e o índice
//     `idx_ofertas_responsavel` existia sem uso. A regra de update de
//     `offers` é "dono ou admin", então sem carimbar o dono ninguém edita
//     a oferta depois de criada.
//   · `experiences` já estava (criada na 0061).
//   · `glossary` grava `owner` e `updated_by`.
//
// Regras:
// - no create, carimba `owner` com e.auth.id — NUNCA do corpo da requisição.
// - no update, restaura o `owner` gravado (imutável via API) e carimba
//   `updated_by` quando a coleção tem esse campo.
//
// Nota (JSVM): a lista fica inline em cada callback, porque o VM do handler
// não enxerga declaração de nível superior.

onRecordCreateRequest((e) => {
  const nome = e.collection.name

  const comDono =
    nome === 'publications' ||
    nome === 'content_pieces' ||
    nome === 'experiences' ||
    nome === 'offers' ||
    nome === 'assets' ||
    nome === 'briefs' ||
    nome === 'variants' ||
    nome === 'media' ||
    nome === 'seo_audits' ||
    nome === 'core_readiness' ||
    nome === 'glossary'

  if (comDono) {
    e.record.set('owner', e.auth.id)
  }

  // Glossário guarda as duas pontas da autoria.
  if (nome === 'glossary') {
    e.record.set('updated_by', e.auth.id)
  }

  e.next()
})

onRecordUpdateRequest((e) => {
  const nome = e.collection.name

  const comDono =
    nome === 'publications' ||
    nome === 'content_pieces' ||
    nome === 'experiences' ||
    nome === 'offers' ||
    nome === 'assets' ||
    nome === 'briefs' ||
    nome === 'variants' ||
    nome === 'media' ||
    nome === 'seo_audits' ||
    nome === 'core_readiness' ||
    nome === 'glossary'

  if (comDono) {
    // `owner` é imutável via API: volta sempre para o valor gravado.
    const original = e.record.original()
    e.record.set('owner', original.getString('owner'))
  }

  // Quem alterou por último. Só `glossary` tem este campo hoje.
  if (nome === 'glossary') {
    e.record.set('updated_by', e.auth.id)
  }

  e.next()
})
