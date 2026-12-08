// 0101_limpa_diag_midia.js
//
// Fecha o teste de mídia de 08/12 e confirma que nada ficou para trás.
//
// 1. apaga a conta temporária de teste
// 2. apaga o artigo de diagnóstico (`diag-midia-artigo-0808`)
// 3. confirma que a coleção media continua vazia
// 4. confirma que as coleções de trabalho não perderam nada
//
// As linhas gravadas no SUPABASE (marketingchannels.media_asset) foram criadas
// pela rota do Worker durante o teste e são apagadas aqui pelo próprio Worker,
// na chamada que executo logo depois desta migração.

migrate(
  (app) => {
    const problemas = []

    // ── 1. conta de teste ──────────────────────────────────────────────
    const email = 'diag.rota.real@figaro.invalid'
    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = '" + email + "'", '', 5, 0)
    } catch (e) {
      problemas.push('nao consegui procurar a conta: ' + e)
    }
    for (const u of contas) app.delete(u)

    let restamContas = -1
    try {
      restamContas = app.findRecordsByFilter('users', "email = '" + email + "'", '', 5, 0).length
    } catch (e) {
      problemas.push('users ilegivel: ' + e)
    }
    if (restamContas !== 0) problemas.push('a conta de teste AINDA existe')

    // ── 2. artigo de diagnóstico ───────────────────────────────────────
    const chave = 'diag-midia-artigo-0808'
    let artigos = []
    try {
      artigos = app.findRecordsByFilter('assets', "idempotency_key = '" + chave + "'", '', 5, 0)
    } catch (e) {
      problemas.push('nao consegui procurar o artigo: ' + e)
    }
    for (const a of artigos) app.delete(a)

    let restamArtigos = -1
    try {
      restamArtigos = app.findRecordsByFilter(
        'assets',
        "idempotency_key = '" + chave + "'",
        '',
        5,
        0,
      ).length
    } catch (e) {
      problemas.push('assets ilegivel: ' + e)
    }
    if (restamArtigos !== 0) problemas.push('o artigo de diagnostico AINDA existe')

    // ── 3. nada ficou em media ─────────────────────────────────────────
    let midias = -1
    try {
      midias = app.findRecordsByFilter('media', '', '', 500, 0).length
    } catch (e) {
      problemas.push('media ilegivel: ' + e)
    }
    if (midias !== 0) problemas.push('media tem ' + midias + ', esperava 0')

    // ── 4. as coleções de trabalho estão intactas ──────────────────────
    const esperadas = {
      assets: 0,
      publications: 3,
      content_pieces: 7,
      offers: 16,
      channels: 4,
      image_surface_specs: 42,
    }
    const contagens = {}
    for (const nome of Object.keys(esperadas)) {
      let n = -1
      try {
        n = app.findRecordsByFilter(nome, '', '', 500, 0).length
      } catch (e) {
        problemas.push(nome + ' ilegivel: ' + e)
      }
      contagens[nome] = n
      if (n !== esperadas[nome]) {
        problemas.push(nome + ': ' + n + ' (esperava ' + esperadas[nome] + ')')
      }
    }

    if (problemas.length) throw new Error('[0101] ' + problemas.join(' | '))

    console.log(
      '[0101] ok — teste de midia encerrado: conta 0, artigo 0, midia 0 | ' +
        JSON.stringify(contagens),
    )
  },
  (app) => {},
)
