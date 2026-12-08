// 0111_limpa_diag_pauta.js
//
// Apaga tudo que o teste da 0110 criou e a própria conta, na mesma entrega.
// Apaga por DONO (a conta de diag) — não por lista de ids — para não deixar
// resíduo se algum registro escapou. A conta sai por último, pelo e-mail.

migrate(
  (app) => {
    const email = 'diag.pauta@figaro.invalid'
    const users = app.findCollectionByNameOrId('users')

    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      contas = []
    }

    if (contas.length === 0) {
      console.log('[0111] conta de diag já não existe — nada a limpar')
      return
    }

    const donoId = contas[0].id
    const comDono = [
      'briefs',
      'assets',
      'variants',
      'content_pieces',
      'publications',
      'offers',
      'media',
      'experiences',
      'seo_audits',
      'core_readiness',
      'glossary',
    ]

    const apagados = {}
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

    // confere que não sobrou nada
    const problemas = []
    let sobraram = 0
    try {
      sobraram = app.findRecordsByFilter('users', "email ~ '%@figaro.invalid'", '', 50, 0).length
    } catch (e) {
      try {
        const todos = app.findRecordsByFilter('users', '', '', 500, 0)
        for (const u of todos) {
          if ((u.getString('email') || '').indexOf('@figaro.invalid') >= 0) sobraram++
        }
      } catch (e2) {
        problemas.push('não consegui reconferir: ' + e2)
      }
    }
    if (sobraram > 0) problemas.push('sobraram ' + sobraram + ' contas de diag')

    // o acervo tem de continuar exatamente como estava antes do teste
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

    if (problemas.length) throw new Error('[0111] ' + problemas.join(' | '))

    console.log(
      '[0111] ok — apagados: ' +
        JSON.stringify(apagados) +
        ' | estado: ' +
        JSON.stringify(contagens),
    )
  },
  (app) => {},
)
