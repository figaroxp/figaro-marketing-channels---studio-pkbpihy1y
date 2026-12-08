// 0123_limpa_tudo_diag.js
// Apaga TUDO que a conta de diagnóstico criou nos testes de tela (matérias,
// pautas, ofertas, fontes, peças) e a própria conta, na mesma entrega.
// Apaga por DONO, não por lista de ids — não deixa resíduo.

migrate(
  (app) => {
    const email = 'diag.captura@figaro.invalid'
    const users = app.findCollectionByNameOrId('users')

    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      contas = []
    }
    if (contas.length === 0) {
      console.log('[0123] conta de diag já não existe — conferindo o resto')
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
        'ctas',
        'sources',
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
          // `sources` não tem `owner` — cai aqui e cai no filtro por valor abaixo
          continue
        }
        if (n > 0) apagados[nome] = n
      }
    }

    // `sources` não tem campo owner: apaga pelos valores do teste.
    try {
      const lixo = app.findRecordsByFilter('sources', "title = 'Fonte de teste'", '', 10, 0)
      for (const r of lixo) {
        app.delete(r)
        apagados.sources = (apagados.sources || 0) + 1
      }
    } catch (e) {
      apagados.sources = 'erro: ' + e
    }

    for (const c of contas) app.delete(c)

    // ── confere ────────────────────────────────────────────────────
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

    if (problemas.length) throw new Error('[0123] ' + problemas.join(' | '))

    console.log(
      '[0123] ok — apagados: ' + JSON.stringify(apagados) + ' | ' + JSON.stringify(contagens),
    )
  },
  (app) => {},
)
