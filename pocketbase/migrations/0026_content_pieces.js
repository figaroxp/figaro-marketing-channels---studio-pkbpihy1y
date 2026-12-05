// 0026_content_pieces.js
//
// PARTE 1/3 da troca de estrutura (decisão do Daniel, 05/12/2026):
//   "Cria o novo, migra o antigo para o novo e aí exclui o antigo."
//   Ordem dos canais: WhatsApp, Gossip, Instagram (Post e Stories).
//   Depois: Instagram Carrossel/Reels e Email.
//
// POR QUE EXISTE
//   Hoje `publications` mistura a IDEIA (pilar, categoria, campanha) com a
//   EXECUÇÃO (canal, idioma, texto). O mesmo conteúdo em PT/EN/IT vira três
//   registros sem ligação, e não há como medir "esta ideia funcionou" — só
//   "este post funcionou".
//
//   A estrutura nova separa:
//     content_pieces   a IDEIA — uma por assunto, sem canal            (0026)
//     content_variants a EXECUÇÃO — uma por canal/formato              (0027)
//     content_blocks   os PEDAÇOS tipados — slides, frames, threads    (0027)
//
// ESTA MIGRAÇÃO SÓ CRIA E SÓ LÊ. Não apaga nada.
// `publications` continua intacta até a 0028 — se algo der errado aqui, o
// sistema antigo segue funcionando.
//
// ORDEM INTERNA: campos simples -> SQL -> relações -> índices.
//   Motivo: no JSVM do PocketBase a criação da coleção com TODAS as relações
//   no mesmo `new Collection` falhou com "Invalid variable type: must be a
//   pointer", sem indicar o campo. Criando primeiro o esqueleto e depois
//   acrescentando as relações por `fields.add(new RelationField(...))`, o
//   erro — se houver — aponta para um campo só.

migrate(
  (app) => {
    // ---------- 1. esqueleto: só campos simples ----------
    let col = null
    try {
      col = app.findCollectionByNameOrId('content_pieces')
      console.log('[0026] content_pieces já existia, sigo para o backfill')
    } catch (_) {
      col = new Collection({
        name: 'content_pieces',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != ''",
        fields: [
          { name: 'title', type: 'text', required: true },
          { name: 'summary', type: 'text' },
          { name: 'group_key', type: 'text' },
          // pilar AEC (A–E) e pilar Gossip são ortogonais: a mesma peça é
          // "D — Oportunidades" E "TRAVEL" ao mesmo tempo.
          { name: 'pillar', type: 'text' },
          {
            name: 'gossip_pillar',
            type: 'select',
            maxSelect: 1,
            values: ['LIVE', 'NIGHTLIFE', 'TOURISM', 'TRAVEL', 'GASTRONOMY', 'BOTTEGA 15'],
          },
          { name: 'campaign', type: 'text' },
          { name: 'audience', type: 'text' },
          { name: 'notes', type: 'text' },
          {
            name: 'status',
            type: 'select',
            maxSelect: 1,
            values: ['ativa', 'arquivada'],
          },
        ],
      })
      app.save(col)
      console.log('[0026] content_pieces criada (campos simples)')
      col = app.findCollectionByNameOrId('content_pieces')
    }

    // ---------- 2. relações, uma a uma ----------
    const idChannels = app.findCollectionByNameOrId('channels').id
    const idCategories = app.findCollectionByNameOrId('categories').id

    const relacoes = [
      { name: 'owner', collectionId: '_pb_users_auth_', maxSelect: 1 },
      { name: 'categories', collectionId: idCategories, maxSelect: 20 },
      { name: 'target_channels', collectionId: idChannels, maxSelect: 20 },
    ]
    let mudou = false
    for (const r of relacoes) {
      if (col.fields.getByName(r.name)) continue
      col.fields.add(
        new RelationField({
          name: r.name,
          collectionId: r.collectionId,
          maxSelect: r.maxSelect,
          cascadeDelete: false,
        }),
      )
      mudou = true
    }
    if (mudou) {
      app.save(col)
      col = app.findCollectionByNameOrId('content_pieces')
      console.log('[0026] relações acrescentadas')
    }

    // as regras de dono só podem ser escritas DEPOIS que o campo `owner`
    // existe: o save valida a regra contra os campos na mesma hora.
    col.updateRule = "owner = @request.auth.id || @request.auth.role = 'admin'"
    col.deleteRule = "owner = @request.auth.id || @request.auth.role = 'admin'"
    app.save(col)
    col = app.findCollectionByNameOrId('content_pieces')
    console.log('[0026] relações e regras de dono aplicadas')

    // ---------- 3. índices ----------
    const temIndice = (nome) => {
      for (const sql of col.indexes || []) {
        if (String(sql).indexOf(nome) >= 0) return true
      }
      return false
    }
    let idxMudou = false
    if (!temIndice('idx_pieces_group_key')) {
      col.addIndex('idx_pieces_group_key', true, 'group_key', '')
      idxMudou = true
    }
    if (!temIndice('idx_pieces_owner')) {
      col.addIndex('idx_pieces_owner', false, 'owner', '')
      idxMudou = true
    }
    if (idxMudou) {
      app.save(col)
      console.log('[0026] índices criados')
    }

    // ---------- 4. ler `publications` e agrupar ----------
    // Leitura crua (não dispara hook de registro) e só leitura.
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
        // tira o idioma do código: BF26-PT-D1 -> BF26-D1
        grupo = code.replace(/-(PT|EN|IT|DE|FR|ES)(?=-|$)/i, '')
        if (grupo === code) semCodigo++
      } else {
        grupo = 'pb:' + l.getString('id')
        semCodigo++
      }
      if (!grupos[grupo]) grupos[grupo] = []
      grupos[grupo].push(l)
    }

    // ---------- 5. taxonomia: slug -> id ----------
    let slugParaId = {}
    try {
      const cats = app.db().newQuery('SELECT id, slug FROM categories').all()
      for (const c of cats) {
        slugParaId[String(c.getString('slug')).toLowerCase()] = c.getString('id')
      }
      console.log('[0026] taxonomia carregada: ' + cats.length + ' nós')
    } catch (err) {
      console.log('[0026] taxonomia não legível, categorias ficam vazias: ' + err)
    }

    // ---------- 6. criar as peças ----------
    let criadas = 0
    let existiam = 0
    const feitas = []

    for (const grupo of Object.keys(grupos)) {
      const membros = grupos[grupo]

      // título: o do PT quando existir, senão o primeiro do grupo
      let base = membros[0]
      for (const m of membros) {
        const idCanal = m.getString('channel')
        if (!idCanal) continue
        try {
          const ch = app.findRecordById('channels', idCanal)
          if (ch.getString('locale') === 'pt-BR') {
            base = m
            break
          }
        } catch (_) {}
      }

      // idempotência: uma peça por group_key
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
      p.set('group_key', grupo)
      p.set('pillar', base.getString('pillar') || '')
      // select vazio é aceito; relation vazia NÃO ("must be a pointer").
      const pilarGossip = base.getString('gossip_pillar')
      if (pilarGossip) p.set('gossip_pillar', pilarGossip)
      // campanha sai do prefixo do código: BF26-D1 -> BF26
      p.set('campaign', grupo.indexOf('-') > 0 ? grupo.split('-')[0] : '')
      p.set('status', 'ativa')
      p.set(
        'notes',
        'Criada em 05/12/2026 pela 0026 a partir de ' + membros.length + ' publicação(ões).',
      )

      const dono = base.getString('owner')
      if (dono) p.set('owner', dono)

      // categorias: casar o texto livre com a taxonomia de 711 nós
      const cats = []
      const texto = String(base.getString('category_slugs') || '')
      for (const pedaco of texto.split(/[,;]/)) {
        const slug = pedaco.trim().toLowerCase()
        if (slug !== '' && slugParaId[slug] && cats.indexOf(slugParaId[slug]) === -1) {
          cats.push(slugParaId[slug])
        }
      }
      if (cats.length > 0) p.set('categories', cats)

      // canais previstos = os canais de todas as execuções do grupo
      const canais = []
      for (const m of membros) {
        const idCanal = m.getString('channel')
        if (idCanal !== '' && canais.indexOf(idCanal) === -1) canais.push(idCanal)
      }
      if (canais.length > 0) p.set('target_channels', canais)

      app.save(p)
      criadas++
      feitas.push(grupo + '(' + membros.length + ')')
    }

    // ---------- 7. verificação read-back ----------
    col = app.findCollectionByNameOrId('content_pieces')
    const total = app.db().newQuery('SELECT COUNT(*) AS n FROM content_pieces').one().getInt('n')
    const esperado = Object.keys(grupos).length

    console.log(
      '[0026] publicações na origem: ' +
        linhas.length +
        ' | grupos esperados: ' +
        esperado +
        ' | criadas agora: ' +
        criadas +
        ' | já existiam: ' +
        existiam +
        ' | sem código de rastreio: ' +
        semCodigo,
    )
    console.log('[0026] peças na tabela: ' + total)
    console.log('[0026] peças: ' + feitas.join(', '))

    const precisa = ['title', 'group_key', 'owner', 'categories', 'target_channels']
    for (const c of precisa) {
      if (!col.fields.getByName(c)) {
        throw new Error('[0026] campo ausente depois do save: ' + c)
      }
    }
    if (total !== esperado) {
      throw new Error(
        '[0026] verificação reprovada: esperava ' + esperado + ' peças, encontrei ' + total,
      )
    }
  },
  (app) => {
    // rollback: as peças são inteiramente derivadas; as execuções ainda
    // estão em `publications`, então nada se perde ao derrubar a coleção.
    try {
      app.delete(app.findCollectionByNameOrId('content_pieces'))
    } catch (_) {}
  },
)
