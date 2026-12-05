// 0026_content_pieces.js
//
// PARTE 1 da troca de estrutura (decisão do Daniel, 05/12/2026):
//   "Cria o novo, migra o antigo para o novo e aí exclui o antigo."
//
// Só cria a coleção. Os dados vêm na 0028, depois que as três coleções
// novas existirem — assim cada passo falha sozinho, se falhar.
migrate(
  (app) => {
    try {
      app.findCollectionByNameOrId('content_pieces')
      console.log('[0026] content_pieces ja existia')
      return
    } catch (_) {}

    const col = new Collection({
      name: 'content_pieces',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'title', type: 'text', required: true },
        { name: 'summary', type: 'text' },
        { name: 'group_key', type: 'text' },
        { name: 'pillar', type: 'text' },
        {
          name: 'gossip_pillar',
          type: 'select',
          maxSelect: 1,
          values: ['LIVE', 'NIGHTLIFE', 'TOURISM', 'TRAVEL', 'GASTRONOMY', 'BOTTEGA 15'],
        },
        { name: 'campaign', type: 'text' },
        { name: 'audience', type: 'text' },
        { name: 'notes', type: 'text' },
        {
          name: 'status',
          type: 'select',
          maxSelect: 1,
          values: ['ativa', 'arquivada'],
        },
      ],
    })
    app.save(col)
    console.log('[0026] content_pieces criada')
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId('content_pieces'))
    } catch (_) {}
  },
)
