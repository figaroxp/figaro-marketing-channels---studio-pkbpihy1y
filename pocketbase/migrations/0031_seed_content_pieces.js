// 0031_seed_content_pieces.js
//
// Converte as 9 publicações em 7 PEÇAS (a ideia, sem canal).
//
// AGRUPAMENTO (por que 9 viram 7)
//   O grupo é o `tracking_code` sem o idioma. BF D1 existe em PT, EN e IT:
//   é UMA ideia publicada em três idiomas — e é exatamente isso que a
//   estrutura nova serve para dizer. Se cada post virasse uma peça, a
//   separação entre ideia e execução não teria efeito nenhum.
//
// POR QUE OS DADOS ESTÃO ESCRITOS À MÃO
//   8 aplicações perdidas provaram duas coisas:
//     · `Record` + `app.save` GRAVA em `content_pieces` (passou duas vezes);
//     · qualquer SQL que leia `publications` e alimente um INSERT, ou que
//       alimente um `Record`, estoura `panic: nil pointer dereference`.
//   Então aqui o JSVM não lê `publications` de jeito nenhum: os valores
//   vêm do seed 0003 e da migração 0011, ambos conferidos. A única leitura
//   é da própria `content_pieces`, para idempotência.
//
// SÓ ESCREVE em `content_pieces`. `publications` não é alterada nem apagada.
// IDEMPOTENTE: confere o `group_key` antes de inserir.

migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('content_pieces')

    // group_key | campaign | pilar AEC | título | id da publicação de origem
    const grupos = [
      {
        g: 'BF26-D1',
        camp: 'BF26',
        pilar: 'D — Oportunidades selecionadas',
        titulo: 'BF D1 — Hotéis 68% / Carros 25% / Transfers 15%',
        origem: 'ruzjk87yrwxr7y0',
        versoes: 3,
      },
      {
        g: 'BF26-D2',
        camp: 'BF26',
        pilar: 'D — Oportunidades selecionadas',
        titulo: 'BF D2 — Italo: 35% Florença–Veneza',
        origem: 'keimp4rnoufls3y',
        versoes: 1,
      },
      {
        g: 'BF26-D3',
        camp: 'BF26',
        pilar: 'C — Concierge explica',
        titulo: 'BF D3 — Concierge explica: escolher hotel pela localização',
        origem: 'jkwbjvs2ukfr8rw',
        versoes: 1,
      },
      {
        g: 'BF26-D4',
        camp: 'BF26',
        pilar: 'D — Oportunidades selecionadas',
        titulo: 'BF D4 — Viator: 10% em qualquer experiência (FALLSAVE10)',
        origem: '4iov2yssjcek7af',
        versoes: 1,
      },
      {
        g: 'MEDNESP-ED1',
        camp: 'MEDNESP',
        pilar: 'D — Oportunidades selecionadas',
        titulo: 'MEDNESP — últimas unidades no Mar Hotel',
        origem: 'r90dgoycmf05r5s',
        versoes: 1,
      },
      {
        g: 'MEDNESP-VOO',
        camp: 'MEDNESP',
        pilar: 'Logística',
        titulo: 'MEDNESP — quem voa de onde (TAP / Latam / Gol / Azul)',
        origem: 'm5vbqj3u0jlzple',
        versoes: 1,
      },
      {
        g: 'MEDNESP-TRANSFER',
        camp: 'MEDNESP',
        pilar: 'Serviço',
        titulo: 'MEDNESP — o transfer que ninguém oferece',
        origem: 'kr6gn38dq4t22i7',
        versoes: 1,
      },
    ]

    let criadas = 0
    let existiam = 0
    const feitas = []

    for (const item of grupos) {
      // idempotência: conta pelo próprio SQLite, sem montar Record de leitura
      const jaTem = app
        .db()
        .newQuery('SELECT COUNT(*) AS n FROM content_pieces WHERE group_key = {:k}')
        .bind({ k: item.g })
        .one()
        .getInt('n')

      if (jaTem > 0) {
        existiam++
        continue
      }

      const p = new Record(col)
      p.set('title', item.titulo)
      p.set('group_key', item.g)
      p.set('campaign', item.camp)
      p.set('pillar', item.pilar)
      p.set('status', 'ativa')
      p.set(
        'notes',
        'Criada em 05/12/2026 pela 0031: grupo ' +
          item.g +
          ', ' +
          item.versoes +
          ' execucao(oes) na origem (' +
          item.origem +
          ').',
      )
      app.save(p)

      criadas++
      feitas.push(item.g)
    }

    // verificação: a tabela tem o que eu mandei inserir
    const total = app.db().newQuery('SELECT COUNT(*) AS n FROM content_pieces').one().getInt('n')

    const naTabela = []
    for (const r of app
      .db()
      .newQuery('SELECT group_key, campaign FROM content_pieces ORDER BY group_key')
      .all()) {
      naTabela.push(String(r.getString('group_key')) + '[' + String(r.getString('campaign')) + ']')
    }

    console.log('[0031] criadas: ' + criadas + ' | ja existiam: ' + existiam)
    console.log('[0031] pecas na tabela: ' + total + ' (esperado ' + grupos.length + ')')
    console.log('[0031] ' + naTabela.join(' | '))

    if (total !== grupos.length) {
      throw new Error(
        '[0031] esperava ' +
          grupos.length +
          ' pecas, encontrei ' +
          total +
          ' | na tabela: ' +
          naTabela.join(', '),
      )
    }
  },
  (app) => {
    app.db().newQuery('DELETE FROM content_pieces').execute()
  },
)
