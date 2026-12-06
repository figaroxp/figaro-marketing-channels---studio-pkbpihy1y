// 0068_limpa_publicacoes_sem_texto.js
//
// DECISÃO DO DANIEL (06/12/2026):
//   "6 sem texto não precisam existir. Só devem existir o que tem texto e foi
//    criado. Se não poluímos o banco com coisas que não foram nem criadas."
//
// Medido antes (sonda + leitura da API): 6 das 9 publicações têm `body` VAZIO.
// Não são peças incompletas — são cascas de registro criadas no seed, sem
// texto nenhum. Ele abriu uma delas e o painel mostrou "sem texto cadastrado",
// que era a verdade.
//
// O QUE É APAGADO (nada de texto se perde: o `body` é vazio em todas)
//
//   BF26-EN-D1        aprovado   24/11   EN · WhatsApp
//   BF26-IT-D1        aprovado   24/11   IT · WhatsApp
//   BF26-PT-D1        publicado  23/11   PT · WhatsApp
//   MEDNESP-ED1       aprovado   24/11   MEDNESP
//   MEDNESP-VOO       rascunho   08/12   MEDNESP
//   MEDNESP-TRANSFER  rascunho   15/12   MEDNESP
//
// Sobre a BF26-PT-D1: está `publicado` em 23/11 mas sem texto guardado, então
// não há o que preservar além do fato de ter existido. Ele pediu que só exista
// o que tem texto; o registro sai junto.
//
// O QUE PERMANECE (as 3 que têm texto)
//
//   BF26-PT-D2   publicado   526 chars
//   BF26-PT-D3   aprovado   1092 chars  → volta para revisão (ver abaixo)
//   BF26-PT-D4   rascunho    576 chars
//
// ─────────────────────────────────────────────────────────────────────
// AS VENCIDAS DE NOVEMBRO  (segunda decisão do Daniel)
// ─────────────────────────────────────────────────────────────────────
//   "As 4 vencidas de novembro já te adianto que devem voltar para revisão e
//    virar novo conteúdo para ser postado esta semana, então precisa ser
//    atualizado."
//
// Das 4 vencidas (BF26-EN-D1, BF26-IT-D1, MEDNESP-ED1, BF26-PT-D3), três
// estavam sem texto e saem acima. Sobra a **BF26-PT-D3**, que tem texto:
// volta para `rascunho`, soma `revision` e leva o motivo em `review_note` —
// o mesmo caminho do "não aprovado", porque é exatamente isso que é: conteúdo
// de novembro que não pode ir como está.
//
// O texto do D3 é atemporal (dicas de localização de hotel, sem oferta, sem
// preço, sem data), então ele sobrevive à virada de mês — mas a peça precisa
// ser relida e reaprovada, não publicada por inércia.

migrate(
  (app) => {
    const problemas = []
    const apagadas = []

    const SEM_TEXTO = [
      'BF26-EN-D1',
      'BF26-IT-D1',
      'BF26-PT-D1',
      'MEDNESP-ED1',
      'MEDNESP-VOO',
      'MEDNESP-TRANSFER',
    ]

    for (const codigo of SEM_TEXTO) {
      let achados = []
      try {
        achados = app.findRecordsByFilter(
          'publications',
          "tracking_code = '" + codigo + "'",
          '',
          10,
          0,
        )
      } catch (e) {
        problemas.push('nao consegui procurar ' + codigo + ': ' + e)
        continue
      }

      for (const r of achados) {
        // guarda: só apago o que realmente não tem texto. Se apareceu texto
        // nesse registro, ele não é casca e eu paro.
        const corpo = r.getString('body')
        if (corpo && corpo.trim().length > 0) {
          problemas.push(
            codigo +
              ' tem texto (' +
              corpo.length +
              ' chars) — nao apago; requer decisao do Daniel',
          )
          continue
        }
        app.delete(r)
        apagadas.push(codigo)
      }
    }

    // ───────────────────────────────────────────────────────────────
    // BF26-PT-D3 volta para revisão
    // ───────────────────────────────────────────────────────────────
    let d3 = []
    try {
      d3 = app.findRecordsByFilter('publications', "tracking_code = 'BF26-PT-D3'", '', 1, 0)
    } catch (e) {
      problemas.push('nao consegui ler o BF26-PT-D3: ' + e)
    }

    for (const r of d3) {
      const revisaoAtual = Number(r.getFloat('revision') || 0)
      r.set('status', 'rascunho')
      r.set(
        'review_note',
        'Vencida de novembro (era 25/11). Volta para revisão e precisa ser ' +
          'atualizada para ir esta semana. O texto é atemporal — sem oferta, ' +
          'sem preço, sem data — então o corpo serve; o que muda é a data e a ' +
          'releitura antes de publicar.',
      )
      r.set('revision', revisaoAtual + 1)
      r.set('approved_at', '')
      app.save(r)
    }

    // ───────────────────────────────────────────────────────────────
    // VERIFICAÇÃO — o que não pegou, grita
    // ───────────────────────────────────────────────────────────────
    let restantes = []
    try {
      restantes = app.findRecordsByFilter('publications', '', 'tracking_code', 200, 0)
    } catch (e) {
      throw new Error('[0068] publications ilegivel depois da limpeza: ' + e)
    }

    if (restantes.length !== 3) {
      problemas.push('esperava 3 publicacoes restantes, achei ' + restantes.length)
    }

    for (const r of restantes) {
      const corpo = r.getString('body')
      if (!corpo || corpo.trim().length === 0) {
        problemas.push('sobrou publicação SEM texto: ' + r.getString('tracking_code'))
      }
    }

    let d3depois = null
    try {
      d3depois = app.findRecordsByFilter(
        'publications',
        "tracking_code = 'BF26-PT-D3'",
        '',
        1,
        0,
      )[0]
    } catch (e) {
      problemas.push('nao consegui reler o D3: ' + e)
    }
    if (d3depois) {
      if (d3depois.getString('status') !== 'rascunho') {
        problemas.push('BF26-PT-D3 nao voltou para rascunho: ' + d3depois.getString('status'))
      }
      if (!d3depois.getString('review_note')) {
        problemas.push('BF26-PT-D3 ficou sem o motivo em review_note')
      }
    } else {
      problemas.push('BF26-PT-D3 desapareceu — nao era para apagar')
    }

    if (problemas.length) {
      throw new Error(
        '[0068] apagadas=' +
          (apagadas.length ? apagadas.join(',') : 'nenhuma') +
          ' | ' +
          problemas.join(' | '),
      )
    }
  },
  (app) => {
    // não há como restaurar registros apagados: o down não recria as 6.
    // O corpo delas era vazio; o que existia está documentado no comentário.
  },
)
