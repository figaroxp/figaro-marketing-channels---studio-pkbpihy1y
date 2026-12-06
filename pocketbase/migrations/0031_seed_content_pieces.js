// 0031 — Seed de content_pieces a partir de publications
//
// Histórico: migrações que persistiam linhas em content_pieces via
// new Record(col) + app.save(record) panicavam com "invalid memory address
// or nil pointer dereference" durante o apply. Esta migração contorna o
// caminho Record/save: cada peça entra por INSERT em SQL cru
// (app.db().newQuery), um por peça, sem laço de app.save.
//
// Origem: 9 linhas em publications (owner 33f61vv5t33zaj0), agrupadas por
// tracking_code sem o token de idioma (PT/EN/IT) => 7 peças.
// Decisões declaradas pelo Daniel:
// - summary/audience/notes vazios (publications não tem resumo — lacuna);
// - gossip_pillar vazio (ortogonal ao pillar — não fundir);
// - categories e target_channels NÃO preenchidos (mapear category_slugs
//   para a taxonomia é decisão dele — lacuna declarada);
// - status "ativa".
//
// Idempotente: ON CONFLICT(group_key) DO NOTHING (índice idx_pieces_group_key)
// + guarda que só insere quando a tabela ainda não tem nenhuma das 7 chaves.
// Nunca toca em publications.

migrate(
  (app) => {
    // Marcador diagnóstico na primeira linha: se o panic acontece antes dele,
    // o problema está fora do corpo da migração (runner/carga do arquivo);
    // se aparece e o próximo não, o panic está no SELECT da guarda.
    console.log('[0031] up() iniciou')
    const OWNER_ID = '33f61vv5t33zaj0'
    const CREATED = '2026-12-08 12:00:00.000Z' // explícitos: SQL cru não passa pelos autodate
    const UPDATED = '2026-12-08 12:00:00.000Z'

    // Guarda de idempotência: se a tabela já tem linhas deste seed, não insere
    // nada. Usa SELECT COUNT(*) sem bind — consulta simples, sempre retornável.
    // A proteção linha a linha por group_key fica no ON CONFLICT(group_key)
    // DO NOTHING de cada INSERT.
    const existentes = app.db().newQuery('SELECT COUNT(*) AS n FROM content_pieces').one()
    console.log('[0031] guarda: COUNT(*) content_pieces = ' + existentes.n)
    if (existentes.n > 0) {
      console.log('[0031] content_pieces já tem linhas — nada a inserir')
      return
    }

    // 7 peças, uma por linha; insert direto, sem Record/save.
    const pecas = [
      {
        group_key: 'BF26-D1',
        campaign: 'BF26',
        pillar: 'D — Oportunidades selecionadas',
        title: 'BF D1 — Hotéis 68% / Carros 25% / Transfers 15%',
        origens: 'BF26-PT-D1, BF26-EN-D1, BF26-IT-D1',
      },
      {
        group_key: 'BF26-D2',
        campaign: 'BF26',
        pillar: 'D — Oportunidades selecionadas',
        title: 'BF D2 — Italo: 35% Florença–Veneza',
        origens: 'BF26-PT-D2',
      },
      {
        group_key: 'BF26-D3',
        campaign: 'BF26',
        pillar: 'C — Concierge explica',
        title: 'BF D3 — Concierge explica: escolher hotel pela localização',
        origens: 'BF26-PT-D3',
      },
      {
        group_key: 'BF26-D4',
        campaign: 'BF26',
        pillar: 'D — Oportunidades selecionadas',
        title: 'BF D4 — Viator: 10% em qualquer experiência (código FALLSAVE10)',
        origens: 'BF26-PT-D4',
      },
      {
        group_key: 'MEDNESP-ED1',
        campaign: 'MEDNESP',
        pillar: 'D — Oportunidades selecionadas',
        title: 'MEDNESP — últimas unidades no Mar Hotel',
        origens: 'MEDNESP-ED1',
      },
      {
        group_key: 'MEDNESP-VOO',
        campaign: 'MEDNESP',
        pillar: 'Logística',
        title: 'MEDNESP — quem voa de onde (TAP / Latam / Gol / Azul)',
        origens: 'MEDNESP-VOO',
      },
      {
        group_key: 'MEDNESP-TRANSFER',
        campaign: 'MEDNESP',
        pillar: 'Serviço',
        title: 'MEDNESP — o transfer que ninguém oferece',
        origens: 'MEDNESP-TRANSFER',
      },
    ]

    console.log('[0031] iniciando seed de content_pieces — 7 inserts em SQL cru')

    for (const p of pecas) {
      // Assinatura do PocketBase: randomStringWithAlphabet(tamanho, alfabeto)
      const id = $security.randomStringWithAlphabet(15, 'abcdefghijklmnopqrstuvwxyz0123456789')
      app
        .db()
        .newQuery(
          'INSERT INTO content_pieces (id, group_key, campaign, pillar, title, status, owner, created, updated) ' +
            "VALUES ({:id}, {:group_key}, {:campaign}, {:pillar}, {:title}, 'ativa', {:owner}, {:created}, {:updated}) " +
            'ON CONFLICT(group_key) DO NOTHING',
        )
        .bind({
          id: id,
          group_key: p.group_key,
          campaign: p.campaign,
          pillar: p.pillar,
          title: p.title,
          owner: OWNER_ID,
          created: CREATED,
          updated: UPDATED,
        })
        .execute()
      console.log('[0031] inserida peça ' + p.group_key + ' — ' + p.title)
    }

    const total = app.db().newQuery('SELECT COUNT(*) AS n FROM content_pieces').one()
    console.log('[0031] fim do seed — COUNT(*) content_pieces = ' + total.n)
  },
  (app) => {
    // down: remove apenas as 7 peças deste seed; publications nunca é tocada.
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
    console.log('[0031] down: peças do seed removidas')
  },
)
