// 0030_probe_relacoes.js
//
// SONDA. Descobrir qual `set` de relação o JSVM recusa.
// "Invalid variable type: must be a pointer" não diz o campo, e cada
// tentativa custa um apply. Aqui cada passo loga antes de tentar.
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('content_pieces')

    const passo = (nome, fn) => {
      console.log('[sonda] >> ' + nome)
      try {
        fn()
        console.log('[sonda] ok ' + nome)
      } catch (err) {
        console.log('[sonda] FALHOU ' + nome + ': ' + err)
        throw new Error('[sonda] ' + nome + ': ' + err)
      }
    }

    let donoReal = ''
    try {
      const u = app.db().newQuery('SELECT id FROM users LIMIT 1').all()
      if (u.length > 0) donoReal = String(u[0].getString('id'))
      console.log('[sonda] usuario encontrado: ' + donoReal)
    } catch (err) {
      console.log('[sonda] users ilegivel: ' + err)
    }

    let catReal = ''
    try {
      const c = app.db().newQuery('SELECT id FROM categories LIMIT 1').all()
      if (c.length > 0) catReal = String(c[0].getString('id'))
      console.log('[sonda] categoria: ' + catReal)
    } catch (err) {
      console.log('[sonda] categories ilegivel: ' + err)
    }

    let canalReal = ''
    try {
      const c = app
        .db()
        .newQuery('SELECT id, code, platform, editorial_line, locale FROM channels')
        .all()
      console.log('[sonda] canais: ' + c.length)
      for (const x of c) {
        console.log(
          '[sonda]   canal ' +
            x.getString('id') +
            ' code=' +
            x.getString('code') +
            ' platform=' +
            x.getString('platform') +
            ' linha=' +
            x.getString('editorial_line') +
            ' locale=' +
            x.getString('locale'),
        )
      }
      if (c.length > 0) canalReal = String(c[0].getString('id'))
    } catch (err) {
      console.log('[sonda] channels ilegivel: ' + err)
    }

    // 1) só texto
    let p = new Record(col)
    passo('insert so texto', () => {
      p.set('title', 'sonda A')
      p.set('group_key', 'SONDA-A')
      app.save(p)
    })
    passo('delete sonda A', () => app.delete(p))

    // 2) texto + owner (relação simples, id string)
    p = new Record(col)
    passo('insert com owner', () => {
      p.set('title', 'sonda B')
      p.set('group_key', 'SONDA-B')
      if (donoReal) p.set('owner', donoReal)
      app.save(p)
    })
    passo('delete sonda B', () => app.delete(p))

    // 3) texto + categories (relação múltipla)
    p = new Record(col)
    passo('insert com categories', () => {
      p.set('title', 'sonda C')
      p.set('group_key', 'SONDA-C')
      if (catReal) p.set('categories', [catReal])
      app.save(p)
    })
    passo('delete sonda C', () => app.delete(p))

    // 4) texto + target_channels
    p = new Record(col)
    passo('insert com target_channels', () => {
      p.set('title', 'sonda D')
      p.set('group_key', 'SONDA-D')
      if (canalReal) p.set('target_channels', [canalReal])
      app.save(p)
    })
    passo('delete sonda D', () => app.delete(p))

    console.log('[sonda] TODOS OS PASSOS PASSARAM')
  },
  (app) => {},
)
