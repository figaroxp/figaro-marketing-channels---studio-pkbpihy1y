// 0042_repara_seed_content_pieces.js
//
// DIAGNÓSTICO (06/12/2026), a partir do log REAL da tela:
//
//   GET /api/collections/content_pieces/records?page=1&perPage=1000
//   -> 200 OK, items: []
//
// A tela não falha: a consulta roda e volta VAZIA (as outras coleções também
// respondem 200). Ou seja, o problema é o DADO, não a tela nem a regra.
//
// Erros cometidos nas migrações anteriores, todos corrigidos aqui:
//   1) 0032 gravou `id` com 14 caracteres. O PocketBase exige 15 (^[a-z0-9]+$).
//   2) 0032 gravou `owner` como id solto; campo de relação guarda JSON array.
//      0039 tentou consertar, mas o próprio SELECT nunca funcionou aqui.
//   3) 0032/0037 nunca conferiram se a linha entrou: INSERT que não grava
//      passa calado. Esta migração CONFERE.
//
// Estratégia: apagar por group_key (sem SELECT), regravar no formato correto
// e VERIFICAR com findRecordsByFilter, que devolve array (vazio é seguro) e
// remonta o registro — se o formato de relação estiver errado, é aqui que
// aparece. Se não sobrirem 7 linhas legíveis, LANÇA ERRO com o relatório:
// é o único caminho de dado de migração até mim (console.log não chega nos
// logs; só request/hook/cron).

migrate(
  (app) => {
    const OWNER = '6yk8mzxvw0me9iz' // Daniel Kosttás (admin)
    const OWNER_JSON = '["' + OWNER + '"]' // formato de campo de relação
    const q = (s) => String(s).replace(/'/g, "''")

    const pecas = [
      {
        id: 'seedbf26d1aaaaa',
        gk: 'BF26-D1',
        campaign: 'BF26',
        pillar: 'D — Oportunidades selecionadas',
        title: 'BF D1 — Hotéis 68% / Carros 25% / Transfers 15%',
        summary: 'Hotéis até 68%, aluguel de carros até 25% e transfers até 15%',
        audience: 'Viajantes Figaro XP',
        notes:
          'Uma peça, três idiomas (PT/EN/IT). created herdado da publicação de origem (23/11/2026), não é a data em que a peça foi criada.',
        created: '2026-11-23 19:18:53.358Z',
      },
      {
        id: 'seedbf26d2aaaaa',
        gk: 'BF26-D2',
        campaign: 'BF26',
        pillar: 'D — Oportunidades selecionadas',
        title: 'BF D2 — Italo: 35% Florença–Veneza',
        summary: 'Até 35% de desconto na rota Florença–Veneza pelo trem de alta velocidade Italo',
        audience: 'Viajantes Itália',
        notes:
          'Oferta nova em relação a D1, não repete hotel. created herdado da publicação de origem (25/11/2026).',
        created: '2026-11-25 10:55:10.222Z',
      },
      {
        id: 'seedbf26d3aaaaa',
        gk: 'BF26-D3',
        campaign: 'BF26',
        pillar: 'C — Concierge explica',
        title: 'BF D3 — Concierge explica: escolher hotel pela localização',
        summary: 'Critérios práticos para seleção de hotel com base em localização e logística',
        audience: 'Público geral de viagens',
        notes:
          'Pilar C: dia sem oferta no meio da semana de BF. created herdado da publicação de origem (25/11/2026).',
        created: '2026-11-25 12:48:42.678Z',
      },
      {
        id: 'seedbf26d4aaaaa',
        gk: 'BF26-D4',
        campaign: 'BF26',
        pillar: 'D — Oportunidades selecionadas',
        title: 'BF D4 — Viator: 10% em qualquer experiência (código FALLSAVE10)',
        summary: 'Desconto de 10% em experiências e passeios com código FALLSAVE10',
        audience: 'Viajantes e turistas',
        notes: 'Revisado pelo Daniel. created herdado da publicação de origem (26/11/2026).',
        created: '2026-11-26 16:11:20.121Z',
      },
      {
        id: 'seedmednesped11',
        gk: 'MEDNESP-ED1',
        campaign: 'MEDNESP',
        pillar: 'D — Oportunidades selecionadas',
        title: 'MEDNESP — últimas unidades no Mar Hotel',
        summary: 'Pré-reserva exclusiva de unidades no Mar Hotel para congressistas',
        audience: 'Congressistas e participantes MEDNESP',
        notes:
          'Estoque próprio: pré-reserva Figaro XP. created herdado da publicação de origem (23/11/2026).',
        created: '2026-11-23 19:18:53.359Z',
      },
      {
        id: 'seedmednespvoo1',
        gk: 'MEDNESP-VOO',
        campaign: 'MEDNESP',
        pillar: 'Logística',
        title: 'MEDNESP — quem voa de onde (TAP / Latam / Gol / Azul)',
        summary: 'Guia de malha aérea e conexões para chegada ao congresso',
        audience: 'Congressistas MEDNESP',
        notes:
          'Cias aéreas informadas por Daniel. created herdado da publicação de origem (23/11/2026).',
        created: '2026-11-23 19:18:53.359Z',
      },
      {
        id: 'seedmednesptrf1',
        gk: 'MEDNESP-TRANSFER',
        campaign: 'MEDNESP',
        pillar: 'Serviço',
        title: 'MEDNESP — o transfer que ninguém oferece',
        summary: 'Logística dedicada de transfer interno Figaro XP',
        audience: 'Congressistas MEDNESP',
        notes:
          'Transfer com organização interna Figaro XP. created herdado da publicação de origem (23/11/2026).',
        created: '2026-11-23 19:18:53.359Z',
      },
    ]

    // 1. limpa resíduo (inclusive ids de 14 chars da 0032) por group_key
    const chaves = pecas.map((p) => "'" + p.gk + "'").join(', ')
    app
      .db()
      .newQuery('DELETE FROM content_pieces WHERE group_key IN (' + chaves + ')')
      .execute()

    // 2. grava no formato que a API sabe ler
    for (let i = 0; i < pecas.length; i++) {
      const p = pecas[i]
      const sql =
        'INSERT INTO content_pieces ' +
        '(id, title, summary, group_key, pillar, campaign, audience, notes, status, owner, categories, target_channels, created, updated) VALUES (' +
        "'" +
        p.id +
        "', " +
        "'" +
        q(p.title) +
        "', " +
        "'" +
        q(p.summary) +
        "', " +
        "'" +
        p.gk +
        "', " +
        "'" +
        q(p.pillar) +
        "', " +
        "'" +
        p.campaign +
        "', " +
        "'" +
        q(p.audience) +
        "', " +
        "'" +
        q(p.notes) +
        "', " +
        "'ativa', " +
        "'" +
        OWNER_JSON +
        "', " +
        "'[]', '[]', " +
        "'" +
        p.created +
        "', " +
        "'" +
        p.created +
        "'" +
        ')'
      app.db().newQuery(sql).execute()
    }

    // 3. VERIFICAÇÃO — lê como a API lê, remontando o registro
    let lidas = []
    let erroLeitura = ''
    try {
      lidas = app.findRecordsByFilter('content_pieces', '', '-created', 50, 0)
    } catch (e) {
      erroLeitura = String(e)
    }

    const total = lidas.length
    if (total !== 7) {
      const vistos = lidas.map((r) => r.getString('group_key')).join(', ')
      throw new Error(
        '[0042] FALHOU: lidas=' +
          total +
          ' (esperado 7)' +
          (erroLeitura ? ' | erro de leitura: ' + erroLeitura : '') +
          (vistos ? ' | group_keys lidos: ' + vistos : ''),
      )
    }

    // 4. confere que o dono devolve o Daniel e que a relação é lista
    const fora = []
    for (let i = 0; i < lidas.length; i++) {
      const r = lidas[i]
      if (r.getString('owner') !== OWNER_JSON) {
        fora.push(r.getString('group_key') + ' owner=' + r.getString('owner'))
      }
    }
    if (fora.length) {
      throw new Error('[0042] owner fora do formato em: ' + fora.join(' | '))
    }
  },
  (app) => {
    try {
      const chaves = [
        "'BF26-D1'",
        "'BF26-D2'",
        "'BF26-D3'",
        "'BF26-D4'",
        "'MEDNESP-ED1'",
        "'MEDNESP-VOO'",
        "'MEDNESP-TRANSFER'",
      ].join(', ')
      app
        .db()
        .newQuery('DELETE FROM content_pieces WHERE group_key IN (' + chaves + ')')
        .execute()
    } catch (e) {
      // nada a desfazer
    }
  },
)
