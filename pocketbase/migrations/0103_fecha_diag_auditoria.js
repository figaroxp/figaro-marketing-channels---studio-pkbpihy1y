// 0103_fecha_diag_auditoria.js
// Fecha a conta de auditoria da 0102.

migrate(
  (app) => {
    const problemas = []
    const email = 'diag.auditoria@figaro.invalid'

    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = '" + email + "'", '', 5, 0)
    } catch (e) {
      problemas.push('nao consegui procurar: ' + e)
    }
    for (const u of contas) app.delete(u)

    let restam = -1
    try {
      restam = app.findRecordsByFilter('users', "email = '" + email + "'", '', 5, 0).length
    } catch (e) {
      problemas.push('users ilegivel: ' + e)
    }
    if (restam !== 0) problemas.push('a conta AINDA existe')

    // o estado que eu relatei tem de continuar sendo este
    const esperadas = {
      publications: 3,
      content_pieces: 7,
      offers: 16,
      categories: 711,
      glossary: 42,
      image_surface_specs: 42,
    }
    for (const nome of Object.keys(esperadas)) {
      let n = -1
      try {
        n = app.findRecordsByFilter(nome, '', '', 1000, 0).length
      } catch (e) {
        problemas.push(nome + ' ilegivel: ' + e)
      }
      if (n !== esperadas[nome])
        problemas.push(nome + ': ' + n + ' (esperava ' + esperadas[nome] + ')')
    }

    if (problemas.length) throw new Error('[0103] ' + problemas.join(' | '))
    console.log('[0103] ok — auditoria encerrada, conta removida, contagens conferidas')
  },
  (app) => {},
)
