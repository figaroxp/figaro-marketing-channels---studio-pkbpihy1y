// 0092_fecha_diag_media.js
//
// Fecha o diagnóstico da 0091: apaga a conta temporária e confirma que o
// alinhamento ficou de pé e que NADA foi danificado no caminho.
//
// A prova que importa: a coleção final tem os campos do Core, os nomes
// antigos não voltaram, `license_type` é select obrigatório com 7 valores,
// e as coleções que não são de mídia continuam com a mesma contagem.

migrate(
  (app) => {
    const problemas = []

    // ── apaga a conta de diagnóstico ───────────────────────────────────
    const email = 'diag.media@figaro.invalid'
    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = '" + email + "'", '', 5, 0)
    } catch (e) {
      problemas.push('nao consegui procurar a conta: ' + e)
    }
    for (const u of contas) app.delete(u)

    let restam = -1
    try {
      restam = app.findRecordsByFilter('users', "email = '" + email + "'", '', 5, 0).length
    } catch (e) {
      problemas.push('users ilegivel: ' + e)
    }
    if (restam !== 0) problemas.push('a conta AINDA existe')

    // ── a coleção media ficou como o Core pede ─────────────────────────
    const media = app.findCollectionByNameOrId('media')

    const devem = [
      'asset',
      'channel',
      'publication',
      'slot',
      'sort_order',
      'kind',
      'file',
      'video_url',
      'format',
      'license_type',
      'photographer',
      'credit',
      'license_ref',
      'source_url',
      'rights_guaranteed',
      'sha256',
      'width',
      'height',
      'ai_generated',
      'ai_tool',
      'alt',
      'caption',
      'surface',
      'aspect_ratio',
      'fit',
      'categories',
      'sync_pending',
      'synced_at',
    ]
    const faltam = []
    for (const n of devem) if (!media.fields.getByName(n)) faltam.push(n)
    if (faltam.length) problemas.push('FALTAM campos: ' + faltam.join(','))

    const antigos = ['url', 'license', 'hash', 'media_type', 'license_url']
    const sobraram = []
    for (const n of antigos) if (media.fields.getByName(n)) sobraram.push(n)
    if (sobraram.length) problemas.push('NOMES ANTIGOS sobraram: ' + sobraram.join(','))

    const lic = media.fields.getByName('license_type')
    if (!lic) {
      problemas.push('license_type nao existe')
    } else {
      // type() é MÉTODO no PocketBase v0.36, não propriedade.
      if (lic.type() !== 'select') problemas.push('license_type tipo=' + lic.type())
      if (!lic.values || lic.values.length !== 7) {
        problemas.push('license_type tem ' + (lic.values ? lic.values.length : 0) + ' valores')
      }
      if (!lic.required) problemas.push('license_type nao e obrigatorio')
      const esperado = [
        'figaro_commercial',
        'licensed',
        'press_kit',
        'courtesy',
        'CC_BY',
        'CC_BY_SA',
        'CC0',
      ]
      for (const v of esperado) {
        if (lic.values.indexOf(v) < 0) problemas.push('license_type sem o valor ' + v)
      }
    }

    // ── nada danificado nas outras coleções ────────────────────────────
    const contagens = {}
    const esperadas = {
      media: 0,
      assets: 0,
      publications: 3,
      content_pieces: 7,
      offers: 16,
      channels: 4,
    }
    for (const nome of Object.keys(esperadas)) {
      let n = -1
      try {
        n = app.findRecordsByFilter(nome, '', '', 500, 0).length
      } catch (e) {
        problemas.push(nome + ' ilegivel: ' + e)
      }
      contagens[nome] = n
      if (n !== esperadas[nome]) {
        problemas.push(nome + ' tem ' + n + ', esperava ' + esperadas[nome])
      }
    }

    // ── media tem fila? a mídia de verdade vai depender dela ───────────
    const pend = media.fields.getByName('sync_pending')
    const sync = media.fields.getByName('synced_at')
    if (!pend) problemas.push('sync_pending ausente')
    if (!sync) problemas.push('synced_at ausente')

    if (problemas.length) throw new Error('[0092] ' + problemas.join(' | '))

    console.log(
      '[0092] ok — media alinhada ao Core (' +
        media.fields.length +
        ' campos), ' +
        'license_type select obrigatorio com ' +
        lic.values.length +
        ' valores, ' +
        'contagens: ' +
        JSON.stringify(contagens),
    )
  },
  (app) => {},
)
