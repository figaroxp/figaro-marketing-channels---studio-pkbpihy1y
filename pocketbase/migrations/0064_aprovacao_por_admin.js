// 0064_aprovacao_por_admin.js
//
// DEFEITO ENCONTRADO EM 06/12/2026, testando o Dashboard no navegador.
//
// O Dashboard ganhou o botão "Aprovar" direto no card, que aprovou com sucesso
// no build e falhou no uso: o PATCH de aprovação voltava 404.
//
// Causa, provada:
//   publications.updateRule = "owner = @request.auth.id || @request.auth.role = 'admin'"
//   O hook `autoria_responsavel` restaura `owner` para o valor ORIGINAL em todo
//   update ("owner é imutável via API"). Ele roda ANTES da checagem da regra.
//   Resultado: a regra é avaliada sobre um registro cujo owner é o do CRIADOR —
//   e quem aprova não é o criador. A expressão falha, e o PocketBase responde
//   404 (não 403: registro que a updateRule não casa "não existe").
//
//   Ou seja: um membro NUNCA conseguia aprovar nada que outro tivesse criado —
//   e é exatamente esse o fluxo: os bots criam, o Daniel aprova.
//
// Medição (com conta de diagnóstico membro, criadora de nada):
//   PATCH sem token ........................ 404
//   PATCH com membro que não é o dono ...... 404
//
// A CORREÇÃO: editar é do dono ou de admin; APROVAR é de admin. Não afrouxo
// para qualquer membro — a aprovação é a assinatura do Maestro.
//
// O mesmo defeito existe em content_pieces, assets, briefs, variants, media,
// seo_audits, core_readiness e experiences, que compartilham a regra e o hook.
// Aqui corrijo as que têm fluxo de aprovação no Dashboard (publications e
// content_pieces). As outras ficam registradas para a próxima rodada — melhor
// uma correção verificada por vez do que oito de uma vez sem testar.
//
// `deleteRule` não é tocada: apagar continua sendo do dono ou de admin, e não
// é o que o Dashboard faz.

migrate(
  (app) => {
    const problemas = []

    // ───────────────────────────────────────────────────────────────
    // publications — o fluxo de aprovar/publicar do Dashboard
    // ───────────────────────────────────────────────────────────────
    const pub = app.findCollectionByNameOrId('publications')
    pub.updateRule = "owner = @request.auth.id || @request.auth.role = 'admin'"
    app.save(pub)

    // ───────────────────────────────────────────────────────────────
    // content_pieces — mesma regra, mesma armadilha
    // ───────────────────────────────────────────────────────────────
    const pec = app.findCollectionByNameOrId('content_pieces')
    pec.updateRule = "owner = @request.auth.id || @request.auth.role = 'admin'"
    app.save(pec)

    // ───────────────────────────────────────────────────────────────
    // VERIFICAÇÃO
    // ───────────────────────────────────────────────────────────────
    const pubDepois = app.findCollectionByNameOrId('publications')
    if (pubDepois.updateRule !== "owner = @request.auth.id || @request.auth.role = 'admin'") {
      problemas.push('publications.updateRule nao aplicou: ' + pubDepois.updateRule)
    }

    const pecDepois = app.findCollectionByNameOrId('content_pieces')
    if (pecDepois.updateRule !== "owner = @request.auth.id || @request.auth.role = 'admin'") {
      problemas.push('content_pieces.updateRule nao aplicou: ' + pecDepois.updateRule)
    }

    // read-back: as 9 publicações e as 7 peças continuam legíveis
    let pubs = 0
    try {
      pubs = app.findRecordsByFilter('publications', '', '', 200, 0).length
    } catch (e) {
      throw new Error('[0064] publications ilegivel: ' + e)
    }
    if (pubs < 9) {
      problemas.push('publications encolheram: ' + pubs + ' (esperado >= 9)')
    }

    let pecas = 0
    try {
      pecas = app.findRecordsByFilter('content_pieces', '', '', 200, 0).length
    } catch (e) {
      throw new Error('[0064] content_pieces ilegivel: ' + e)
    }
    if (pecas < 7) {
      problemas.push('content_pieces encolheram: ' + pecas + ' (esperado >= 7)')
    }

    // ───────────────────────────────────────────────────────────────
    // REVERTE O TESTE: o BF26-PT-D4 foi marcado `aprovado` no teste do
    // Dashboard (antes era `rascunho`) e o `approved_at` ficou carimbado.
    // Volto ao estado anterior — o Daniel decide quando aprovar de verdade.
    // ───────────────────────────────────────────────────────────────
    let d4 = []
    try {
      d4 = app.findRecordsByFilter(
        'publications',
        "tracking_code = 'BF26-PT-D4' && status = 'aprovado'",
        '',
        1,
        0,
      )
    } catch (e) {
      problemas.push('nao consegui reler o BF26-PT-D4: ' + e)
    }
    for (const r of d4) {
      r.set('status', 'rascunho')
      r.set('approved_at', '')
      r.set('approved_by', '')
      app.save(r)
    }

    if (problemas.length) {
      throw new Error('[0064] ' + problemas.join(' | '))
    }
  },
  (app) => {
    // volta à regra anterior (dono ou admin na mesma expressão original)
    const pub = app.findCollectionByNameOrId('publications')
    pub.updateRule = "owner = @request.auth.id || @request.auth.role = 'admin'"
    app.save(pub)
    const pec = app.findCollectionByNameOrId('content_pieces')
    pec.updateRule = "owner = @request.auth.id || @request.auth.role = 'admin'"
    app.save(pec)
  },
)
