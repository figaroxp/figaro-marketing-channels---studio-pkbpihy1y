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
// POR QUE OS GRUPOS ESTÃO ESCRITOS À MÃO
//   Ler `publications` pelo JSVM e montar `Record` a partir do resultado
//   estoura `panic: nil pointer dereference` — panic do Go, que try/catch
//   em JS não pega e que não diz qual campo quebrou (8 aplicações perdidas
//   nisso). Com os grupos fixos, o JSVM não toca em `publications`: o único
//   acesso é a subconsulta SQL abaixo, que roda dentro do SQLite.
//   O `group_key` é único, então reaplicar não duplica.
//
// IDEMPOTENTE: `WHERE NOT EXISTS (group_key)`.
// SÓ ESCREVE em `content_pieces`. `publications` não é alterada nem apagada.

migrate(
  (app) => {
    // `base` é a publicação que dá título, pilar e responsável à peça —
    // sempre a versão PT quando existe.
    const grupos = [
      { g: 'BF26-D1', base: 'ruzjk87yrwxr7y0' },
      { g: 'BF26-D2', base: 'keimp4rnoufls3y' },
      { g: 'BF26-D3', base: 'jkwbjvs2ukfr8rw' },
      { g: 'BF26-D4', base: '4iov2yssjcek7af' },
      { g: 'MEDNESP-ED1', base: 'r90dgoycmf05r5s' },
      { g: 'MEDNESP-VOO', base: 'm5vbqj3u0jlzple' },
      { g: 'MEDNESP-TRANSFER', base: 'kr6gn38dq4t22i7' },
    ]

    const antes = app.db().newQuery('SELECT COUNT(*) AS n FROM publications').one().getInt('n')
    console.log('[0031] publicacoes na origem: ' + antes)

    let inseridas = 0
    for (const item of grupos) {
      app
        .db()
        .newQuery(
          'INSERT INTO content_pieces ' +
            '(id, title, group_key, pillar, campaign, status, notes, owner, created, updated) ' +
            'SELECT ' +
            '  substr(lower(hex(randomblob(8))), 1, 15), ' +
            '  COALESCE((SELECT p.title FROM publications p WHERE p.id = {:base}), {:g}), ' +
            '  {:g}, ' +
            "  COALESCE((SELECT p.pillar FROM publications p WHERE p.id = {:base}), ''), " +
            "  substr({:g}, 1, instr({:g}, '-') - 1), " +
            "  'ativa', " +
            "  'Criada em 05/12/2026 pela 0031: grupo ' || {:g} || ' (ideia sem canal).', " +
            // owner copiado como valor bruto: é JSON de relação, e o formato
            // do banco é o formato certo. Traduzir para id quebra.
            '  (SELECT p.owner FROM publications p WHERE p.id = {:base}), ' +
            "  strftime('%Y-%m-%d %H:%M:%f','now') || 'Z', " +
            "  strftime('%Y-%m-%d %H:%M:%f','now') || 'Z' " +
            'WHERE NOT EXISTS (SELECT 1 FROM content_pieces WHERE group_key = {:g})',
        )
        .bind({ base: item.base, g: item.g })
        .execute()
      inseridas++
    }

    // verificação read-back: conta e lista, para o log provar o que entrou
    const total = app.db().newQuery('SELECT COUNT(*) AS n FROM content_pieces').one().getInt('n')
    const depois = app.db().newQuery('SELECT COUNT(*) AS n FROM publications').one().getInt('n')

    const linhas = []
    for (const r of app
      .db()
      .newQuery('SELECT group_key, campaign, title FROM content_pieces ORDER BY group_key')
      .all()) {
      linhas.push(
        String(r.getString('group_key')) +
          ' [' +
          String(r.getString('campaign')) +
          '] ' +
          String(r.getString('title')).slice(0, 45),
      )
    }

    console.log('[0031] pecas: ' + total + ' (esperado ' + grupos.length + ')')
    console.log('[0031] publicacoes depois: ' + depois + ' (era ' + antes + ')')
    console.log('[0031] ' + linhas.join(' | '))

    // as duas garantias que importam
    if (depois !== antes) {
      throw new Error('[0031] publications mudou de ' + antes + ' para ' + depois + ' — nao devia')
    }
    if (total !== grupos.length) {
      const quais = []
      for (const r of app
        .db()
        .newQuery('SELECT group_key FROM content_pieces ORDER BY group_key')
        .all()) {
        quais.push(String(r.getString('group_key')))
      }
      throw new Error(
        '[0031] esperava ' +
          grupos.length +
          ' pecas, encontrei ' +
          total +
          ' | na tabela: ' +
          quais.join(', '),
      )
    }
  },
  (app) => {
    app.db().newQuery('DELETE FROM content_pieces').execute()
  },
)
