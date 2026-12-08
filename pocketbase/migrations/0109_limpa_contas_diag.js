// 0109_limpa_contas_diag.js
//
// Remove QUALQUER conta de diagnóstico que tenha sobrado, por padrão de
// e-mail — não por lista, para não esquecer uma. Em seguida confere que não
// sobrou nenhuma e que o estado de produção está intacto.
//
// Por que assim: nas últimas horas criei contas com nomes diferentes
// (diag.media, diag.licenca, diag.rota.real, diag.auditoria, diag.ofertas,
// diag.gossip, diag.final). Uma migração que falhou no meio pode ter deixado
// a criação de conta para trás. Apagar por padrão fecha todas de uma vez.

migrate(
  (app) => {
    const problemas = []

    let todas = []
    try {
      todas = app.findRecordsByFilter('users', '', '', 500, 0)
    } catch (e) {
      problemas.push('nao consegui ler users: ' + e)
      todas = []
    }

    let apagadas = 0
    const nomes = []
    for (const u of todas) {
      const mail = u.getString('email') || ''
      if (mail.indexOf('@figaro.invalid') >= 0) {
        nomes.push(mail)
        app.delete(u)
        apagadas++
      }
    }

    // não sobrou nenhuma
    let restantes = []
    try {
      restantes = app.findRecordsByFilter('users', "email ~ '%@figaro.invalid'", '', 50, 0)
    } catch (e) {
      // filtro com ~ pode não ser suportado; cai no laço manual
      try {
        const todos = app.findRecordsByFilter('users', '', '', 500, 0)
        for (const u of todos) {
          if ((u.getString('email') || '').indexOf('@figaro.invalid') >= 0) {
            restantes.push(u)
          }
        }
      } catch (e2) {
        problemas.push('nao consegui reconferir: ' + e2)
      }
    }
    if (restantes.length !== 0) problemas.push('sobraram ' + restantes.length + ' contas de diag')

    // as contas de verdade continuam lá
    let reais = 0
    try {
      const todos = app.findRecordsByFilter('users', '', '', 500, 0)
      for (const u of todos) {
        const mail = u.getString('email') || ''
        if (mail.indexOf('@figaro.invalid') < 0) reais++
      }
    } catch (e) {
      problemas.push('nao consegui contar as contas reais: ' + e)
    }
    if (reais < 2) problemas.push('so ' + reais + ' contas reais — esperava ao menos 2')

    // o estado de produção
    const esperadas = {
      publications: 3,
      content_pieces: 7,
      offers: 16,
      channels: 4,
      categories: 711,
      glossary: 42,
      image_surface_specs: 42,
      sources: 1,
      decisions: 12,
      assets: 0,
      variants: 0,
      media: 0,
      briefs: 0,
      seo_audits: 0,
      core_readiness: 0,
      metrics: 0,
      media_consents: 0,
    }
    const contagens = {}
    for (const nome of Object.keys(esperadas)) {
      let n = -1
      try {
        n = app.findRecordsByFilter(nome, '', '', 2000, 0).length
      } catch (e) {
        problemas.push(nome + ' ilegivel: ' + e)
      }
      contagens[nome] = n
      if (n !== esperadas[nome]) {
        problemas.push(nome + ': ' + n + ' (esperava ' + esperadas[nome] + ')')
      }
    }

    if (problemas.length) throw new Error('[0109] ' + problemas.join(' | '))

    console.log(
      '[0109] ok — ' +
        apagadas +
        ' contas de diagnostico removidas (' +
        nomes.join(', ') +
        ') | contas reais: ' +
        reais +
        ' | ' +
        JSON.stringify(contagens),
    )
  },
  (app) => {},
)
