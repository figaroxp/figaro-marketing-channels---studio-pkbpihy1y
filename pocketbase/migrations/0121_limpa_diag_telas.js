// 0121_limpa_diag_telas.js
// Apaga os registros de teste criados pela conta de diagnóstico e a própria
// conta, na mesma entrega. Apaga por DONO, não por lista de ids.

migrate(
  (app) => {
    const email = 'diag.telas2@figaro.invalid'
    const users = app.findCollectionByNameOrId('users')

    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      contas = []
    }
    if (contas.length === 0) {
      console.log('[0121] conta de diag já não existe — nada a limpar')
      return
    }

    const donoId = contas[0].id
    const apagados = {}
    const comDono = [
      'assets',
      'briefs',
      'content_pieces',
      'publications',
      'variants',
      'offers',
      'media',
      'experiences',
      'seo_audits',
      'core_readiness',
      'glossary',
      'ctas',
    ]
    for (const nome of comDono) {
      let n = 0
      try {
        const lista = app.findRecordsByFilter(nome, "owner = '" + donoId + "'", '', 500, 0)
        for (const r of lista) {
          app.delete(r)
          n++
        }
      } catch (e) {
        apagados[nome] = 'erro: ' + e
        continue
      }
      if (n > 0) apagados[nome] = n
    }

    for (const c of contas) app.delete(c)

    // confere o acervo
    const problemas = []
    let sobraram = 0
    try {
      const todos = app.findRecordsByFilter('users', '', '', 500, 0)
      for (const u of todos) {
        if ((u.getString('email') || '').indexOf('@figaro.invalid') >= 0) sobraram++
      }
    } catch (e) {
      problemas.push('contas: ' + e)
    }
    if (sobraram > 0) problemas.push('sobraram ' + sobraram + ' contas de diag')

    const esperadas = {
      assets: 0,
      briefs: 0,
      variants: 0,
      ctas: 0,
      publications: 3,
      content_pieces: 7,
      offers: 16,
      channels: 4,
      categories: 711,
      glossary: 42,
      sources: 1,
      post_formats: 25,
      link_targets: 3,
      authors: 3,
      image_surface_specs: 42,
    }
    const contagens = {}
    for (const nome of Object.keys(esperadas)) {
      let n = -1
      try {
        n = app.findRecordsByFilter(nome, '', '', 2000, 0).length
      } catch (e) {
        problemas.push(nome + ' ilegível: ' + e)
      }
      contagens[nome] = n
      if (n !== esperadas[nome]) {
        problemas.push(nome + ': ' + n + ' (esperava ' + esperadas[nome] + ')')
      }
    }

    if (problemas.length) throw new Error('[0121] ' + problemas.join(' | '))

    console.log(
      '[0121] ok — apagados: ' + JSON.stringify(apagados) + ' | ' + JSON.stringify(contagens),
    )
  },
  (app) => {},
)
