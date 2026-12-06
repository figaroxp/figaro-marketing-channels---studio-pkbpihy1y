// 0032 — Seed das 7 peças de conteúdo em content_pieces (dados FIXOS)
//
// FASE 2 da correção do panic (a FASE 1, recriação da coleção, é a 0031).
// Os dados são FIXOS, escritos aqui — NÃO lê publications de jeito nenhum.
// Origem inferida dos tracking_codes (apenas referência conceitual):
//   BF26-D1  <- BF26-PT-D1, BF26-EN-D1, BF26-IT-D1
//   BF26-D2  <- BF26-PT-D2
//   BF26-D3  <- BF26-PT-D3
//   BF26-D4  <- BF26-PT-D4
//   MEDNESP-ED1 / MEDNESP-VOO / MEDNESP-TRANSFER <- MEDNESP-*
//
// Idempotência: INSERT OR IGNORE via índice único idx_pieces_group_key
// (SQLite dialeto nativo PocketBase).
// Reaplicar não duplica nem panica.
// publications NÃO é tocada. Sem laço de saves, sem app.findRecordById,
// sem .bind(), sem parâmetros dinâmicos. Apenas SQL cru com literais.

migrate(
  (app) => {
    const OWNER_ID = '33f61vv5t33zaj0'
    const CREATED = '2026-11-28 12:00:00.000Z'
    const UPDATED = '2026-11-28 12:00:00.000Z'

    console.log('[0032] FASE 2 início — seed das 7 peças em content_pieces')

    const inserts = [
      {
        id: 'seedbf26d1aaaaa',
        group_key: 'BF26-D1',
        campaign: 'BF26',
        pillar: 'D — Oportunidades selecionadas',
        gossip_pillar: 'TRAVEL',
        title: 'BF D1 — Hotéis 68% / Carros 25% / Transfers 15%',
        summary: 'Hotéis até 68%, aluguel de carros até 25% e transfers até 15%',
        audience: 'Viajantes Figaro XP',
        notes: 'Texto base PT com versões adaptadas EN e IT',
        status: 'ativa',
      },
      {
        id: 'seedbf26d2aaaaa',
        group_key: 'BF26-D2',
        campaign: 'BF26',
        pillar: 'D — Oportunidades selecionadas',
        gossip_pillar: 'TRAVEL',
        title: 'BF D2 — Italo: 35% Florença–Veneza',
        summary: 'Até 35% de desconto na rota Florença–Veneza pelo trem de alta velocidade Italo',
        audience: 'Viajantes Itália',
        notes: 'Oferta nova em relação a D1 (não repete hotel)',
        status: 'ativa',
      },
      {
        id: 'seedbf26d3aaaaa',
        group_key: 'BF26-D3',
        campaign: 'BF26',
        pillar: 'C — Concierge explica',
        gossip_pillar: 'TRAVEL',
        title: 'BF D3 — Concierge explica: escolher hotel pela localização',
        summary: 'Critérios práticos para seleção de hotel com base em localização e logística',
        audience: 'Público geral de viagens',
        notes: 'Pilar C: dia sem oferta no meio da semana de BF',
        status: 'ativa',
      },
      {
        id: 'seedbf26d4aaaaa',
        group_key: 'BF26-D4',
        campaign: 'BF26',
        pillar: 'D — Oportunidades selecionadas',
        gossip_pillar: 'TOURISM',
        title: 'BF D4 — Viator: 10% em qualquer experiência (código FALLSAVE10)',
        summary: 'Desconto de 10% em experiências e passeios com código FALLSAVE10',
        audience: 'Viajantes e turistas',
        notes: 'Revisado pelo Daniel',
        status: 'ativa',
      },
      {
        id: 'seeded1aaaaaaa1',
        group_key: 'MEDNESP-ED1',
        campaign: 'MEDNESP',
        pillar: 'D — Oportunidades selecionadas',
        gossip_pillar: 'TRAVEL',
        title: 'MEDNESP — últimas unidades no Mar Hotel',
        summary: 'Pré-reserva exclusiva de unidades no Mar Hotel para congressistas',
        audience: 'Congressistas e participantes MEDNESP',
        notes: 'Estoque próprio: pré-reserva Figaro XP',
        status: 'ativa',
      },
      {
        id: 'seedvooaaaaaa11',
        group_key: 'MEDNESP-VOO',
        campaign: 'MEDNESP',
        pillar: 'Logística',
        gossip_pillar: 'TRAVEL',
        title: 'MEDNESP — quem voa de onde (TAP / Latam / Gol / Azul)',
        summary: 'Guia de malha aérea e conexões para chegada ao congresso',
        audience: 'Congressistas MEDNESP',
        notes: 'Cias aéreas informadas por Daniel',
        status: 'ativa',
      },
      {
        id: 'seedtrnsaaaaaa1',
        group_key: 'MEDNESP-TRANSFER',
        campaign: 'MEDNESP',
        pillar: 'Serviço',
        gossip_pillar: 'TRAVEL',
        title: 'MEDNESP — o transfer que ninguém oferece',
        summary: 'Logística dedicada de transfer interno Figaro XP',
        audience: 'Congressistas MEDNESP',
        notes: 'Transfer com organização interna Figaro XP',
        status: 'ativa',
      },
    ]

    for (let i = 0; i < inserts.length; i++) {
      const p = inserts[i]
      const sql =
        'INSERT OR IGNORE INTO content_pieces (' +
        'id, group_key, campaign, pillar, gossip_pillar, title, summary, audience, notes, status, owner, created, updated' +
        ') VALUES (' +
        "'" +
        p.id +
        "', " +
        "'" +
        p.group_key +
        "', " +
        "'" +
        p.campaign +
        "', " +
        "'" +
        p.pillar.replace(/'/g, "''") +
        "', " +
        "'" +
        p.gossip_pillar +
        "', " +
        "'" +
        p.title.replace(/'/g, "''") +
        "', " +
        "'" +
        p.summary.replace(/'/g, "''") +
        "', " +
        "'" +
        p.audience.replace(/'/g, "''") +
        "', " +
        "'" +
        p.notes.replace(/'/g, "''") +
        "', " +
        "'" +
        p.status +
        "', " +
        "'" +
        OWNER_ID +
        "', " +
        "'" +
        CREATED +
        "', " +
        "'" +
        UPDATED +
        "'" +
        ')'

      console.log('[0032] Executando INSERT ' + p.group_key)
      app.db().newQuery(sql).execute()
      console.log('[0032] OK ' + p.group_key)
    }

    console.log('[0032] FASE 2 concluída com sucesso')
  },
  (app) => {
    try {
      const keys = [
        "'BF26-D1'",
        "'BF26-D2'",
        "'BF26-D3'",
        "'BF26-D4'",
        "'MEDNESP-ED1'",
        "'MEDNESP-VOO'",
        "'MEDNESP-TRANSFER'",
      ]
      const sql = 'DELETE FROM content_pieces WHERE group_key IN (' + keys.join(', ') + ')'
      app.db().newQuery(sql).execute()
      console.log('[0032] down: peças do seed removidas')
    } catch (err) {
      console.log('[0032] down: content_pieces não existe — nada a remover')
    }
  },
)
