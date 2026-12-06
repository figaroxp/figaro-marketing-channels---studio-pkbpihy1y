// 0032_sonda_verificacao.js
// SÓ LEITURA. Não cria, não altera, não apaga.
// Devolve o retrato no erro, porque console.log de migração não chega ao log.
migrate(
  (app) => {
    const rel = []
    const n = (sql) => {
      try {
        return String(app.db().newQuery(sql).one().getInt('n'))
      } catch (err) {
        return 'ERRO'
      }
    }

    rel.push('publications=' + n('SELECT COUNT(*) AS n FROM publications'))
    rel.push('content_pieces=' + n('SELECT COUNT(*) AS n FROM content_pieces'))
    rel.push('sem_dono=' + n('SELECT COUNT(*) AS n FROM content_pieces WHERE owner IS NULL'))
    rel.push(
      'sem_categories=' +
        n(
          "SELECT COUNT(*) AS n FROM content_pieces WHERE categories IS NULL OR categories = '' OR categories = '[]'",
        ),
    )
    rel.push(
      'sem_canais=' +
        n(
          "SELECT COUNT(*) AS n FROM content_pieces WHERE target_channels IS NULL OR target_channels = '' OR target_channels = '[]'",
        ),
    )

    // donos distintos
    try {
      const o = app.db().newQuery('SELECT DISTINCT owner FROM content_pieces').all()
      const l = []
      for (const r of o) l.push('[' + String(r.getString('owner')) + ']')
      rel.push('donos=' + l.join(','))
    } catch (err) {
      rel.push('donos=ERRO')
    }

    // as 7 peças
    try {
      const rows = app
        .db()
        .newQuery(
          'SELECT group_key, campaign, pillar, gossip_pillar, created, title FROM content_pieces ORDER BY group_key',
        )
        .all()
      for (const r of rows) {
        rel.push(
          String(r.getString('group_key')) +
            ' | ' +
            String(r.getString('campaign')) +
            ' | pilar=' +
            String(r.getString('pillar')).slice(0, 26) +
            ' | gossip=' +
            String(r.getString('gossip_pillar')) +
            ' | created=' +
            String(r.getString('created')).slice(0, 10),
        )
      }
    } catch (err) {
      rel.push('pecas=ERRO ' + err)
    }

    // o que a ORIGEM tinha de gossip_pillar e notes (para saber o que foi inventado)
    try {
      const rows = app
        .db()
        .newQuery(
          'SELECT tracking_code, gossip_pillar, pillar, notes FROM publications ORDER BY tracking_code',
        )
        .all()
      for (const r of rows) {
        rel.push(
          'ORIG ' +
            String(r.getString('tracking_code')) +
            ' | pilar=' +
            String(r.getString('pillar')).slice(0, 22) +
            ' | gossip=[' +
            String(r.getString('gossip_pillar')) +
            '] | notes=' +
            String(r.getString('notes')).slice(0, 30),
        )
      }
    } catch (err) {
      rel.push('origem=ERRO ' + err)
    }

    throw new Error('SONDA || ' + rel.join(' || '))
  },
  (app) => {},
)
