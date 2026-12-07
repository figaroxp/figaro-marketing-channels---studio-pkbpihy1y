// 0078_diag_midia.js
// Conta temporária para provar o upload de foto e as regras de direitos.
// Removida na 0079, na MESMA leva.

migrate(
  (app) => {
    const email = 'diag.midia@figaro.invalid'
    const senha = 'DiagMidia2026!'
    const users = app.findCollectionByNameOrId('users')

    let existentes = []
    try {
      existentes = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      existentes = []
    }
    for (const u of existentes) app.delete(u)

    const r = new Record(users)
    r.set('email', email)
    r.set('password', senha)
    r.set('passwordConfirm', senha)
    r.set('role', 'membro')
    r.set('verified', true)
    r.set('name', 'diag midia (apagar)')
    app.save(r)

    const conf = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    if (conf.length !== 1) throw new Error('[0078] conta nao criada')

    let specs = 0
    try {
      specs = app.findRecordsByFilter('image_surface_specs', '', '', 500, 0).length
    } catch (e) {
      specs = -1
    }
    if (specs < 40) throw new Error('[0078] superficies: ' + specs + ' (esperava 40+)')
  },
  (app) => {},
)
