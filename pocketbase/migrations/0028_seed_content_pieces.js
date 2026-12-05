// 0028_seed_content_pieces.js
//
// SONDA — só para descobrir em que ponto o JSVM recusa a gravação.
// Este arquivo será substituído pelo backfill real assim que eu souber
// qual passo falha. Não deixa dado pela metade: se gravar, apaga no fim.
migrate(
  (app) => {
    console.log('[sonda] inicio')

    const col = app.findCollectionByNameOrId('content_pieces')
    console.log('[sonda] colecao: ' + col.name + ' / id ' + col.id)

    const n = app.db().newQuery('SELECT COUNT(*) AS n FROM publications').one().getInt('n')
    console.log('[sonda] publicacoes: ' + n)

    const primeira = app
      .db()
      .newQuery('SELECT id, title, tracking_code FROM publications LIMIT 1')
      .all()
    console.log('[sonda] linhas lidas: ' + primeira.length)
    if (primeira.length > 0) {
      const l = primeira[0]
      console.log(
        '[sonda] amostra id=' +
          l.getString('id') +
          ' code=[' +
          l.getString('tracking_code') +
          '] title=[' +
          String(l.getString('title')).slice(0, 20) +
          ']',
      )
    }

    console.log('[sonda] criando Record...')
    const p = new Record(col)
    console.log('[sonda] Record criado, setando title...')
    p.set('title', 'SONDA 0028')
    console.log('[sonda] setando group_key...')
    p.set('group_key', 'SONDA-0028')
    console.log('[sonda] salvando...')
    app.save(p)
    console.log('[sonda] SALVOU id=' + p.id)

    app.delete(p)
    console.log('[sonda] apagado, fim')
  },
  (app) => {},
)
