// 0038_sonda_estado_pecas.js
// SÓ LEITURA. Não escreve, não cria, não apaga.
// Devolve o retrato no throw, porque console.log de migração não chega ao log.
migrate(
  (app) => {
    const rel = []
    const n = (sql) => {
      try {
        return String(app.db().newQuery(sql).one().getInt('n'))
      } catch (e) {
        return 'ERRO'
      }
    }

    rel.push('publications=' + n('SELECT COUNT(*) AS n FROM publications'))
    rel.push('content_pieces=' + n('SELECT COUNT(*) AS n FROM content_pieces'))
    rel.push(
      'owner_bot=' +
        n("SELECT COUNT(*) AS n FROM content_pieces WHERE owner LIKE '%33f61vv5t33zaj0%'"),
    )
    rel.push(
      'owner_daniel=' +
        n("SELECT COUNT(*) AS n FROM content_pieces WHERE owner LIKE '%6yk8mzxvw0me9iz%'"),
    )
    rel.push(
      'com_categories=' +
        n(
          "SELECT COUNT(*) AS n FROM content_pieces WHERE categories IS NOT NULL AND categories <> '' AND categories <> '[]'",
        ),
    )
    rel.push(
      'com_canais=' +
        n(
          "SELECT COUNT(*) AS n FROM content_pieces WHERE target_channels IS NOT NULL AND target_channels <> '' AND target_channels <> '[]'",
        ),
    )

    try {
      const rows = app
        .db()
        .newQuery(
          'SELECT group_key, campaign, created, updated, gossip_pillar, ' +
            'length(notes) AS tam, owner FROM content_pieces ORDER BY created',
        )
        .all()
      for (const r of rows) {
        rel.push(
          String(r.getString('group_key')) +
            ' | ' +
            String(r.getString('campaign')) +
            ' | created=' +
            String(r.getString('created')).slice(0, 16) +
            ' | upd=' +
            String(r.getString('updated')).slice(0, 10) +
            ' | gossip=' +
            String(r.getString('gossip_pillar')) +
            ' | notas=' +
            String(r.getInt('tam')) +
            'ch',
        )
      }
    } catch (e) {
      rel.push('LEITURA FALHOU: ' + e)
    }

    throw new Error('ESTADO || ' + rel.join(' || '))
  },
  (app) => {},
)
