// 0022_categories_level_ingles.js
//
// A 0021 não pegou: `categories.level` continua em português
// (macrocategoria|categoria|subcategoria|segmento), o que faz o seed da
// taxonomia falhar com 400 "Invalid value macro".
//
// LIÇÃO: `col.fields.getByName()` devolve o campo, mas alterar `f.values`
// não persiste — o campo precisa ser REPOSTO na coleção. Aqui o campo é
// removido e recriado como SelectField com os valores em inglês, e as
// linhas existentes são convertidas por SQL.

migrate(
  (app) => {
    let col
    try {
      col = app.findCollectionByNameOrId('categories')
    } catch (_) {
      return
    }

    // remove e recria o campo: é o caminho que persiste de fato
    col.fields.removeByName('level')
    col.fields.add(
      new SelectField({
        name: 'level',
        values: ['macro', 'category', 'subcategory', 'segment'],
        required: true,
        maxSelect: 1,
      }),
    )
    app.save(col)

    // converte valores antigos (se a recriação não os tiver apagado)
    const MAPA = [
      ['macrocategoria', 'macro'],
      ['categoria', 'category'],
      ['subcategoria', 'subcategory'],
      ['segmento', 'segment'],
    ]
    let migrados = 0
    for (const [de, para] of MAPA) {
      try {
        app
          .db()
          .newQuery('UPDATE categories SET level = {:para} WHERE level = {:de}')
          .bind({ para: para, de: de })
          .execute()
        migrados += 1
      } catch (_) {}
    }

    console.log('[0022] categories.level recriado em ingles (' + migrados + ' mapas)')
  },
  (app) => {
    let col
    try {
      col = app.findCollectionByNameOrId('categories')
    } catch (_) {
      return
    }
    col.fields.removeByName('level')
    col.fields.add(
      new SelectField({
        name: 'level',
        values: ['macrocategoria', 'categoria', 'subcategoria', 'segmento'],
        required: true,
        maxSelect: 1,
      }),
    )
    app.save(col)
  },
)
