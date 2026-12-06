// 0042_repara_seed_content_pieces.js
//
// ESTADO (06/12/2026): a 0039 já normalizou `owner` para JSON array e as 7
// linhas de content_pieces EXISTEM e são legíveis — provado por
// findRecordsByFilter, que devolveu as 7 com group_key lido corretamente.
//
// Portanto esta migração NÃO conserta dado. Ela só:
//   1. confere que as 7 peças continuam legíveis;
//   2. se alguma faltar, regrava pelo group_key (idempotente);
//   3. e então RE-CONFERE. Se não fechar em 7, lança erro com o relatório.
//
// O motivo de existir: a lista vazia na tela não era dado quebrado. A
// requisição `GET /api/collections/content_pieces/records` volta 200 com
// items:[] — e anônimo devolve 0 em TODAS as coleções (inclusive channels e
// categories, que têm dado). Isso é o PocketBase aplicando a listRule
// `@request.auth.id != ''` como filtro: regra que não casa = lista vazia com
// 200, não erro. Ou seja, a sessão do navegador não está chegando ao servidor.

migrate(
  (app) => {
    const OWNER = '6yk8mzxvw0me9iz' // Daniel Kosttás (admin)
    const OWNER_JSON = '["' + OWNER + '"]'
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

    const lerTodas = () => {
      try {
        return app.findRecordsByFilter('content_pieces', '', '-created', 100, 0)
      } catch (e) {
        return { erro: String(e) }
      }
    }

    // --- 1. estado antes ---
    const antes = lerTodas()
    const antesLista = Array.isArray(antes) ? antes : []
    const antesChaves = antesLista.map((r) => r.getString('group_key'))

    // --- 2. regrava só o que faltar ---
    for (let i = 0; i < pecas.length; i++) {
      const p = pecas[i]
      if (antesChaves.indexOf(p.gk) !== -1) continue

      app
        .db()
        .newQuery("DELETE FROM content_pieces WHERE group_key = '" + p.gk + "'")
        .execute()
      app
        .db()
        .newQuery(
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
            "')",
        )
        .execute()
    }

    // --- 3. estado depois ---
    const depois = lerTodas()
    if (!Array.isArray(depois)) {
      throw new Error('[0042] leitura falhou depois: ' + depois.erro)
    }

    if (depois.length !== 7) {
      throw new Error(
        '[0042] lidas=' +
          depois.length +
          ' (esperado 7).' +
          (Array.isArray(antes) ? '' : ' Erro na leitura inicial: ' + antes.erro) +
          ' group_keys: ' +
          depois.map((r) => r.getString('group_key')).join(', '),
      )
    }
  },
  (app) => {},
)
