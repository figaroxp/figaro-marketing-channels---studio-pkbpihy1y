// 0065_probe_publications.js
//
// SONDA — não muda schema nem dado. Só LÊ e devolve o relatório por `throw`,
// que é o único canal de dado de migração até mim (não há leitura de SQL cru
// no JSVM e o token de diagnóstico já foi removido).
//
// Perguntas que esta sonda responde:
//   1. `body` está vazio em quais publicações? (Daniel abriu o BF D1 EN e o
//      Texto veio em branco — preciso saber se é o dado ou a tela.)
//   2. `approved_by` (texto livre) tem valor em algum registro? Se estiver
//      vazio em todos, trocar por relação com `users` não perde nada.
//   3. `scheduled_for` tem hora dentro ou é sempre meia-noite?
//   4. Quais plataformas os canais usam (para o passo a passo de publicação)?

migrate(
  (app) => {
    const linhas = []

    let pubs = []
    try {
      pubs = app.findRecordsByFilter('publications', '', 'tracking_code', 200, 0)
    } catch (e) {
      throw new Error('[0065] publications ilegivel: ' + e)
    }

    linhas.push('PUBLICACOES=' + pubs.length)

    for (const p of pubs) {
      const body = p.getString('body')
      const apprBy = p.getString('approved_by')
      const sched = p.getString('scheduled_for')
      const real = p.getString('realized_at')
      linhas.push(
        [
          p.getString('tracking_code') || '(sem codigo)',
          'status=' + p.getString('status'),
          'body=' + body.length,
          'appr_by=' + (apprBy ? JSON.stringify(apprBy) : 'vazio'),
          'sched=' + (sched || 'vazio'),
          'realized=' + (real || 'vazio'),
        ].join(' | '),
      )
    }

    // primeiros 60 caracteres de cada corpo, para eu ver se o texto existe
    for (const p of pubs) {
      const body = p.getString('body')
      linhas.push(
        'BODY ' +
          (p.getString('tracking_code') || '?') +
          ' => ' +
          (body ? JSON.stringify(body.slice(0, 60)) : '(vazio)'),
      )
    }

    let canais = []
    try {
      canais = app.findRecordsByFilter('channels', '', 'code', 50, 0)
    } catch (e) {
      throw new Error('[0065] channels ilegivel: ' + e)
    }
    for (const c of canais) {
      linhas.push(
        'CANAL ' +
          c.getString('code') +
          ' | platform=' +
          c.getString('platform') +
          ' | editorial=' +
          c.getString('editorial_line') +
          ' | locale=' +
          c.getString('locale') +
          ' | tem publish_steps=' +
          (c.getString('publish_steps') ? 'sim' : 'nao'),
      )
    }

    // mapa dos campos de publications, para eu saber o que já existe
    const col = app.findCollectionByNameOrId('publications')
    const campos = []
    col.fields.forEach((f) => {
      campos.push(f.name)
    })
    linhas.push('CAMPOS publications: ' + campos.join(', '))

    const colStatus = col.fields.getByName('status')
    linhas.push('VALORES status: ' + JSON.stringify(colStatus.values || []))

    throw new Error('[0065-RELATORIO]\n' + linhas.join('\n'))
  },
  (app) => {},
)
