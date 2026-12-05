// 0028_seed_content_pieces.js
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
// SÓ LÊ `publications`. Não altera nem apaga. A 0031 é que aposenta.
//
// TÉCNICA: cada `set` passa por um auxiliar que, se falhar, diz QUAL campo
// falhou. O erro genérico "Invalid variable type: must be a pointer" não
// aponta o campo, e bissectar no escuro custa um apply por tentativa.

migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('content_pieces')

    // auxiliar: seta e, se der erro, nomeia o campo
    const definir = (rec, campo, valor) => {
      try {
        rec.set(campo, valor)
      } catch (err) {
        throw new Error('[0028] campo "' + campo + '" recusou o valor: ' + err)
      }
    }

    // taxonomia: slug -> id, para casar o texto livre com a árvore de 711 nós
    let slugParaId = {}
    try {
      const cats = app.db().newQuery('SELECT id, slug FROM categories').all()
      for (const c of cats) {
        slugParaId[String(c.getString('slug')).toLowerCase()] = String(c.getString('id'))
      }
      console.log('[0028] taxonomia carregada: ' + cats.length + ' nos')
    } catch (err) {
      console.log('[0028] taxonomia ilegivel, categorias ficam vazias: ' + err)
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

      // --- campos de texto e select (todos com String explícito) ---
      definir(p, 'title', String(base.getString('title') || grupo))
      definir(p, 'group_key', String(grupo))
      definir(p, 'pillar', String(base.getString('pillar') || ''))
      const pilarGossip = String(base.getString('gossip_pillar') || '')
      if (pilarGossip !== '') definir(p, 'gossip_pillar', pilarGossip)
      definir(p, 'campaign', grupo.indexOf('-') > 0 ? grupo.split('-')[0] : '')
      definir(p, 'status', 'ativa')
      definir(
        p,
        'notes',
        'Criada em 05/12/2026 pela 0028 a partir de ' + membros.length + ' publicacao(oes).',
      )

      // --- relação simples ---
      const dono = String(base.getString('owner') || '')
      if (dono !== '') definir(p, 'owner', dono)

      // --- relações múltiplas: array de string JS puro ---
      const cats = []
      const texto = String(base.getString('category_slugs') || '')
      for (const pedaco of texto.split(/[,;]/)) {
        const slug = pedaco.trim().toLowerCase()
        if (slug !== '' && slugParaId[slug] && cats.indexOf(slugParaId[slug]) === -1) {
          cats.push(String(slugParaId[slug]))
        }
      }

      const canais = []
      for (const m of membros) {
        const idCanal = String(m.getString('channel') || '')
        if (idCanal !== '' && canais.indexOf(idCanal) === -1) canais.push(String(idCanal))
      }

      // grava primeiro sem relação: se o save passar, o problema é a relação
      try {
        app.save(p)
      } catch (err) {
        throw new Error('[0028] save sem relacoes falhou em ' + grupo + ': ' + err)
      }

      let relOk = true
      if (dono !== '') {
        try {
          p.set('owner', dono)
        } catch (err) {
          relOk = false
          console.log('[0028] ' + grupo + ': owner recusado -> ' + err)
        }
      }
      if (cats.length > 0) {
        try {
          p.set('categories', cats)
        } catch (err) {
          relOk = false
          console.log('[0028] ' + grupo + ': categories recusado -> ' + err)
        }
      }
      if (canais.length > 0) {
        try {
          p.set('target_channels', canais)
        } catch (err) {
          relOk = false
          console.log('[0028] ' + grupo + ': target_channels recusado -> ' + err)
        }
      }

      if (relOk) {
        app.save(p)
      } else {
        console.log('[0028] ' + grupo + ' gravada SEM relacoes (a 0029 preenche)')
      }

      criadas++
      feitas.push(grupo + '(' + membros.length + ')')
    }

    const total = app.db().newQuery('SELECT COUNT(*) AS n FROM content_pieces').one().getInt('n')
    const esperado = Object.keys(grupos).length

    console.log(
      '[0028] publicacoes: ' +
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
    console.log('[0028] pecas na tabela: ' + total + ' -> ' + feitas.join(', '))

    if (total !== esperado) {
      throw new Error(
        '[0028] verificacao reprovada: esperava ' + esperado + ' pecas, encontrei ' + total,
      )
    }
  },
  (app) => {
    app.db().newQuery('DELETE FROM content_pieces').execute()
    console.log('[0028] rollback: pecas removidas')
  },
)
