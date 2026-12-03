// 0019_regras_dono_ou_admin.js
//
// PROBLEMA QUE ESTA MIGRAÇÃO CORRIGE (achado em 03/12):
//   A migração 0009 deixou updateRule/deleteRule como `responsavel = @request.auth.id`
//   (hoje `owner = @request.auth.id`). A regra é correta para separar os bots
//   entre si, mas BARRou o administrador: o Daniel, com role admin, recebe 404
//   ao tentar editar um post que o bot criou. Ou seja: o dono do Studio não
//   conseguia aprovar nada — o Studio nascia inutilizável para ele.
//
//   Testado: PATCH como bot dono → 200; PATCH como admin → 404.
//
//   Passa a valer: dono OU admin. O isolamento entre bots continua (um bot
//   não edita o registro do outro); o que muda é que o admin não é tratado
//   como um estranho.
//
// Também corrige a leitura de `metrics`, que estava com listRule vazio:
// qualquer pessoa, sem login, lia as métricas do Studio.

migrate(
  (app) => {
    const AUTH = "@request.auth.id != ''"
    const DONO_OU_ADMIN = "owner = @request.auth.id || @request.auth.role = 'admin'"

    // coleções com dono: dono ou admin edita e apaga
    const COM_DONO = [
      'publications',
      'assets',
      'briefs',
      'variants',
      'media',
      'seo_audits',
      'core_readiness',
    ]

    for (const nome of COM_DONO) {
      let col
      try {
        col = app.findCollectionByNameOrId(nome)
      } catch (_) {
        continue
      }
      col.updateRule = DONO_OU_ADMIN
      col.deleteRule = DONO_OU_ADMIN
      app.save(col)
      console.log('[0019] ' + nome + ': dono ou admin')
    }

    // metrics: fechar a leitura pública (estava listRule = '')
    try {
      const m = app.findCollectionByNameOrId('metrics')
      m.listRule = AUTH
      m.viewRule = AUTH
      m.createRule = AUTH
      m.updateRule = AUTH
      m.deleteRule = AUTH
      app.save(m)
      console.log('[0019] metrics: leitura agora exige login')
    } catch (_) {
      // coleção ausente neste ambiente
    }
  },
  (app) => {
    const DONO = 'owner = @request.auth.id'
    const COM_DONO = [
      'publications',
      'assets',
      'briefs',
      'variants',
      'media',
      'seo_audits',
      'core_readiness',
    ]
    for (const nome of COM_DONO) {
      let col
      try {
        col = app.findCollectionByNameOrId(nome)
      } catch (_) {
        continue
      }
      col.updateRule = DONO
      col.deleteRule = DONO
      app.save(col)
    }
    try {
      const m = app.findCollectionByNameOrId('metrics')
      m.listRule = ''
      m.viewRule = ''
      app.save(m)
    } catch (_) {}
  },
)
