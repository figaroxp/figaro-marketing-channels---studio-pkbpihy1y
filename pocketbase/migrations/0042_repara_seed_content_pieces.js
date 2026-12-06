// 0042_repara_seed_content_pieces.js
//
// DIAGNÓSTICO (06/12/2026): a requisição real da tela de Peças volta
//   200 OK  api/collections/content_pieces/records  ->  items: []
// Ou seja: a tela não falha, ela recebe lista vazia. O problema é o DADO,
// não a consulta.
//
// Suspeitos no seed 0032, todos aqui corrigidos de uma vez:
//   1) `id` com 14 caracteres (o padrão do PocketBase é 15: ^[a-z0-9]+$).
//      SQL cru não valida, mas o registro passa a ser inválido ao ser lido.
//   2) `owner` gravado como STRING SIMPLES ('33f61vv5t33zaj0'). Campo de
//      relação guarda JSON ARRAY: '["id"]'. Valor fora do formato faz o
//      registro falhar na deserialização da API.
//   3) owner apontando para a conta do bot, não para o Daniel.
//
// Esta migração APAGA as 7 linhas do seed e as regrava no formato correto.
// Ao final ela CONTA as linhas de novo: se não houver 7, LANÇA ERRO com o
// relatório (é o único jeito de eu ver dado de migração — console.log não
// aparece nos logs). Se houver 7, termina em silêncio e a tela deve mostrar.

migrate(
  (app) => {
    const OWNER = '6yk8mzxvw0me9iz' // Daniel Kosttás
    const rel = (id) => `'["${id}"]'` // formato de campo de relação

    const contar = () => {
      try {
        const r = app.db().newQuery('SELECT COUNT(*) AS n FROM content_pieces').all()
        const linha = r && r.length ? r[0] : null
        return linha ? Number(linha.n !== undefined ? linha.n : linha['COUNT(*)']) : -1
      } catch (e) {
        return -1
      }
    }

    const antes = contar()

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
          'Uma peça = três idiomas (PT/EN/IT). Data de criação herdada da publicação de origem (23/11/2026).',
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
          'Oferta nova em relação a D1, não repete hotel. Data herdada da publicação de origem (25/11/2026).',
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
          'Pilar C: dia sem oferta no meio da semana de BF. Data herdada da publicação de origem (25/11/2026).',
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
        notes: 'Revisado pelo Daniel. Data herdada da publicação de origem (26/11/2026).',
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
          'Estoque próprio: pré-reserva Figaro XP. Data herdada da publicação de origem (23/11/2026).',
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
          'Cias aéreas informadas por Daniel. Data herdada da publicação de origem (23/11/2026).',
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
          'Transfer com organização interna Figaro XP. Data herdada da publicação de origem (23/11/2026).',
        created: '2026-11-23 19:18:53.359Z',
      },
    ]

    const q = (s) => s.replace(/'/g, "''")

    // limpa qualquer resíduo com esses group_keys (inclusive as linhas
    // malformadas da 0032)
    const chaves = pecas.map((p) => "'" + p.gk + "'").join(', ')
    app
      .db()
      .newQuery('DELETE FROM content_pieces WHERE group_key IN (' + chaves + ')')
      .execute()

    for (let i = 0; i < pecas.length; i++) {
      const p = pecas[i]
      const sql =
        'INSERT INTO content_pieces ' +
        '(id, title, summary, group_key, pillar, campaign, audience, notes, status, owner, created, updated) VALUES (' +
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
        rel(OWNER) +
        ', ' +
        "'" +
        p.created +
        "', " +
        "'" +
        p.created +
        "'" +
        ')'
      app.db().newQuery(sql).execute()
    }

    const depois = contar()

    // relatório: só faz barulho se o resultado não for o esperado
    if (depois !== 7) {
      let amostra = ''
      try {
        const r = app.db().newQuery('SELECT id, group_key, owner FROM content_pieces LIMIT 3').all()
        amostra = JSON.stringify(r)
      } catch (e) {
        amostra = 'falhou ler amostra: ' + e
      }
      throw new Error(
        '[0042] FALHOU: antes=' +
          antes +
          ' depois=' +
          depois +
          ' (esperado 7). Amostra: ' +
          amostra,
      )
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
