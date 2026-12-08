// diag_midia_worker.pb.js — SONDA TEMPORÁRIA (apagada em seguida)
//
// POR QUE EXISTE: para provar a rota de mídia contra o Worker REAL eu preciso
// assinar o corpo com HMAC-SHA256 usando `HMAC_SECRET`. Esse segredo vive nos
// secrets do Skip e do Worker — eu não devo lê-lo nem copiá-lo para lugar
// nenhum. Esta rota deixa o próprio Skip assinar e repassar, e me devolve só
// a RESPOSTA do Worker. O segredo nunca sai daqui.
//
// Também é o teste mais honesto: exercita exatamente o mesmo caminho que o hook
// `envia_midia` usa (mesmo segredo, mesma URL, mesmo formato de corpo).

routerAdd(
  'POST',
  '/backend/v1/diag-midia-worker',
  async (e) => {
    const worker = $secrets.get('WORKER_COMMIT_URL') || ''
    const segredo = $secrets.get('HMAC_SECRET') || ''
    if (!worker || !segredo) {
      return e.json(500, { erro: 'secrets ausentes no Skip' })
    }

    let corpo
    try {
      corpo = e.requestInfo().body
    } catch (err) {
      return e.json(400, { erro: 'body invalido: ' + err })
    }

    const rawBody = JSON.stringify(corpo)
    const ts = String(Math.floor(Date.now() / 1000))
    const assinatura = $security.hs256(ts + '.' + rawBody, segredo)

    let res
    try {
      res = await $http.send({
        url: worker,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Figaro-Timestamp': ts,
          'X-Figaro-Signature': assinatura,
        },
        body: rawBody,
        timeout: 60,
      })
    } catch (err) {
      return e.json(502, { erro: 'falha ao chamar o Worker: ' + err })
    }

    // devolve o que o Worker respondeu, sem tocar no segredo
    let corpoResposta = res.body
    if (res.body && typeof res.body === 'object') {
      try {
        corpoResposta = JSON.parse(JSON.stringify(res.body))
      } catch (err) {
        corpoResposta = String(res.body)
      }
    }
    return e.json(200, {
      status_worker: res.statusCode,
      resposta: corpoResposta,
    })
  },
  $apis.requireAuth(),
)
