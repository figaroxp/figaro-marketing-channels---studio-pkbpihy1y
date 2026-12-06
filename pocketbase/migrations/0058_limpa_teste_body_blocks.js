// 0058_limpa_teste_body_blocks.js
//
// Remove o registro que a auditoria criou em `assets` para provar que o
// campo `body_blocks` (tipo JSON no banco) aceita string porque a tela manda
// textarea. Id: 0t5bfnuo32d3ogl, proposed_slug 'teste-bb-auditoria-9999'.
//
// Não é rastro de uso real: foi criado às 15:0x de 06/12 só para o teste.

migrate(
  (app) => {
    try {
      app.db().newQuery("DELETE FROM assets WHERE id = '0t5bfnuo32d3ogl'").execute()
    } catch (e) {
      // já não existe
    }

    // read-back
    let sobra = 0
    try {
      sobra = app.findRecordsByFilter(
        'assets',
        "proposed_slug = 'teste-bb-auditoria-9999'",
        '',
        5,
        0,
      ).length
    } catch (e) {
      sobra = 0
    }
    if (sobra > 0) {
      throw new Error('[0058] registro de teste continua em assets')
    }
  },
  (app) => {},
)
