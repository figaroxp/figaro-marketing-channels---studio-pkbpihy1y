// 0029_sonda_insert.js
// SONDA mínima: um INSERT sem relação nenhuma, uma vez com Record e uma
// vez com SQL. Qual das duas passa diz onde está o problema.
migrate(
  (app) => {
    // (a) Record puro
    try {
      const col = app.findCollectionByNameOrId('content_pieces')
      const p = new Record(col)
      p.set('title', 'sonda record')
      p.set('group_key', 'SONDA-RECORD')
      app.save(p)
      app.delete(p)
      console.log('[sonda] (a) Record OK')
    } catch (err) {
      console.log('[sonda] (a) Record FALHOU: ' + err)
      throw new Error('[sonda] (a) Record: ' + err)
    }

    // (b) SQL puro
    try {
      app
        .db()
        .newQuery(
          'INSERT INTO content_pieces (id, title, group_key, created, updated) ' +
            "VALUES ('sondasql000001', 'sonda sql', 'SONDA-SQL', datetime('now'), datetime('now'))",
        )
        .execute()
      app.db().newQuery("DELETE FROM content_pieces WHERE id = 'sondasql000001'").execute()
      console.log('[sonda] (b) SQL OK')
    } catch (err) {
      console.log('[sonda] (b) SQL FALHOU: ' + err)
      throw new Error('[sonda] (b) SQL: ' + err)
    }

    // (c) SQL com bind nomeado como no backfill
    try {
      const q = app
        .db()
        .newQuery('SELECT COUNT(*) AS n FROM content_pieces WHERE group_key = {:k}')
        .bind({ k: 'BF26-D1' })
        .one()
      console.log('[sonda] (c) bind OK n=' + q.getInt('n'))
    } catch (err) {
      console.log('[sonda] (c) bind FALHOU: ' + err)
      throw new Error('[sonda] (c) bind: ' + err)
    }

    console.log('[sonda] TUDO OK')
  },
  (app) => {},
)
