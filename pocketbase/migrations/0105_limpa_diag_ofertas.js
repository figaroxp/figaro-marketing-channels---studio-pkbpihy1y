// 0104_limpa_diag_ofertas.js
// Fecha a conta de diagnóstico das ofertas (criada e usada na 0104 anterior,
// que foi apagada em vez de aplicada).

migrate(
  (app) => {
    const problemas = []
    const email = 'diag.ofertas@figaro.invalid'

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

    // as ofertas têm de continuar sendo 16, intactas
    let ofertas = -1
    try {
      ofertas = app.findRecordsByFilter('offers', '', '', 100, 0).length
    } catch (e) {
      problemas.push('offers ilegivel: ' + e)
    }
    if (ofertas !== 16) problemas.push('offers tem ' + ofertas + ', esperava 16')

    if (problemas.length) throw new Error('[0104] ' + problemas.join(' | '))
    console.log('[0104] ok — conta de diagnostico removida, 16 ofertas intactas')
  },
  (app) => {},
)
