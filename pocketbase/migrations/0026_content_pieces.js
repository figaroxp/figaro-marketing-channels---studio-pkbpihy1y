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
//
// ARMADILHAS APRENDIDAS NESTA MIGRAÇÃO (não repetir):
//   · dentro de `migrate` o handle é `app`, NUNCA `$app` (esse é de hook);
//   · relation recebe id ou array, e string vazia dá
//     "Invalid variable type: must be a pointer" — só setar quando houver;
//   · coleção criada na mesma migração precisa ser resolvida por
//     `findCollectionByNameOrId` ANTES do laço, porque consulta id dentro do
//     laço pode não enxergar o schema recém-criado.

migrate(
  (app) => {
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

    // ---------- 2. resolver as coleções UMA vez, antes do laço ----------
    const colPieces = app.findCollectionByNameOrId('content_pieces')
    const colChannels = app.findCollectionByNameOrId('channels')
    const colCategories = app.findCollectionByNameOrId('categories')
    console.log(
      '[0026] coleções: pieces=' +
        colPieces.id +
        ' channels=' +
        colChannels.id +
        ' categories=' +
        colCategories.id,
    )

    // slug -> id da taxonomia, para casar `category_slugs` com a árvore real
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

    // ---------- 3. ler `publications` e agrupar ----------
    // Leitura crua: não dispara hook de registro, e é só leitura.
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

    // ---------- 4. criar as peças ----------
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

      const p = new Record(colPieces)
      p.set('title', String(base.getString('title') || grupo))
      p.set('group_key', grupo)
      p.set('pillar', base.getString('pillar') || '')
      // select vazio é aceito; relation vazia NÃO. Só setar o que existe.
      const pilarGossip = base.getString('gossip_pillar')
      if (pilarGossip) p.set('gossip_pillar', pilarGossip)
      // campanha sai do prefixo do código: BF26-D1 -> BF26
      const campanha = grupo.indexOf('-') > 0 ? grupo.split('-')[0] : ''
      p.set('campaign', campanha)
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

      try {
        app.save(p)
        criadas++
        feitas.push(grupo + '(' + membros.length + ')')
      } catch (err) {
        throw new Error('[0026] falhou a peça ' + grupo + ': ' + err)
      }
    }

    // ---------- 5. verificação read-back ----------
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

    if (total !== esperado) {
      throw new Error(
        '[0026] verificação reprovada: esperava ' + esperado + ' peças, encontrei ' + total,
      )
    }
    if (total < linhas.length) {
      console.log('[0026] ok: ' + linhas.length + ' execuções agrupadas em ' + total + ' peças')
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
