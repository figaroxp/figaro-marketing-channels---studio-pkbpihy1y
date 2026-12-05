// 0027_pieces_relacoes.js
//
// Acrescenta as relações e os índices de `content_pieces` — em migração
// separada porque misturar criação de coleção com relação no mesmo arquivo
// já falhou duas vezes ("Invalid variable type: must be a pointer", sem
// dizer qual campo).
//
// Aqui o campo é acrescentado por `fields.add(new RelationField(...))`, um a
// um, e `app.save` roda depois — se falhar, o erro aponta o campo.

migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('content_pieces')

    const idUsers = '_pb_users_auth_'
    const idChannels = app.findCollectionByNameOrId('channels').id
    const idCategories = app.findCollectionByNameOrId('categories').id

    const relacoes = [
      { name: 'owner', collectionId: idUsers, maxSelect: 1 },
      { name: 'categories', collectionId: idCategories, maxSelect: 20 },
      { name: 'target_channels', collectionId: idChannels, maxSelect: 20 },
    ]

    let mudou = false
    for (const r of relacoes) {
      if (col.fields.getByName(r.name)) {
        console.log('[0027] ' + r.name + ' ja existe')
        continue
      }
      col.fields.add(
        new RelationField({
          name: r.name,
          collectionId: r.collectionId,
          maxSelect: r.maxSelect,
          cascadeDelete: false,
        }),
      )
      mudou = true
      console.log('[0027] relacao ' + r.name + ' pendente de save')
    }

    if (mudou) app.save(col)

    // recarrega: o save acima devolve a coleção atualizada
    const conf = app.findCollectionByNameOrId('content_pieces')
    for (const r of relacoes) {
      if (!conf.fields.getByName(r.name)) {
        throw new Error('[0027] relacao nao persistiu: ' + r.name)
      }
    }

    // regra de dono só agora, porque `owner` passou a existir
    conf.updateRule = "owner = @request.auth.id || @request.auth.role = 'admin'"
    conf.deleteRule = "owner = @request.auth.id || @request.auth.role = 'admin'"
    app.save(conf)

    // índices
    const c2 = app.findCollectionByNameOrId('content_pieces')
    const tem = (nome) => {
      for (const sql of c2.indexes || []) {
        if (String(sql).indexOf(nome) >= 0) return true
      }
      return false
    }
    let idx = false
    if (!tem('idx_pieces_group_key')) {
      c2.addIndex('idx_pieces_group_key', true, 'group_key', '')
      idx = true
    }
    if (!tem('idx_pieces_owner')) {
      c2.addIndex('idx_pieces_owner', false, 'owner', '')
      idx = true
    }
    if (idx) app.save(c2)

    const fim = app.findCollectionByNameOrId('content_pieces')
    const nomes = []
    for (const f of fim.fields) nomes.push(f.name)
    console.log('[0027] campos finais de content_pieces: ' + nomes.join(', '))
    console.log('[0027] indices: ' + (fim.indexes || []).length)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('content_pieces')
    for (const n of ['owner', 'categories', 'target_channels']) {
      col.fields.removeByName(n)
    }
    app.save(col)
  },
)
