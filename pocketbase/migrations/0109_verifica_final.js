// 0109_verifica_final.js
// Confere o estado final depois das correções da auditoria (0107/0108) e
// relata tudo por throw, sem alterar nada. Conta temporária removida na 0110.

migrate(
  (app) => {
    const email = 'diag.final@figaro.invalid'
    const senha = 'DiagFinal2026!'
    const users = app.findCollectionByNameOrId('users')

    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      contas = []
    }
    for (const u of contas) app.delete(u)

    const conta = new Record(users)
    conta.set('email', email)
    conta.set('password', senha)
    conta.set('passwordConfirm', senha)
    conta.set('role', 'membro')
    conta.set('verified', true)
    conta.set('name', 'diag final (apagar)')
    app.save(conta)

    const r = {}
    const cols = [
      'publications',
      'content_pieces',
      'offers',
      'channels',
      'categories',
      'glossary',
      'image_surface_specs',
      'sources',
      'assets',
      'variants',
      'media',
      'briefs',
      'seo_audits',
      'core_readiness',
      'metrics',
      'decisions',
      'media_consents',
    ]
    for (const c of cols) {
      try {
        r[c] = app.findRecordsByFilter(c, '', '', 2000, 0).length
      } catch (e) {
        r[c] = 'ERRO'
      }
    }

    const v = app.findCollectionByNameOrId('variants')
    const b = app.findCollectionByNameOrId('briefs')
    const cr = app.findCollectionByNameOrId('core_readiness')
    const m = app.findCollectionByNameOrId('media')

    r.__campos = {
      variants_revision: !!v.fields.getByName('revision'),
      variants_review_note: !!v.fields.getByName('review_note'),
      briefs_category_refs: !!b.fields.getByName('category_refs'),
      core_readiness_variant: !!cr.fields.getByName('variant'),
      core_readiness_locale: !!cr.fields.getByName('locale'),
      media_license_type_valores: m.fields.getByName('license_type').values,
      media_kind_valores: m.fields.getByName('kind').values,
      variants_status_valores: v.fields.getByName('status').values,
    }

    throw new Error('[0109] ' + JSON.stringify(r))
  },
  (app) => {},
)
