// 0079_limpa_diag_midia.js
//
// Fecha o diagnóstico de mídia (0078): apaga as mídias de teste e a conta, na
// MESMA leva em que foram criadas.
//
// O QUE FICOU PROVADO (HTTP autenticado, 07/12) — 9 casos:
//   400: foto sem arquivo · foto com video_url · CC sem photographer ·
//        sem rights_guaranteed · CC_BY_NC · IA sem ai_tool
//   200: foto com upload · vídeo por URL · CC_BY com photographer e link
//
// E a biblioteca: 42 superfícies semeadas (25 do Core + 17 das redes),
// conferidas por contexto (core 25, instagram 6, whatsapp 3, tiktok 2,
// youtube 3, linkedin 1, x 1, facebook 1).

migrate(
  (app) => {
    const problemas = []
    let apagadas = 0

    let midias = []
    try {
      midias = app.findRecordsByFilter('media', '', '', 500, 0)
    } catch (e) {
      problemas.push('nao consegui ler media: ' + e)
    }
    for (const m of midias) {
      app.delete(m)
      apagadas++
    }

    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = 'diag.midia@figaro.invalid'", '', 5, 0)
    } catch (e) {
      problemas.push('nao consegui procurar a conta: ' + e)
    }
    for (const u of contas) app.delete(u)

    // ───────────────────────────────────────────────────────────────
    // VERIFICAÇÃO
    // ───────────────────────────────────────────────────────────────
    let restamMidias = -1
    try {
      restamMidias = app.findRecordsByFilter('media', '', '', 200, 0).length
    } catch (e) {
      problemas.push('media ilegivel: ' + e)
    }
    if (restamMidias !== 0) problemas.push('restaram ' + restamMidias + ' midias')

    let restamContas = -1
    try {
      restamContas = app.findRecordsByFilter(
        'users',
        "email = 'diag.midia@figaro.invalid'",
        '',
        5,
        0,
      ).length
    } catch (e) {
      problemas.push('users ilegivel: ' + e)
    }
    if (restamContas !== 0) problemas.push('a conta de diagnostico AINDA existe')

    // a biblioteca de superfícies FICA (é dado de referência, não teste)
    let specs = -1
    try {
      specs = app.findRecordsByFilter('image_surface_specs', '', '', 500, 0).length
    } catch (e) {
      problemas.push('image_surface_specs ilegivel: ' + e)
    }
    if (specs !== 42) problemas.push('superficies tem ' + specs + ', esperava 42')

    // as coleções do fluxo não foram tocadas
    const intocadas = { publications: 3, content_pieces: 7, offers: 16, channels: 4, glossary: 42 }
    for (const nome in intocadas) {
      let n = -1
      try {
        n = app.findRecordsByFilter(nome, '', '', 500, 0).length
      } catch (e) {
        problemas.push(nome + ' ilegivel: ' + e)
        continue
      }
      if (n !== intocadas[nome])
        problemas.push(nome + ' tem ' + n + ', esperava ' + intocadas[nome])
    }

    if (problemas.length) {
      throw new Error('[0079] apagadas=' + apagadas + ' | ' + problemas.join(' | '))
    }
  },
  (app) => {},
)
