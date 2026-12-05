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
// SÓ LÊ `publications`. Não altera nem apaga. A aposentadoria vem depois,
// quando as execuções estiverem na coleção nova e conferidas.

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
      console.log('[0029] taxonomia carregada: ' + cats.length + ' nos')
    } catch (err) {
      console.log('[0029] taxonomia ilegivel, categorias ficam vazias: ' + err)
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
      p.set('title', String(base.getString('title') || grupo))
      p.set('group_key', String(grupo))
      p.set('pillar', String(base.getString('pillar') || ''))
      const pilarGossip = String(base.getString('gossip_pillar') || '')
      if (pilarGossip !== '') p.set('gossip_pillar', pilarGossip)
      p.set('campaign', grupo.indexOf('-') > 0 ? grupo.split('-')[0] : '')
      p.set('status', 'ativa')
      p.set(
        'notes',
        'Criada em 05/12/2026 pela 0029 a partir de ' + membros.length + ' publicacao(oes).',
      )

      const dono = String(base.getString('owner') || '')
      if (dono !== '') p.set('owner', dono)

      const cats = []
      const texto = String(base.getString('category_slugs') || '')
      for (const pedaco of texto.split(/[,;]/)) {
        const slug = pedaco.trim().toLowerCase()
        if (slug !== '' && slugParaId[slug] && cats.indexOf(slugParaId[slug]) === -1) {
          cats.push(String(slugParaId[slug]))
        }
      }
      if (cats.length > 0) p.set('categories', cats)

      const canais = []
      for (const m of membros) {
        const idCanal = String(m.getString('channel') || '')
        if (idCanal !== '' && canais.indexOf(idCanal) === -1) canais.push(String(idCanal))
      }
      if (canais.length > 0) p.set('target_channels', canais)

      try {
        app.save(p)
      } catch (err) {
        throw new Error('[0029] falhou a peca ' + grupo + ': ' + err)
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
    console.log('[0029] pecas na tabela: ' + total + ' -> ' + feitas.join(', '))

    if (total !== esperado) {
      throw new Error(
        '[0029] verificacao reprovada: esperava ' + esperado + ' pecas, encontrei ' + total,
      )
    }
  },
  (app) => {
    app.db().newQuery('DELETE FROM content_pieces').execute()
    console.log('[0029] rollback: pecas removidas')
  },
)
