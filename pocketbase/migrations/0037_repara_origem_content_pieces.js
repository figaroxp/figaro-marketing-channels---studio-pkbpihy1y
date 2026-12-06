// 0037_repara_origem_content_pieces.js
//
// REPARO DOS DADOS (a estrutura já está fechada e NÃO é tocada).
//
// A 0032 gravou as 7 peças com valores escritos à mão no arquivo:
//   1. created/updated = 2026-11-28 12:00:00.000Z nas 7 — data INVENTADA.
//      CORREÇÃO: created = data de criação da publicação MAIS ANTIGA do grupo
//      (a ideia nasceu quando a primeira publicação daquele grupo foi criada).
//      As datas abaixo foram LIDAS do banco real (min(created) de publications
//      agrupando por tracking_code sem o sufixo de idioma:
//      BF26-PT-D1/EN-D1/IT-D1 -> BF26-D1 etc.) ANTES deste arquivo ser escrito.
//      updated = agora (carimbado no momento do apply).
//   2. owner = '33f61vv5t33zaj0' — é a conta do BOT de WhatsApp, não do Daniel.
//      CORREÇÃO: owner = '6yk8mzxvw0me9iz' (Daniel Kosttás, admin) — existência
//      CONFIRMADA na coleção users via consulta antes deste arquivo ser escrito.
//   3. gossip_pillar foi INFERIDO (estava vazio nas 9 publicações de origem).
//      Valor MANTIDO; o notes passa a dizer que foi inferido e aguarda
//      confirmação do Daniel.
//   4. summary, audience e notes foram redigidos na migração — ÚTEIS, mantidos.
//      O notes passa a registrar isso. A nota "Criada em 05/12/2026 pela 0029
//      a partir de N publicação(ões)" é FALSA (a 0029 nunca aplicou e as peças
//      não foram derivadas das publicações) — removida/substituída.
//   5. categories e target_channels ficam VAZIAS — o Daniel preenche pela UI.
//      As duas colunas existem (confirmado no schema ao escrever este arquivo).
//      Nada é escrito nelas aqui.
//
// PADRÃO PROVADO (o mesmo da 0032): somente SQL cru com literais, um
// UPDATE ... WHERE group_key = '...' por peça, sem laço de app.save,
// sem findRecordById, sem .bind(), sem SELECT dentro da migração.
// publications NÃO é tocada (a extração das datas foi SELECT antes do apply).
//
// IDEMPOTÊNCIA: cada UPDATE escreve os MESMOS valores a cada execução
// (owner, created e notes fixos por grupo; updated recebe a data do apply).
// Reaplicar não duplica nem muda owner/created/notes.
//
// Nenhuma coleção é criada, alterada ou apagada aqui.

migrate(
  (app) => {
    const OWNER = '6yk8mzxvw0me9iz' // Daniel Kosttás (admin) — confirmado no banco
    const UPDATED = new Date().toISOString().replace('T', ' ').substring(0, 23) + 'Z'

    // [group_key, created = min(created) das publicações do grupo, notes]
    const updates = [
      [
        'BF26-D1',
        '2026-11-23 19:18:53.358Z', // min(created) de BF26-PT-D1, BF26-EN-D1, BF26-IT-D1
        'Texto base PT com versões adaptadas EN e IT — redigido na migração 0032, aguarda revisão do Daniel. gossip_pillar inferido na migração 0032 (estava vazio nas publicações de origem) — aguarda confirmação do Daniel.',
      ],
      [
        'BF26-D2',
        '2026-11-25 10:55:10.222Z', // BF26-PT-D2
        'Oferta nova em relação a D1 (não repete hotel) — redigido na migração 0032, aguarda revisão do Daniel. gossip_pillar inferido na migração 0032 (estava vazio nas publicações de origem) — aguarda confirmação do Daniel.',
      ],
      [
        'BF26-D3',
        '2026-11-25 12:48:42.678Z', // BF26-PT-D3
        'Pilar C: dia sem oferta no meio da semana de BF — redigido na migração 0032, aguarda revisão do Daniel. gossip_pillar inferido na migração 0032 (estava vazio nas publicações de origem) — aguarda confirmação do Daniel.',
      ],
      [
        'BF26-D4',
        '2026-11-26 16:11:20.121Z', // BF26-PT-D4
        'Revisado pelo Daniel. gossip_pillar inferido na migração 0032 (estava vazio nas publicações de origem) — aguarda confirmação do Daniel.',
      ],
      [
        'MEDNESP-ED1',
        '2026-11-23 19:18:53.359Z',
        'Estoque próprio: pré-reserva Figaro XP — redigido na migração 0032, aguarda revisão do Daniel. gossip_pillar inferido na migração 0032 (estava vazio nas publicações de origem) — aguarda confirmação do Daniel.',
      ],
      [
        'MEDNESP-VOO',
        '2026-11-23 19:18:53.359Z',
        'Cias aéreas informadas por Daniel. gossip_pillar inferido na migração 0032 (estava vazio nas publicações de origem) — aguarda confirmação do Daniel.',
      ],
      [
        'MEDNESP-TRANSFER',
        '2026-11-23 19:18:53.359Z',
        'Transfer com organização interna Figaro XP — redigido na migração 0032, aguarda revisão do Daniel. gossip_pillar inferido na migração 0032 (estava vazio nas publicações de origem) — aguarda confirmação do Daniel.',
      ],
    ]

    for (let i = 0; i < updates.length; i++) {
      const gk = updates[i][0]
      const criado = updates[i][1]
      const nota = String(updates[i][2]).replace(/'/g, "''")
      const sql =
        'UPDATE content_pieces SET ' +
        "owner = '" +
        OWNER +
        "', " +
        "created = '" +
        criado +
        "', " +
        "updated = '" +
        UPDATED +
        "', " +
        "notes = '" +
        nota +
        "' " +
        "WHERE group_key = '" +
        gk +
        "'"
      console.log('[0037] UPDATE ' + gk)
      app.db().newQuery(sql).execute()
      console.log('[0037] OK ' + gk)
    }

    console.log(
      '[0037] concluída — 7 peças com owner do Daniel, created da publicação mais antiga do grupo, publications intocada',
    )
  },
  (app) => {
    // down: restaura o estado que a 0032 gravou (owner do bot, data inventada).
    // Idempotente e literal; notes fica com a redação da 0037 (verdade sobre a
    // origem) — a versão da 0032 não vale a pena restaurar porque continha a
    // afirmação falsa da 0029.
    const gks = [
      'BF26-D1',
      'BF26-D2',
      'BF26-D3',
      'BF26-D4',
      'MEDNESP-ED1',
      'MEDNESP-VOO',
      'MEDNESP-TRANSFER',
    ]
    for (let i = 0; i < gks.length; i++) {
      app
        .db()
        .newQuery(
          'UPDATE content_pieces SET ' +
            "owner = '33f61vv5t33zaj0', " +
            "created = '2026-11-28 12:00:00.000Z', " +
            "updated = '2026-11-28 12:00:00.000Z' " +
            "WHERE group_key = '" +
            gks[i] +
            "'",
        )
        .execute()
    }
    console.log('[0037] down: estado da 0032 restaurado (owner do bot, data inventada)')
  },
)
