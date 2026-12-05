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
// SÓ LÊ `publications`. Não altera nem apaga.
//
// DIAGNÓSTICO: todo erro sai com o grupo, o campo e o valor que falhou,
// porque "Invalid variable type: must be a pointer" não diz nada sozinho.

migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('content_pieces')

    // taxonomia: slug -> id, para casar o texto livre com a árvore de 711 nós
    let slugParaId = {}
    try {
      const cats = app.db().newQuery('SELECT id, slug FROM categories').all()
      for (const c of cats) {
        slugParaId[String(c.getString('slug')).toLowerCase()] = String(c.getString('id'))
      }
      console.log('[0029] taxonomia: ' + cats.length + ' nos')
    } catch (err) {
      console.log('[0029] taxonomia ilegivel: ' + err)
    }

    const linhas = app
      .db()
      .newQuery(
        'SELECT id, title, tracking_code, pillar, gossip_pillar, category_slugs, ' +
          'channel, owner FROM publications',
      )
      .all()

    const grupos = {}
    let semCodigo = 0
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
      grupos[grupo].push(l)
    }

    let criadas = 0
    let existiam = 0
    const feitas = []

    for (const grupo of Object.keys(grupos)) {
      const membros = grupos[grupo]

      // título: o do PT quando existir, senão o primeiro do grupo
      let base = membros[0]
      for (const m of membros) {
        const idCanal = String(m.getString('channel') || '')
        if (idCanal === '') continue
        try {
          const ch = app.findRecordById('channels', idCanal)
          if (String(ch.getString('locale')) === 'pt-BR') {
            base = m
            break
          }
        } catch (_) {}
      }

      let existente = null
      try {
        existente = app.findFirstRecordByData('content_pieces', 'group_key', grupo)
      } catch (_) {}
      if (existente) {
        existiam++
        continue
      }

      const p = new Record(col)

      // grava tudo com o valor do log junto, para o erro ser útil
      const definir = (campo, valor) => {
        try {
          p.set(campo, valor)
        } catch (err) {
          throw new Error(
            '[0029] grupo ' +
              grupo +
              ' | campo ' +
              campo +
              ' | valor ' +
              JSON.stringify(valor) +
              ' | ' +
              err,
          )
        }
      }

      definir('title', String(base.getString('title') || grupo))
      definir('group_key', String(grupo))
      definir('pillar', String(base.getString('pillar') || ''))
      const pilarGossip = String(base.getString('gossip_pillar') || '')
      if (pilarGossip !== '') definir('gossip_pillar', pilarGossip)
      definir('campaign', grupo.indexOf('-') > 0 ? grupo.split('-')[0] : '')
      definir('status', 'ativa')

      const dono = String(base.getString('owner') || '')
      if (dono !== '') definir('owner', dono)

      const cats = []
      const texto = String(base.getString('category_slugs') || '')
      for (const pedaco of texto.split(/[,;]/)) {
        const slug = pedaco.trim().toLowerCase()
        if (slug !== '' && slugParaId[slug] && cats.indexOf(slugParaId[slug]) === -1) {
          cats.push(String(slugParaId[slug]))
        }
      }
      if (cats.length > 0) definir('categories', cats)

      const canais = []
      for (const m of membros) {
        const idCanal = String(m.getString('channel') || '')
        if (idCanal !== '' && canais.indexOf(idCanal) === -1) canais.push(String(idCanal))
      }
      if (canais.length > 0) definir('target_channels', canais)

      try {
        app.save(p)
      } catch (err) {
        throw new Error(
          '[0029] SAO do grupo ' +
            grupo +
            ' | dono=' +
            JSON.stringify(dono) +
            ' | cats=' +
            JSON.stringify(cats) +
            ' | canais=' +
            JSON.stringify(canais) +
            ' | ' +
            err,
        )
      }
      criadas++
      feitas.push(grupo + '(' + membros.length + ')')
    }

    const total = app.db().newQuery('SELECT COUNT(*) AS n FROM content_pieces').one().getInt('n')
    const esperado = Object.keys(grupos).length

    console.log(
      '[0029] publicacoes: ' +
        linhas.length +
        ' | grupos: ' +
        esperado +
        ' | criadas: ' +
        criadas +
        ' | ja existiam: ' +
        existiam +
        ' | sem codigo: ' +
        semCodigo,
    )
    console.log('[0029] pecas: ' + total + ' -> ' + feitas.join(', '))

    if (total !== esperado) {
      throw new Error(
        '[0029] verificacao reprovada: esperava ' + esperado + ' pecas, encontrei ' + total,
      )
    }
  },
  (app) => {
    app.db().newQuery('DELETE FROM content_pieces').execute()
  },
)
