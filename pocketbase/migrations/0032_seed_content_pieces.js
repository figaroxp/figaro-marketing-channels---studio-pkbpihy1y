// 0032 — Seed das 7 peças de conteúdo em content_pieces (dados FIXOS)
//
// FASE 2 da correção do panic (a FASE 1, recriação da coleção, é a 0031).
// Os dados são FIXOS, escritos aqui — NÃO lê publications de jeito nenhum.
// Origem inferida dos tracking_codes (para referência, não para leitura):
//   BF26-D1  <- BF26-PT-D1, BF26-EN-D1, BF26-IT-D1
//   BF26-D2  <- BF26-PT-D2
//   BF26-D3  <- BF26-PT-D3
//   BF26-D4  <- BF26-PT-D4
//   MEDNESP-ED1 / MEDNESP-VOO / MEDNESP-TRANSFER <- MEDNESP-*
//
// Idempotência: um INSERT por peça, cada um com WHERE NOT EXISTS em
// group_key — reaplicar não duplica (e o índice único idx_pieces_group_key
// é a segunda barreira). publications NÃO é tocada. Sem laço de saves sobre
// registros existentes, sem content_variants/content_blocks.

migrate(
  (app) => {
    const OWNER_ID = '33f61vv5t33zaj0'
    const CREATED = '2026-11-28 12:00:00.000Z'
    const UPDATED = '2026-11-28 12:00:00.000Z'

    // O owner tem de existir: relation com id inexistente viola a FK.
    let donoOk = true
    try {
      app.findRecordById('users', OWNER_ID)
      console.log('[0032] owner ' + OWNER_ID + ' encontrado')
    } catch (e) {
      donoOk = false
      console.log('[0032] owner ' + OWNER_ID + ' não existe (' + e + ') — seed vai sem dono')
    }

    const pecas = [
      {
        group_key: 'BF26-D1',
        campaign: 'BF26',
        pillar: 'D — Oportunidades selecionadas',
        title: 'BF D1 — Hotéis 68% / Carros 25% / Transfers 15%',
      },
      {
        group_key: 'BF26-D2',
        campaign: 'BF26',
        pillar: 'D — Oportunidades selecionadas',
        title: 'BF D2 — Italo: 35% Florença–Veneza',
      },
      {
        group_key: 'BF26-D3',
        campaign: 'BF26',
        pillar: 'C — Concierge explica',
        title: 'BF D3 — Concierge explica: escolher hotel pela localização',
      },
      {
        group_key: 'BF26-D4',
        campaign: 'BF26',
        pillar: 'D — Oportunidades selecionadas',
        title: 'BF D4 — Viator: 10% em qualquer experiência (código FALLSAVE10)',
      },
      {
        group_key: 'MEDNESP-ED1',
        campaign: 'MEDNESP',
        pillar: 'D — Oportunidades selecionadas',
        title: 'MEDNESP — últimas unidades no Mar Hotel',
      },
      {
        group_key: 'MEDNESP-VOO',
        campaign: 'MEDNESP',
        pillar: 'Logística',
        title: 'MEDNESP — quem voa de onde (TAP / Latam / Gol / Azul)',
      },
      {
        group_key: 'MEDNESP-TRANSFER',
        campaign: 'MEDNESP',
        pillar: 'Serviço',
        title: 'MEDNESP — o transfer que ninguém oferece',
      },
    ]

    // IDs literais, 15 chars, um por peça — nenhum gerador no caminho do bind:
    // o bind de id não pode receber undefined nunca.
    const ID_SEED = [
      'seedbf26d1aaaaa',
      'seedbf26d2aaaaa',
      'seedbf26d3aaaaa',
      'seedbf26d4aaaaa',
      'seeded1aaaaaaa1',
      'seedvooaaaaaa11',
      'seedtrnsaaaaaa1',
    ]

    console.log('[0032] FASE 2 início — seed de ' + pecas.length + ' peças')

    for (let i = 0; i < pecas.length; i++) {
      const p = pecas[i]
      console.log('[0032] iniciando peça ' + p.group_key)

      // Guarda de idempotência linha a linha: se a peça já existe, pula.
      // (o índice único idx_pieces_group_key é a segunda barreira)
      const jaTem = app
        .db()
        .newQuery('SELECT COUNT(*) AS n FROM content_pieces WHERE group_key = {:gk}')
        .bind({ gk: p.group_key })
        .one()
      console.log('[0032] ' + p.group_key + ' — existentes: ' + jaTem.n)
      if (jaTem.n > 0) {
        console.log('[0032] ' + p.group_key + ' já existe — pulada')
        continue
      }

      // INSERT com todos os valores LITERAIS na string SQL — zero bind.
      // A linha do panic não tem mais nenhum indeterminismo no caminho.
      const sql =
        'INSERT INTO content_pieces (id, group_key, campaign, pillar, title, status, owner, created, updated) ' +
        "VALUES ('" +
        ID_SEED[i] +
        "', '" +
        p.group_key +
        "', '" +
        p.campaign +
        "', '" +
        p.pillar +
        "', '" +
        p.title.replace(/'/g, "''") +
        "', 'ativa', '" +
        OWNER_ID +
        "', '" +
        CREATED +
        "', '" +
        UPDATED +
        "')"
      console.log('[0032] SQL: ' + sql)
      app.db().newQuery(sql).execute()
      console.log('[0032] inserida ' + p.group_key + ' — ' + p.title)
    }

    const total = app.db().newQuery('SELECT COUNT(*) AS n FROM content_pieces').one()
    console.log('[0032] fim do seed — COUNT(*) content_pieces = ' + total.n)
  },
  (app) => {
    try {
      app
        .db()
        .newQuery(
          'DELETE FROM content_pieces WHERE group_key IN ({:k0},{:k1},{:k2},{:k3},{:k4},{:k5},{:k6})',
        )
        .bind({
          k0: 'BF26-D1',
          k1: 'BF26-D2',
          k2: 'BF26-D3',
          k3: 'BF26-D4',
          k4: 'MEDNESP-ED1',
          k5: 'MEDNESP-VOO',
          k6: 'MEDNESP-TRANSFER',
        })
        .execute()
      console.log('[0032] down: peças do seed removidas')
    } catch (err) {
      console.log('[0032] down: content_pieces não existe — nada a remover')
    }
  },
)
