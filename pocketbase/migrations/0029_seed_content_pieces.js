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
// ARMADILHA QUE CUSTOU 5 TENTATIVAS (não repetir):
//   Em SQL cru (`app.db().newQuery(...)`), a coluna de um campo de RELAÇÃO
//   vem como o valor do banco — um JSON array, tipo `["abc123"]` — e NÃO
//   como o id. `row.getString('owner')` devolve `["abc123"]` com os
//   colchetes. Passar isso para uma relação dá
//   "Invalid variable type: must be a pointer", que é um PANIC do Go:
//   ele NÃO é capturável por try/catch em JS, por isso o erro aparecia
//   sempre cru, sem a mensagem do meu wrapper.
//   Solução: SQL cru só para descobrir os ids; o registro é carregado com
//   `app.findRecordById`, e aí os getters devolvem o id limpo.

migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('content_pieces')

    const definir = (p, campo, valor) => {
      try {
        p.set(campo, valor)
      } catch (err) {
        throw new Error('[0029] campo ' + campo + ' valor ' + JSON.stringify(valor) + ' -> ' + err)
      }
    }

    // taxonomia: slug -> id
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

    // 1) SQL cru SÓ para os ids das publicações
    const ids = []
    const cru = app.db().newQuery('SELECT id FROM publications').all()
    for (const r of cru) ids.push(String(r.getString('id')))
    console.log('[0029] publicacoes encontradas: ' + ids.length)

    // 2) carrega cada uma pelo próprio PocketBase (getters confiáveis)
    const registros = []
    for (const id of ids) {
      try {
        registros.push(app.findRecordById('publications', id))
      } catch (err) {
        console.log('[0029] publicacao ' + id + ' ilegivel: ' + err)
      }
    }

    // 3) agrupa
    const grupos = {}
    let semCodigo = 0
    for (const l of registros) {
      const code = String(l.getString('tracking_code') || '').trim()
      let grupo
      if (code !== '') {
        grupo = code.replace(/-(PT|EN|IT|DE|FR|ES)(?=-|$)/i, '')
        if (grupo === code) semCodigo++
      } else {
        grupo = 'pb:' + l.id
        semCodigo++
      }
      if (!grupos[grupo]) grupos[grupo] = []
      grupos[grupo].push(l)
    }

    // 4) cria as peças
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

      // idempotência: uma peça por group_key
      // NÃO usar findFirstRecordByData com group_key: quando não acha, em vez
      // de devolver erro em JS ele estoura panic do Go (não capturável).
      const jaTem = app
        .db()
        .newQuery('SELECT COUNT(*) AS n FROM content_pieces WHERE group_key = {:k}')
        .bind({ k: grupo })
        .one()
        .getInt('n')
      if (jaTem > 0) {
        existiam++
        continue
      }

      const p = new Record(col)
      definir(p, 'title', String(base.getString('title') || grupo))
      definir(p, 'group_key', String(grupo))
      definir(p, 'pillar', String(base.getString('pillar') || ''))
      const pilarGossip = String(base.getString('gossip_pillar') || '')
      if (pilarGossip !== '') definir(p, 'gossip_pillar', pilarGossip)
      definir(p, 'campaign', grupo.indexOf('-') > 0 ? grupo.split('-')[0] : '')
      definir(p, 'status', 'ativa')

      const dono = String(base.getString('owner') || '')
      if (dono !== '') definir(p, 'owner', dono)

      const cats = []
      const texto = String(base.getString('category_slugs') || '')
      for (const pedaco of texto.split(/[,;]/)) {
        const slug = pedaco.trim().toLowerCase()
        if (slug !== '' && slugParaId[slug] && cats.indexOf(slugParaId[slug]) === -1) {
          cats.push(String(slugParaId[slug]))
        }
      }
      if (cats.length > 0) definir(p, 'categories', cats)

      const canais = []
      for (const m of membros) {
        const idCanal = String(m.getString('channel') || '')
        if (idCanal !== '' && canais.indexOf(idCanal) === -1) canais.push(String(idCanal))
      }
      if (canais.length > 0) definir(p, 'target_channels', canais)

      try {
        app.save(p)
      } catch (err) {
        throw new Error('[0029] save do grupo ' + grupo + ' -> ' + err)
      }
      criadas++
      feitas.push(grupo + '(' + membros.length + ')')
    }

    // 5) verificação
    const total = app.db().newQuery('SELECT COUNT(*) AS n FROM content_pieces').one().getInt('n')
    const esperado = Object.keys(grupos).length

    console.log(
      '[0029] publicacoes: ' +
        registros.length +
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
