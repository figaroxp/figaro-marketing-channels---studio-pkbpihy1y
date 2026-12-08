// 0114_limpa_diag_tela.js
// Apaga a peça de teste e a conta de diagnóstico, na mesma entrega, e confere
// o acervo. Apaga por DONO (a conta de diag), não por lista de ids.

migrate(
  (app) => {
    const email = 'diag.tela@figaro.invalid'
    const users = app.findCollectionByNameOrId('users')

    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      contas = []
    }

    if (contas.length === 0) {
      console.log('[0114] conta de diag já não existe — nada a limpar')
      return
    }

    const donoId = contas[0].id
    const apagados = {}

    // A peça de teste (format=null) — e qualquer outro registro deste dono.
    const comDono = [
      'content_pieces',
      'briefs',
      'assets',
      'variants',
      'publications',
      'offers',
      'media',
      'experiences',
      'seo_audits',
      'core_readiness',
      'glossary',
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

    const problemas = []
    let sobraram = 0
    try {
      const todos = app.findRecordsByFilter('users', '', '', 500, 0)
      for (const u of todos) {
        if ((u.getString('email') || '').indexOf('@figaro.invalid') >= 0) sobraram++
      }
    } catch (e) {
      problemas.push('não consegui reconferir contas: ' + e)
    }
    if (sobraram > 0) problemas.push('sobraram ' + sobraram + ' contas de diag')

    const esperadas = {
      briefs: 0,
      assets: 0,
      variants: 0,
      publications: 3,
      content_pieces: 7,
      offers: 16,
      channels: 4,
      categories: 711,
      glossary: 42,
      sources: 1,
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

    if (problemas.length) throw new Error('[0114] ' + problemas.join(' | '))

    console.log(
      '[0114] ok — apagados: ' +
        JSON.stringify(apagados) +
        ' | estado: ' +
        JSON.stringify(contagens),
    )
  },
  (app) => {},
)
