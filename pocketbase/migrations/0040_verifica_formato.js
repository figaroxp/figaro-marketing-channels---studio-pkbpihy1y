// 0040_verifica_formato.js
//
// DIAGNÓSTICO do formato real das colunas de relação.
//
// A 0039 reescreveu `owner` como texto '["id"]' e as listas como '[]'. A
// leitura continuou quebrando, então preciso ver o que está de fato gravado,
// sem iterar linha (que é o que estoura).
//
// Tudo aqui é agregação: COUNT, GROUP BY, length, HEX. Nenhuma linha vira
// objeto, então nada de conversão de coluna.

migrate(
  (app) => {
    const rel = []
    const um = (sql) => {
      try {
        return String(app.db().newQuery(sql).one().getInt('n'))
      } catch (e) {
        return 'ERRO(' + e + ')'
      }
    }

    rel.push('total=' + um('SELECT COUNT(*) AS n FROM content_pieces'))
    rel.push('owner_json=' + um("SELECT COUNT(*) AS n FROM content_pieces WHERE owner LIKE '[%'"))
    rel.push(
      'owner_vazio=' +
        um("SELECT COUNT(*) AS n FROM content_pieces WHERE owner IS NULL OR owner = ''"),
    )

    // tamanhos distintos: se todos têm o mesmo length, o formato é uniforme
    try {
      const rows = app
        .db()
        .newQuery(
          'SELECT length(owner) AS t, COUNT(*) AS n FROM content_pieces GROUP BY length(owner)',
        )
        .all()
      const l = []
      for (const r of rows) l.push('len=' + r.getInt('t') + ' x' + r.getInt('n'))
      rel.push('owner_tamanhos[' + l.join(',') + ']')
    } catch (e) {
      rel.push('tamanhos falhou: ' + e)
    }

    // primeiros bytes em hexadecimal: [ = 5B, " = 22
    try {
      const rows = app
        .db()
        .newQuery(
          'SELECT hex(substr(owner,1,3)) AS h, COUNT(*) AS n FROM content_pieces GROUP BY hex(substr(owner,1,3))',
        )
        .all()
      const l = []
      for (const r of rows) l.push('hex=' + String(r.getString('h')) + ' x' + r.getInt('n'))
      rel.push('owner_hex[' + l.join(',') + ']')
    } catch (e) {
      rel.push('hex falhou: ' + e)
    }

    // e as listas
    try {
      const rows = app
        .db()
        .newQuery(
          'SELECT length(categories) AS t, COUNT(*) AS n FROM content_pieces GROUP BY length(categories)',
        )
        .all()
      const l = []
      for (const r of rows) l.push('len=' + r.getInt('t') + ' x' + r.getInt('n'))
      rel.push('categories_tamanhos[' + l.join(',') + ']')
    } catch (e) {
      rel.push('categories falhou: ' + e)
    }

    throw new Error('FORMATO || ' + rel.join(' || '))
  },
  (app) => {},
)
