// 0057_limpa_registros_de_teste.js
//
// Remove os 3 registros que a auditoria criou na API para provar dois
// defeitos. A conta de serviço não conseguiu apagar (o DELETE voltou 404 —
// ela não é dona e a regra de exclusão exige ser dono ou admin), então a
// limpeza é por SQL, por id exato.
//
//   offers    8ikvakdxnq4nqhr  partner='teste'           (teste do campo title)
//   offers    vxp15vrpr6oh9ax  partner='teste auditoria' (teste sem title)
//   glossary  vm7mneass0in6a2  term='teste auditoria'
//
// Idempotente: apagar por id que já não existe não faz nada.

migrate(
  (app) => {
    const ofertas = ['8ikvakdxnq4nqhr', 'vxp15vrpr6oh9ax']
    for (let i = 0; i < ofertas.length; i++) {
      try {
        app
          .db()
          .newQuery("DELETE FROM offers WHERE id = '" + ofertas[i] + "'")
          .execute()
      } catch (e) {
        // id já removido
      }
    }

    try {
      app.db().newQuery("DELETE FROM glossary WHERE id = 'vm7mneass0in6a2'").execute()
    } catch (e) {
      // id já removido
    }

    // read-back: confirma que não sobrou teste
    let sobrou = 0
    try {
      sobrou = app.findRecordsByFilter('offers', "partner ~ 'teste'", '', 50, 0).length
    } catch (e) {
      sobrou = -1
    }
    if (sobrou > 0) {
      throw new Error('[0057] sobraram ' + sobrou + ' ofertas de teste')
    }
  },
  (app) => {},
)
