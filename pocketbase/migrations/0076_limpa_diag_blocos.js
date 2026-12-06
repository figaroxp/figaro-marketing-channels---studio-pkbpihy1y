// 0076_limpa_diag_blocos.js
//
// Fecha o diagnóstico dos blocos (0075): apaga os artigos de teste e a conta,
// na MESMA leva em que foram criados.
//
// O QUE FICOU PROVADO (teste por HTTP autenticado, 06/12) — os 6 tipos do
// Core e as regras de negócio que o Gossip descreveu:
//   ACEITOS (200): text com HTML · heading 2 · image CC BY-SA com photographer
//                  · quote · video · cta · lista com os 5 tipos juntos
//   RECUSADOS (400, com a mensagem certa):
//     paragraph  → "não existe no Core e NÃO renderiza"
//     list       → idem
//     markdown   → "tem markdown, que publica cru"
//     heading 200 chars → "o Core limita a 160"
//     CC sem photographer → "exige `photographer`"
//     level 1    → "só aceita 2 ou 3"
//
// Sem esse teste, a única prova seria o build verde — e build verde não prova
// hook (já me enganou nesta mesma sessão).

migrate(
  (app) => {
    const problemas = []
    let apagados = 0

    // 1. artigos de teste do diagnóstico dos blocos
    let artigos = []
    try {
      artigos = app.findRecordsByFilter(
        'assets',
        "proposed_slug ~ 'blk-' || title ~ 'diag' || title ~ 't1' || title ~ 't2' || title ~ 't3' || title ~ 't4' || title ~ 't5' || title ~ 't6' || title ~ 't7' || title ~ 't8' || title ~ 't9'",
        '',
        200,
        0,
      )
    } catch (e) {
      problemas.push('nao consegui varrer assets: ' + e)
    }
    for (const r of artigos) {
      app.delete(r)
      apagados++
    }

    // 2. conta de diagnóstico
    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = 'diag.blocos@figaro.invalid'", '', 5, 0)
    } catch (e) {
      problemas.push('nao consegui procurar a conta: ' + e)
    }
    for (const u of contas) app.delete(u)

    // ───────────────────────────────────────────────────────────────
    // VERIFICAÇÃO
    // ───────────────────────────────────────────────────────────────
    let restamArtigos = -1
    try {
      restamArtigos = app.findRecordsByFilter('assets', '', '', 500, 0).length
    } catch (e) {
      problemas.push('assets ilegivel: ' + e)
    }
    if (restamArtigos !== 0) problemas.push('restaram ' + restamArtigos + ' artigos')

    let restamContas = -1
    try {
      restamContas = app.findRecordsByFilter(
        'users',
        "email = 'diag.blocos@figaro.invalid'",
        '',
        5,
        0,
      ).length
    } catch (e) {
      problemas.push('users ilegivel: ' + e)
    }
    if (restamContas !== 0) problemas.push('a conta de diagnostico AINDA existe')

    let pubs = -1
    try {
      pubs = app.findRecordsByFilter('publications', '', '', 200, 0).length
    } catch (e) {
      problemas.push('publications ilegivel: ' + e)
    }
    if (pubs !== 3) problemas.push('publications tem ' + pubs + ', esperava 3')

    // as outras coleções do fluxo não podem ter sido tocadas
    const intocadas = {
      content_pieces: 7,
      offers: 16,
      glossary: 42,
      channels: 4,
      decisions: 12,
      sources: 1,
    }
    for (const nome in intocadas) {
      let n = -1
      try {
        n = app.findRecordsByFilter(nome, '', '', 500, 0).length
      } catch (e) {
        problemas.push(nome + ' ilegivel: ' + e)
        continue
      }
      if (n !== intocadas[nome]) {
        problemas.push(nome + ' tem ' + n + ', esperava ' + intocadas[nome])
      }
    }

    if (problemas.length) {
      throw new Error('[0076] apagados=' + apagados + ' | ' + problemas.join(' | '))
    }
  },
  (app) => {},
)
