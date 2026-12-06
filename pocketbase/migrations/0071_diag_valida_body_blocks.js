// 0071_diag_valida_body_blocks.js
//
// CONTA DE DIAGNÓSTICO — criada e removida pela 0072, na MESMA leva.
// Serve para testar, por HTTP autenticado, se o hook `valida_estrutura`
// realmente recusa `body_blocks` como texto. Build verde não prova hook.
//
// O teste:
//   1. POST em `assets` com body_blocks = "texto solto" (string) → tem de dar 400.
//   2. POST com body_blocks = [{"type":"paragraph","text":"ok"}] → tem de dar 200.
//   3. DELETE do registro criado no passo 2.
//   Se (1) der 200, o hook não pegou e eu preciso saber.
//
// `assets` está vazia, então nenhum dado de produção é tocado.

migrate(
  (app) => {
    const email = 'diag.blocks@figaro.invalid'
    const senha = 'DiagBlocks2026!'

    const users = app.findCollectionByNameOrId('users')

    let existente = []
    try {
      existente = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      existente = []
    }
    for (const u of existente) app.delete(u)

    const r = new Record(users)
    r.set('email', email)
    r.set('password', senha)
    r.set('passwordConfirm', senha)
    r.set('role', 'membro')
    r.set('verified', true)
    r.set('name', 'conta de diagnostico (apagar)')
    app.save(r)

    let conferido = []
    try {
      conferido = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      throw new Error('[0071] nao consegui reler a conta: ' + e)
    }
    if (conferido.length !== 1) {
      throw new Error(
        '[0071] conta de diagnostico NAO foi criada (esperava 1, achei ' + conferido.length + ')',
      )
    }
    if (conferido[0].getString('role') !== 'membro') {
      throw new Error('[0071] role errado: ' + conferido[0].getString('role'))
    }
  },
  (app) => {},
)
