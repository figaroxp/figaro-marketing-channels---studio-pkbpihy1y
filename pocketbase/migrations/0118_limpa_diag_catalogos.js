// 0118_limpa_diag_catalogos.js
// Apaga o que o teste da 0117 criou (matéria e link de afiliado de teste) e a
// conta, na mesma entrega. Confere que os catálogos ficaram intactos.

migrate(
  (app) => {
    const email = 'diag.cat@figaro.invalid'
    const users = app.findCollectionByNameOrId('users')

    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      contas = []
    }
    if (contas.length === 0) {
      console.log('[0118] conta de diag já não existe — conferindo o resto')
    }

    const apagados = {}

    if (contas.length) {
      const donoId = contas[0].id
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
    }

    // o link de afiliado de teste, pelo key
    try {
      const lixo = app.findRecordsByFilter(
        'link_targets',
        "link_key = 'teste-afiliado-colis'",
        '',
        5,
        0,
      )
      for (const r of lixo) {
        app.delete(r)
        apagados.link_teste = (apagados.link_teste || 0) + 1
      }
    } catch (e) {
      apagados.link_teste = 'erro: ' + e
    }

    for (const c of contas) app.delete(c)

    // ── confere o estado ───────────────────────────────────────────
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
      post_formats: 25,
      link_targets: 3,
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

    if (problemas.length) throw new Error('[0118] ' + problemas.join(' | '))

    console.log(
      '[0118] ok — apagados: ' + JSON.stringify(apagados) + ' | ' + JSON.stringify(contagens),
    )
  },
  (app) => {},
)
