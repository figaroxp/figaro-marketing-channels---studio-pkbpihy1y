// 0038_conta_pecas.js
// SÓ LEITURA, mínima, sobre UMA tabela. Nada de publications, nada de relação.
// Serve para decidir entre duas hipóteses:
//   (a) as 7 linhas existem e a TELA está escondendo um erro de leitura;
//   (b) as linhas não existem.
migrate(
  (app) => {
    const rel = []

    try {
      const n = app.db().newQuery('SELECT COUNT(*) AS n FROM content_pieces').one().getInt('n')
      rel.push('content_pieces=' + n)
    } catch (e) {
      rel.push('count falhou: ' + e)
    }

    try {
      const rows = app.db().newQuery('SELECT group_key FROM content_pieces').all()
      const l = []
      for (const r of rows) l.push(String(r.getString('group_key')))
      rel.push('group_keys=[' + l.join(',') + ']')
    } catch (e) {
      rel.push('group_keys falhou: ' + e)
    }

    throw new Error('CONTAGEM || ' + rel.join(' || '))
  },
  (app) => {},
)
