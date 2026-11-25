// Autoria automática nas 7 coleções com regra de dono (migração 0009):
// - no create, carimba "responsavel" com e.auth.id — NUNCA do corpo da
//   requisição;
// - no update, sobrescreve qualquer tentativa de mudar "responsavel" com o
//   valor já gravado no banco (o campo fica imutável via API).
// Nota: o JSVM do PocketBase não acessa declarações de topo de nível dentro
// dos callbacks, então a lista de coleções fica inline em cada um.
onRecordCreateRequest((e) => {
  const nome = e.collection.name
  if (
    nome === 'materiais' ||
    nome === 'artigos' ||
    nome === 'pautas' ||
    nome === 'traducoes' ||
    nome === 'midias' ||
    nome === 'auditoria_seo' ||
    nome === 'prontidao_core'
  ) {
    e.record.set('responsavel', e.auth.id)
  }
  e.next()
})

onRecordUpdateRequest((e) => {
  const nome = e.collection.name
  if (
    nome === 'materiais' ||
    nome === 'artigos' ||
    nome === 'pautas' ||
    nome === 'traducoes' ||
    nome === 'midias' ||
    nome === 'auditoria_seo' ||
    nome === 'prontidao_core'
  ) {
    const original = e.record.original()
    e.record.set('responsavel', original.getString('responsavel'))
  }
  e.next()
})
