// 0021_taxonomia_select_ingles.js
//
// Corrige o select `level` de `categories`, que ficou em português.
//
// O QUE DEU ERRADO (03/12): a 0020 renomeou os campos e migrou os valores de
// `publications`, `offers`, `briefs`, `assets`, `variants` e `channels` — mas
// esqueceu `categories.level`, que continuou `macrocategoria|categoria|
// subcategoria|segmento`. Resultado: semear a taxonomia do documento em
// inglês dava 400 "Invalid value macro".
//
// Aqui: os valores do select passam a inglês e as linhas existentes são
// convertidas. Nenhuma linha existe hoje (o seed antigo foi removido), mas a
// conversão fica registrada para o banco não voltar torto.

migrate(
  (app) => {
    let col
    try {
      col = app.findCollectionByNameOrId('categories')
    } catch (_) {
      return
    }

    const f = col.fields.getByName('level')
    if (f && f.type === 'select') {
      f.values = ['macro', 'category', 'subcategory', 'segment']
    }
    app.save(col)

    // converte linhas antigas, se houver
    const MAPA = [
      ['macrocategoria', 'macro'],
      ['categoria', 'category'],
      ['subcategoria', 'subcategory'],
      ['segmento', 'segment'],
    ]
    for (const [de, para] of MAPA) {
      try {
        app
          .db()
          .newQuery('UPDATE categories SET level = {:para} WHERE level = {:de}')
          .bind({ para: para, de: de })
          .execute()
      } catch (_) {}
    }

    console.log('[0021] categories.level agora em ingles')
  },
  (app) => {
    let col
    try {
      col = app.findCollectionByNameOrId('categories')
    } catch (_) {
      return
    }
    const f = col.fields.getByName('level')
    if (f && f.type === 'select') {
      f.values = ['macrocategoria', 'categoria', 'subcategoria', 'segmento']
    }
    app.save(col)
  },
)
