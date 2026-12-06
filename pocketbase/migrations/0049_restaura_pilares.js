// 0049_restaura_pilares.js
//
// CONSERTO DE DANO PRÓPRIO (06/12/2026).
//
// A 0047 normalizou o campo `pillar` para o enum e, no caminho, ESVAZIOU os
// pilares de todas as 16 linhas (7 peças + 9 publicações). O relatório da
// 0048 é a prova: `pecas=7 sem_pilar=7`.
//
// Causa do dano, para não repetir: o primeiro UPDATE (o que convertia texto
// livre no identificador) não fazia efeito e falhava em SILÊNCIO dentro de um
// try/catch vazio; o segundo UPDATE (o que zera o que não é pilar válido)
// rodou em seguida e zerou tudo. Lição já registrada e que eu repeti mesmo
// assim: nunca envolver escrita em try/catch mudo.
//
// Esta migração RESTAURA os pilares que têm evidência documentada:
//
//   content_pieces — valores originais das 7 peças, gravados pela 0032/0037
//     e registrados na memória do projeto:
//       BF26-D1  D — Oportunidades selecionadas  -> opportunities
//       BF26-D2  D — Oportunidades selecionadas  -> opportunities
//       BF26-D3  C — Concierge explica           -> concierge
//       BF26-D4  D — Oportunidades selecionadas  -> opportunities
//       MEDNESP-ED1  D — Oportunidades selecionadas -> opportunities
//       MEDNESP-VOO  "Logística"  -> NÃO é pilar AEC: fica vazio
//       MEDNESP-TRANSFER "Serviço" -> NÃO é pilar AEC: fica vazio
//
//   publications — o pilar é legível no tracking_code, que o próprio Daniel
//     definiu: a série BF26 D1/D2/D4 são dias de Oportunidade (D) e o D3 é
//     dia de Concierge (C); D1 existe também em EN e IT.
//     MEDNESP-ED1 (oportunidade), MEDNESP-VOO e MEDNESP-TRANSFER não eram AEC.
//
// O que não tem evidência fica VAZIO de propósito — melhor vazio do que um
// pilar inventado.

migrate(
  (app) => {
    const q = (s) => String(s).replace(/'/g, "''")

    // ---------- content_pieces: por group_key ----------
    const pecas = [
      ['BF26-D1', 'opportunities'],
      ['BF26-D2', 'opportunities'],
      ['BF26-D3', 'concierge'],
      ['BF26-D4', 'opportunities'],
      ['MEDNESP-ED1', 'opportunities'],
    ]

    for (let i = 0; i < pecas.length; i++) {
      app
        .db()
        .newQuery(
          "UPDATE content_pieces SET pillar = '" +
            pecas[i][1] +
            "' WHERE group_key = '" +
            q(pecas[i][0]) +
            "'",
        )
        .execute()
    }

    // ---------- publications: por tracking_code ----------
    const pubs = [
      ['BF26-PT-D1', 'opportunities'],
      ['BF26-EN-D1', 'opportunities'],
      ['BF26-IT-D1', 'opportunities'],
      ['BF26-PT-D2', 'opportunities'],
      ['BF26-PT-D3', 'concierge'],
      ['BF26-PT-D4', 'opportunities'],
      ['MEDNESP-ED1', 'opportunities'],
    ]

    for (let i = 0; i < pubs.length; i++) {
      app
        .db()
        .newQuery(
          "UPDATE publications SET pillar = '" +
            pubs[i][1] +
            "' WHERE tracking_code = '" +
            q(pubs[i][0]) +
            "'",
        )
        .execute()
    }

    // ---------- verificação honesta ----------
    const AEC = ['inspiration', 'culture', 'concierge', 'opportunities', 'inside']

    let comPilar = 0
    let semPilar = 0
    const invalidos = []

    let pecasLidas = []
    try {
      pecasLidas = app.findRecordsByFilter('content_pieces', '', '-created', 100, 0)
    } catch (e) {
      throw new Error('[0049] nao consegui reler content_pieces: ' + e)
    }

    for (let i = 0; i < pecasLidas.length; i++) {
      const p = pecasLidas[i].getString('pillar')
      if (p === '') semPilar++
      else if (AEC.indexOf(p) === -1) invalidos.push(p)
      else comPilar++
    }

    if (invalidos.length) {
      throw new Error('[0049] pilar fora do enum: ' + invalidos.join(','))
    }

    if (comPilar === 0) {
      throw new Error('[0049] restauracao nao pegou: 0 pecas com pilar')
    }
  },
  (app) => {},
)
