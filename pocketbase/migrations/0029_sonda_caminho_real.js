// 0029_sonda_caminho_real.js
//
// SONDA no caminho real do backfill, devolvendo tudo num erro só.
// Cada tentativa custa um apply, então aqui o relatório vem agregado.
migrate(
  (app) => {
    const rel = []
    const anota = (s) => rel.push(s)
    const col = app.findCollectionByNameOrId('content_pieces')

    // quantas publicações existem
    const n = app.db().newQuery('SELECT COUNT(*) AS n FROM publications').one().getInt('n')
    anota('publications=' + n)

    // testa findRecordById e o que getString(owner/channel) devolve
    const ids = []
    for (const r of app.db().newQuery('SELECT id FROM publications').all()) {
      ids.push(String(r.getString('id')))
    }
    anota('ids=' + ids.length + ' primeiro=' + ids[0])

    const r0 = app.findRecordById('publications', ids[0])
    anota('title=[' + String(r0.getString('title')).slice(0, 25) + ']')
    anota('code=[' + r0.getString('tracking_code') + ']')
    anota('owner=[' + r0.getString('owner') + ']  <-- se vier com [" "] é JSON')
    anota('channel=[' + r0.getString('channel') + ']')

    // testa o findRecordById de canal com o id acima
    const idc = String(r0.getString('channel') || '')
    if (idc !== '') {
      try {
        const ch = app.findRecordById('channels', idc)
        anota('canal ok locale=' + ch.getString('locale'))
      } catch (err) {
        anota('canal FALHOU id=[' + idc + '] ' + err)
      }
    }

    // testa o bind do COUNT com group_key
    try {
      const q = app
        .db()
        .newQuery('SELECT COUNT(*) AS n FROM content_pieces WHERE group_key = {:k}')
        .bind({ k: 'BF26-D1' })
        .one()
      anota('count por group_key ok = ' + q.getInt('n'))
    } catch (err) {
      anota('count FALHOU: ' + err)
    }

    // testa insert com as relações, usando o registro real
    try {
      const p = new Record(col)
      p.set('title', 'sonda real')
      p.set('group_key', 'SONDA-REAL')
      const dono = String(r0.getString('owner') || '')
      if (dono !== '') p.set('owner', dono)
      app.save(p)
      anota('insert com owner=[' + dono + '] OK')
      app.delete(p)
    } catch (err) {
      anota('insert com owner FALHOU: ' + err)
    }

    throw new Error('RELATORIO || ' + rel.join(' || '))
  },
  (app) => {},
)
