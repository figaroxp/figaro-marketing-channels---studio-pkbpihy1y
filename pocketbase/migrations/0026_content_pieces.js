// 0026_content_pieces.js
//
// PARTE 1/3 da troca de estrutura (decisão do Daniel, 05/12/2026):
//   "Cria o novo, migra o antigo para o novo e aí exclui o antigo."
//   Ordem dos canais: WhatsApp, Gossip, Instagram (Post e Stories).
//   Depois: Instagram Carrossel/Reels e Email.
//
// POR QUE EXISTE
//   Hoje `publications` mistura três coisas no mesmo registro: a IDEIA
//   (pilar, categoria, campanha, oferta) e a EXECUÇÃO (canal, idioma, texto).
//   Resultado: o mesmo conteúdo em PT/EN/IT vira três registros sem ligação,
//   e não há como medir "esta ideia funcionou" — só "este post funcionou".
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
// AGRUPAMENTO (o ponto delicado)
//   Os 9 posts viram 7 peças, porque BF D1 existe em PT, EN e IT — é a
//   MESMA ideia em três idiomas, e é exatamente isso que a estrutura nova
//   serve para dizer. O grupo é derivado do `tracking_code` sem o idioma
//   (BF26-PT-D1, BF26-EN-D1, BF26-IT-D1 -> BF26-D1). Sem essa dedução
//   automática, cada post viraria uma peça e a separação não teria efeito.
//   Post sem `tracking_code` vira peça própria, com group_key = próprio id.

migrate(
  (app) => {
    const agora = new Date().toISOString()

    // ---------- 1. a coleção `content_pieces` ----------
    let jaExiste = true
    try {
      app.findCollectionByNameOrId('content_pieces')
    } catch (_) {
      jaExiste = false
    }

    if (!jaExiste) {
      const pieces = new Collection({
        name: 'content_pieces',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "owner = @request.auth.id || @request.auth.role = 'admin'",
        deleteRule: "owner = @request.auth.id || @request.auth.role = 'admin'",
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
          {
            name: 'owner',
            type: 'relation',
            collectionId: '_pb_users_auth_',
            maxSelect: 1,
          },
          {
            name: 'categories',
            type: 'relation',
            collectionId: app.findCollectionByNameOrId('categories').id,
            maxSelect: 20,
          },
          {
            name: 'target_channels',
            type: 'relation',
            collectionId: app.findCollectionByNameOrId('channels').id,
            maxSelect: 20,
          },
        ],
        indexes: [
          'CREATE UNIQUE INDEX `idx_pieces_group_key` ON `content_pieces` (`group_key`)',
          'CREATE INDEX `idx_pieces_owner` ON `content_pieces` (`owner`)',
        ],
      })
      app.save(pieces)
      console.log('[0026] content_pieces criada')
    }

    // ---------- 2. semear as peças a partir de `publications` ----------
    // Leitura crua: não dispara hook de registro, e é só leitura.
    const linhas = $app
      .db()
      .newQuery(
        'SELECT id, title, tracking_code, pillar, gossip_pillar, category_slugs, ' +
          'channel, scheduled_for, owner, notes FROM publications',
      )
      .all()

    const colPieces = app.findCollectionByNameOrId('content_pieces')
    const colChannels = app.findCollectionByNameOrId('channels')
    const colCategories = app.findCollectionByNameOrId('categories')

    // slug -> id da taxonomia, para casar `category_slugs` com a árvore real
    let slugParaId = {}
    try {
      const cats = $app.db().newQuery('SELECT id, slug FROM categories').all()
      for (const c of cats) {
        slugParaId[String(c.getString('slug')).toLowerCase()] = c.getString('id')
      }
    } catch (err) {
      console.log('[0026] taxonomia não legível, categorias ficam vazias: ' + err)
    }

    const grupos = {}
    let semChave = 0

    for (const l of linhas) {
      const code = String(l.getString('tracking_code') || '').trim()
      let grupo = code
      if (code !== '') {
        // tira o idioma do código: BF26-PT-D1 -> BF26-D1
        grupo = code.replace(/-(PT|EN|IT|DE|FR|ES)(?=-|$)/i, '')
        if (grupo === code) semChave++
      } else {
        grupo = 'pb:' + l.getString('id')
        semChave++
      }
      if (!grupos[grupo]) grupos[grupo] = []
      grupos[grupo].push(l)
    }

    let criadas = 0
    let recusadas = 0
    const titulos = []

    for (const grupo of Object.keys(grupos)) {
      const membros = grupos[grupo]
      // título: o do PT quando existir, senão o primeiro do grupo
      let base = membros[0]
      for (const m of membros) {
        try {
          const ch = $app.findRecordById('channels', m.getString('channel'))
          if (ch && ch.getString('locale') === 'pt-BR') {
            base = m
            break
          }
        } catch (_) {}
      }

      // categorias: casar o texto livre com a taxonomia de 711 nós
      const cats = []
      const texto = String(base.getString('category_slugs') || '')
      for (const pedaco of texto.split(/[,;]/)) {
        const slug = pedaco.trim().toLowerCase()
        if (slug !== '' && slugParaId[slug] && cats.indexOf(slugParaId[slug]) === -1) {
          cats.push(slugParaId[slug])
        }
      }

      // canais previstos = os canais de todas as execuções do grupo
      const canais = []
      for (const m of membros) {
        const idCanal = m.getString('channel')
        if (idCanal !== '' && canais.indexOf(idCanal) === -1) canais.push(idCanal)
      }

      // idempotência: uma peça por group_key
      let existente = null
      try {
        existente = $app.findFirstRecordByData('content_pieces', 'group_key', grupo)
      } catch (_) {}

      if (existente) {
        recusadas++
        continue
      }

      const p = new Record(colPieces)
      p.set('title', String(base.getString('title') || grupo))
      p.set('group_key', grupo)
      p.set('pillar', base.getString('pillar') || '')
      p.set('gossip_pillar', base.getString('gossip_pillar') || '')
      // campanha sai do prefixo do código: BF26-D1 -> BF26
      const campanha = grupo.indexOf('-') > 0 ? grupo.split('-')[0] : ''
      p.set('campaign', campanha)
      p.set(
        'notes',
        'Criada em 05/12/2026 pela 0026 a partir de ' + membros.length + ' publicação(ões).',
      )
      p.set('status', 'ativa')
      p.set('owner', base.getString('owner') || '')
      if (cats.length > 0) p.set('categories', cats)
      if (canais.length > 0) p.set('target_channels', canais)

      try {
        app.save(p)
        criadas++
        titulos.push(grupo)
      } catch (err) {
        console.log('[0026] FALHOU peça ' + grupo + ': ' + err)
      }
    }

    // ---------- 3. verificação read-back ----------
    const total = $app.db().newQuery('SELECT COUNT(*) AS n FROM content_pieces').one().getInt('n')
    const fonte = linhas.length

    console.log(
      '[0026] publicações na origem: ' +
        fonte +
        ' | grupos: ' +
        Object.keys(grupos).length +
        ' | peças criadas agora: ' +
        criadas +
        ' | já existiam: ' +
        recusadas +
        ' | sem código de rastreio: ' +
        semChave,
    )
    console.log('[0026] peças na tabela: ' + total)
    console.log('[0026] grupos: ' + titulos.join(', '))

    if (total < Object.keys(grupos).length) {
      throw new Error(
        '[0026] verificação reprovada: ' +
          Object.keys(grupos).length +
          ' grupos esperados, ' +
          total +
          ' peças na tabela',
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
