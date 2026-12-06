// 0040_verifica_leitura.js
//
// PROVA da correção da 0039. Antes dela, iterar linhas de `content_pieces`
// estourava panic, porque a coluna de relação `owner` estava com id solto
// (não-JSON) e o driver quebrava ao converter a coluna.
//
// Se este arquivo devolver a lista, a leitura está saudável.
// Se panicar, a correção não pegou.
migrate(
  (app) => {
    const rel = []
    const rows = app
      .db()
      .newQuery('SELECT id, group_key, owner, title FROM content_pieces ORDER BY group_key')
      .all()

    rel.push('linhas=' + rows.length)
    for (const r of rows) {
      rel.push(
        String(r.getString('group_key')) +
          ' owner=' +
          String(r.getString('owner')) +
          ' id=' +
          String(r.getString('id')),
      )
    }

    throw new Error('LEITURA OK || ' + rel.join(' || '))
  },
  (app) => {},
)
