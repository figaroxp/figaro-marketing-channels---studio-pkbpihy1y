// 0029_seed_content_pieces.js
//
// Converte as 9 publicações existentes em PEÇAS (a ideia, sem canal).
//
// AGRUPAMENTO
//   O grupo é o `tracking_code` sem o idioma:
//     BF26-PT-D1 + BF26-EN-D1 + BF26-IT-D1  ->  BF26-D1  (1 peça, 3 execuções)
//   É exatamente o que a estrutura nova serve para dizer: a BF D1 foi UMA
//   ideia publicada em três idiomas. Post sem código vira peça própria,
//   com group_key = próprio id, para não se juntar a nada por acidente.
//
// POR QUE SQL PURO, SEM OBJETO `Record`
//   O JSVM do PocketBase estourou panic (Go, não capturável por try/catch)
//   em três pontos diferentes ao montar `Record` de relação. Panic não deixa
//   o autor do código diagnosticar: só o restart.
//   Além disso, o guia de migrações recomenda SQL para mudar registros
//   existentes — `app.save` em laço valida o registro e dispara hook a cada
//   linha. Aqui são 7 INSERTs para 9 registros de origem: o mínimo de WAL
//   possível, que é justamente o problema que estamos combatendo.
//
// IDEMPOTENTE: `WHERE NOT EXISTS (group_key)`, então reaplicar não duplica.

migrate(
  (app) => {
    // 1) grupos a partir de (tracking_code sem idioma)
    //    A coluna tracking_code é texto puro, então getString serve.
    const grupos = {}
    let semCodigo = 0
    const linhas = app.db().newQuery('SELECT id, tracking_code FROM publications').all()

    for (const l of linhas) {
      const code = String(l.getString('tracking_code') || '').trim()
      let grupo
      if (code !== '') {
        grupo = code.replace(/-(PT|EN|IT|DE|FR|ES)(?=-|$)/i, '')
        if (grupo === code) semCodigo++
      } else {
        grupo = 'pb:' + String(l.getString('id'))
        semCodigo++
      }
      if (!grupos[grupo]) grupos[grupo] = []
      grupos[grupo].push(String(l.getString('id')))
    }

    console.log(
      '[0029] publicacoes: ' +
        linhas.length +
        ' | grupos: ' +
        Object.keys(grupos).length +
        ' | sem codigo: ' +
        semCodigo,
    )

    const lista = Object.keys(grupos)

    // 2) campanha = prefixo do código
    const campanha = (g) => (g.indexOf('-') > 0 ? g.split('-')[0] : '')

    // 3) INSERT por grupo, idempotente, um comando por peça
    let inseridas = 0
    for (const g of lista) {
      app
        .db()
        .newQuery(
          'INSERT INTO content_pieces (id, title, group_key, pillar, campaign, status, notes, created, updated) ' +
            'SELECT lower(hex(randomblob(7))), ' +
            "COALESCE((SELECT p.title FROM publications p WHERE p.tracking_code LIKE {:padrao} AND p.title <> '' LIMIT 1), {:g}), " +
            '{:g}, ' +
            "COALESCE((SELECT p.pillar FROM publications p WHERE p.tracking_code LIKE {:padrao} LIMIT 1), ''), " +
            "{:camp}, 'ativa', " +
            '{:nota}, ' +
            "datetime('now'), datetime('now') " +
            'WHERE NOT EXISTS (SELECT 1 FROM content_pieces c WHERE c.group_key = {:g})',
        )
        .bind({
          padrao: g + '%',
          g: g,
          camp: campanha(g),
          nota:
            'Criada em 05/12/2026 pela 0029 a partir de ' + grupos[g].length + ' publicacao(oes).',
        })
        .execute()
      inseridas++
    }

    // 4) verificacao read-back
    const total = app.db().newQuery('SELECT COUNT(*) AS n FROM content_pieces').one().getInt('n')
    const esperado = lista.length

    console.log('[0029] pecas na tabela: ' + total + ' | esperado: ' + esperado)
    console.log('[0029] grupos: ' + lista.join(', '))

    if (total !== esperado) {
      const quais = []
      for (const r of app
        .db()
        .newQuery('SELECT group_key FROM content_pieces ORDER BY group_key')
        .all()) {
        quais.push(String(r.getString('group_key')))
      }
      throw new Error(
        '[0029] esperava ' +
          esperado +
          ' pecas, encontrei ' +
          total +
          ' | esperadas: ' +
          lista.join(' / ') +
          ' | na tabela: ' +
          quais.join(' / '),
      )
    }
  },
  (app) => {
    app.db().newQuery('DELETE FROM content_pieces').execute()
  },
)
