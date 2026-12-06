// Autoria automática nas coleções com regra de dono.
//
// ATUALIZADO 06/12/2026 (pedido do Daniel):
//   "Glossário precisa de quem criou e atualizou."
//
//   `glossary` agora TEM os campos `owner` (quem criou) e `updated_by`
//   (quem alterou por último), criados pela migração 0061. Antes o hook
//   tentava gravar `owner` numa coleção sem esse campo — no-op silencioso
//   que a auditoria de Frankenstein pegou.
//
//   `experiences` entra na lista: é coleção nova, com dono.
//
// Regras:
// - no create, carimba `owner` com e.auth.id — NUNCA do corpo da requisição.
//   Em `glossary`, carimba também `updated_by` (quem criou é quem atualizou
//   primeiro).
// - no update, restaura o `owner` gravado (imutável via API) e carimba
//   `updated_by` com quem está salvando. Em `glossary`, o `updated_by` é
//   intencionalmente atualizado — é a razão de o campo existir.
//
// Nota (JSVM): a lista fica inline em cada callback, porque o VM do handler
// não enxerga declaração de nível superior.

onRecordCreateRequest((e) => {
  const nome = e.collection.name

  const comDono =
    nome === 'publications' ||
    nome === 'content_pieces' ||
    nome === 'experiences' ||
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
