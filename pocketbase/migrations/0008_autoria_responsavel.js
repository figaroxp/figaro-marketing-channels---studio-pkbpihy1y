// Autoria dos registros: usuário do bot de WhatsApp + campo "responsavel"
// (relation → users, opcional, sem cascade) nas 8 coleções de conteúdo, com
// índice e backfill dos registros existentes. Nada é apagado ou recriado.
//
// Backfill:
// - materiais → usuário bravomilanoofficial@gmail.com (id salvo em BOT_ID)
// - artigos, pautas, traducoes, auditoria_seo, midias, prontidao_core →
//   zsvev51uyal07fs (usuário existente)
// - ofertas NÃO recebe backfill (fica com responsavel vazio)
const BOT_EMAIL = 'bravomilanoofficial@gmail.com'
const BOT_ID = '33f61vv5t33zaj0'
const OUTRO_RESPONSAVEL = 'zsvev51uyal07fs'

const COM_BACKFILL_OUTRO = [
  'artigos',
  'pautas',
  'traducoes',
  'auditoria_seo',
  'midias',
  'prontidao_core',
]

const TODAS = ['materiais'].concat(COM_BACKFILL_OUTRO).concat(['ofertas'])

migrate(
  (app) => {
    // 1) usuário do bot de WhatsApp (idempotente) — senha aleatória, sem login
    // manual previsto
    try {
      app.findAuthRecordByEmail('_pb_users_auth_', BOT_EMAIL)
    } catch (_) {
      const users = app.findCollectionByNameOrId('_pb_users_auth_')
      const bot = new Record(users)
      bot.setEmail(BOT_EMAIL)
      bot.setPassword($security.randomString(24))
      bot.setVerified(true)
      bot.set('name', 'whatsapp bot')
      bot.set('role', 'membro')
      bot.set('desativado', false)
      app.save(bot)
    }

    // 2) campo responsavel + índice em cada coleção (idempotente)
    for (const nome of TODAS) {
      const col = app.findCollectionByNameOrId(nome)
      if (!col.fields.getByName('responsavel')) {
        col.fields.add(
          new RelationField({
            name: 'responsavel',
            collectionId: '_pb_users_auth_',
            cascadeDelete: false,
            maxSelect: 1,
          }),
        )
      }
      col.addIndex('idx_' + nome + '_responsavel', false, 'responsavel', '')
      app.save(col)
    }

    // 3) backfill — só registros com responsavel vazio
    const bot = app.findAuthRecordByEmail('_pb_users_auth_', BOT_EMAIL)

    const materiais = app.findRecordsByFilter('materiais', "responsavel = ''", '', 0, 0)
    for (const r of materiais) {
      r.set('responsavel', bot.id)
      app.save(r)
    }

    for (const nome of COM_BACKFILL_OUTRO) {
      const rows = app.findRecordsByFilter(nome, "responsavel = ''", '', 0, 0)
      for (const r of rows) {
        r.set('responsavel', OUTRO_RESPONSAVEL)
        app.save(r)
      }
    }
    // ofertas: sem backfill, por definição
  },
  (app) => {
    // down: reverte o que a up criou, sem apagar registros
    for (const nome of TODAS) {
      const col = app.findCollectionByNameOrId(nome)
      col.removeIndex('idx_' + nome + '_responsavel')
      if (col.fields.getByName('responsavel')) col.fields.removeByName('responsavel')
      app.save(col)
    }
    try {
      const bot = app.findAuthRecordByEmail('_pb_users_auth_', BOT_EMAIL)
      app.delete(bot)
    } catch (_) {}
  },
)
