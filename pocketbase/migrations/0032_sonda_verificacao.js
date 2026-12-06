// 0032_sonda_verificacao.js
//
// SONDA DE VERIFICAÇÃO — só lê. Não cria, não altera, não apaga nada.
// Devolve o retrato do banco dentro da mensagem de erro, porque `console.log`
// de migração não aparece no painel de logs da instância.
//
// Este arquivo é descartado logo depois da leitura.

migrate(
  (app) => {
    const rel = []
    const contar = (tabela) => {
      try {
        return app
          .db()
          .newQuery('SELECT COUNT(*) AS n FROM ' + tabela)
          .one()
          .getInt('n')
      } catch (err) {
        return 'ERRO(' + err + ')'
      }
    }

    rel.push('publications=' + contar('publications'))
    rel.push('content_pieces=' + contar('content_pieces'))
    rel.push('channels=' + contar('channels'))
    rel.push('categories=' + contar('categories'))

    // as 7 peças, uma a uma
    try {
      const rows = app
        .db()
        .newQuery(
          'SELECT group_key, campaign, pillar, gossip_pillar, owner IS NULL AS sem_dono, ' +
            'title, length(notes) AS tam_notas FROM content_pieces ORDER BY group_key',
        )
        .all()
      rel.push('--- pecas (' + rows.length + ') ---')
      for (const r of rows) {
        rel.push(
          '[' +
            String(r.getString('group_key')) +
            '] camp=' +
            String(r.getString('campaign')) +
            ' pilar=' +
            String(r.getString('pillar')).slice(0, 28) +
            ' gossip=' +
            String(r.getString('gossip_pillar')) +
            ' semDono=' +
            r.getInt('sem_dono') +
            ' titulo=' +
            String(r.getString('title')).slice(0, 34),
        )
      }
    } catch (err) {
      rel.push('LEITURA DAS PECAS FALHOU: ' + err)
    }

    // relações preenchidas?
    try {
      const x = app
        .db()
        .newQuery(
          "SELECT COUNT(*) AS n FROM content_pieces WHERE categories IS NULL OR categories = '' OR categories = '[]'",
        )
        .one()
        .getInt('n')
      rel.push('pecas sem categories=' + x)
    } catch (err) {
      rel.push('checagem categories: ' + err)
    }
    try {
      const y = app
        .db()
        .newQuery(
          "SELECT COUNT(*) AS n FROM content_pieces WHERE target_channels IS NULL OR target_channels = '' OR target_channels = '[]'",
        )
        .one()
        .getInt('n')
      rel.push('pecas sem target_channels=' + y)
    } catch (err) {
      rel.push('checagem target_channels: ' + err)
    }

    // os tracking codes reais da origem
    try {
      const t = app
        .db()
        .newQuery('SELECT tracking_code FROM publications ORDER BY tracking_code')
        .all()
      const lista = []
      for (const r of t) lista.push(String(r.getString('tracking_code')))
      rel.push('--- tracking_codes --- ' + lista.join(' , '))
    } catch (err) {
      rel.push('tracking_codes: ' + err)
    }

    throw new Error('SONDA || ' + rel.join(' || '))
  },
  (app) => {},
)
