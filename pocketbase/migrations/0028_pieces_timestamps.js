// 0028_pieces_timestamps.js
//
// Acrescenta `created` e `updated` a `content_pieces`.
//
// POR QUE: sem os dois campos autodate a coleção sobe, mas o INSERT estoura
// "migration panic: runtime error: invalid memory address or nil pointer
// dereference" — o PocketBase tenta carimbar a data de criação e o campo não
// existe. O erro não diz isso; parece corrupção.
//
// REGRA: TODA coleção criada por migração declara os dois explicitamente.
// Foi assim na 0014 (categories) e no `new Collection` da documentação.
// O `type: 'base'` não os cria sozinho no contexto de migração.

migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('content_pieces')

    let mudou = false
    if (!col.fields.getByName('created')) {
      col.fields.add(new AutodateField({ name: 'created', onCreate: true, onUpdate: false }))
      mudou = true
    }
    if (!col.fields.getByName('updated')) {
      col.fields.add(new AutodateField({ name: 'updated', onCreate: true, onUpdate: true }))
      mudou = true
    }
    if (mudou) {
      app.save(col)
      console.log('[0028] created/updated acrescentados')
    } else {
      console.log('[0028] created/updated ja existiam')
    }

    // prova de vida: cria, lê e apaga um registro
    const conf = app.findCollectionByNameOrId('content_pieces')
    const teste = new Record(conf)
    teste.set('title', 'teste 0028')
    teste.set('group_key', 'TESTE-0028')
    app.save(teste)
    console.log('[0028] INSERT ok, id=' + teste.id + ', created=' + teste.getString('created'))
    app.delete(teste)
    console.log('[0028] DELETE ok')
  },
  (app) => {
    const col = app.findCollectionByNameOrId('content_pieces')
    col.fields.removeByName('created')
    col.fields.removeByName('updated')
    app.save(col)
  },
)
