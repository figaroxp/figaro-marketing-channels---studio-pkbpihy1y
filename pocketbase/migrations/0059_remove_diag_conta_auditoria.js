// 0059_remove_diag_conta_auditoria.js
//
// FECHA UM BURACO QUE EU DEIXEI ABERTO.
//
// A 0056 criou a conta `diag.navegador@figaro.invalid` (role membro, senha
// conhecida em texto no repositório) para a auditoria de Frankenstein/gaps.
// Eu esqueci de removê-la ao terminar. Uma conta com login funcional e
// listRule `@request.auth.id != ''` lê TODAS as coleções — ou seja, dava
// acesso de leitura a peças, publicações, ofertas, decisões e glossário.
//
// Remove agora. E a auditoria passa a ter uma regra: toda migração que cria
// conta de diagnóstico tem a sua remoção na MESMA entrega, não depois.

migrate(
  (app) => {
    let apagou = false
    try {
      const diag = app.findAuthRecordByEmail('_pb_users_auth_', 'diag.navegador@figaro.invalid')
      app.delete(diag)
      apagou = true
    } catch (e) {
      apagou = false
    }

    // read-back: a conta não pode continuar existindo
    let existe = false
    try {
      app.findAuthRecordByEmail('_pb_users_auth_', 'diag.navegador@figaro.invalid')
      existe = true
    } catch (e) {
      existe = false
    }

    if (existe) {
      throw new Error('[0059] a conta de diagnostico continua existindo')
    }

    // Confirma que não sobrou nenhuma outra conta de diagnóstico
    let outras = 0
    try {
      outras = app.findRecordsByFilter('_pb_users_auth_', "email ~ '.invalid'", '', 20, 0).length
    } catch (e) {
      outras = 0
    }
    if (outras > 0) {
      throw new Error('[0059] sobraram ' + outras + ' contas .invalid no projeto')
    }
  },
  (app) => {},
)
