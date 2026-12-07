// =====================================================================
// 0096_licenca_espelho_do_core.js
//
// A licença de mídia é ESPELHO do Core. Fonte: o DDL de
// `public.entity_media` enviado pelo Daniel em 07/12:
//
//   license_type text not null default 'figaro_commercial'
//   constraint entity_media_license_type_chk check (license_type = any (array[
//     'copyright', 'CC_BY', 'CC_BY_SA', 'CC0', 'figaro_commercial', 'guest_consent'
//   ]))
//
// SÃO SEIS. O Studio tinha SETE, e TRÊS não existem no Core:
//   licensed · press_kit · courtesy   ← inventados por mim, removidos aqui
// E faltavam DOIS:
//   copyright · guest_consent         ← criados aqui
//
// (A migração 0093 fazia isto e o arquivo se perdeu antes de aplicar —
//  conferido: não está na lista de aplicadas nem no working tree.)
//
// Nenhuma linha de mídia existe hoje (0 registros), mas se houver valor
// inválido gravado, vira 'copyright' antes de trocar o enum: registro não se
// perde, e 'copyright' é o balde honesto para "licença que não sei classificar".

migrate(
  (app) => {
    const problemas = []

    const LICENCAS_CORE = [
      'copyright',
      'CC_BY',
      'CC_BY_SA',
      'CC0',
      'figaro_commercial',
      'guest_consent',
    ]

    // ── 1. converter valor inválido ANTES de trocar o enum ─────────────
    let linhas = []
    try {
      linhas = app.findRecordsByFilter('media', '', '', 500, 0)
    } catch (e) {
      problemas.push('nao consegui ler media: ' + e)
      linhas = []
    }
    let convertidas = 0
    for (const l of linhas) {
      const v = l.getString('license_type')
      if (v !== '' && LICENCAS_CORE.indexOf(v) < 0) {
        l.set('license_type', 'copyright')
        app.save(l)
        convertidas++
        console.log('[0096] convertido "' + v + '" -> copyright em ' + l.id)
      }
    }

    // ── 2. o enum ──────────────────────────────────────────────────────
    const media = app.findCollectionByNameOrId('media')
    const campo = media.fields.getByName('license_type')
    if (!campo) {
      problemas.push('license_type nao existe — rodar 0091 antes')
    } else {
      campo.values = LICENCAS_CORE
      campo.required = true
      campo.maxSelect = 1
      app.save(media)
    }

    // ── 3. prova: relê a coleção ───────────────────────────────────────
    const final = app.findCollectionByNameOrId('media')
    const lic = final.fields.getByName('license_type')

    if (!lic) {
      problemas.push('license_type sumiu')
    } else {
      // type() é MÉTODO no PocketBase v0.36, não propriedade.
      if (lic.type() !== 'select') problemas.push('license_type tipo=' + lic.type())
      if (!lic.required) problemas.push('license_type nao e obrigatorio')
      if (!lic.values || lic.values.length !== 6) {
        problemas.push('license_type tem ' + (lic.values ? lic.values.length : 0) + ', esperava 6')
      }
      for (const v of LICENCAS_CORE) {
        if (!lic.values || lic.values.indexOf(v) < 0) problemas.push('falta o valor ' + v)
      }
      for (const v of ['licensed', 'press_kit', 'courtesy']) {
        if (lic.values && lic.values.indexOf(v) >= 0) {
          problemas.push('valor inventado ainda existe: ' + v)
        }
      }
    }

    // ── 4. nada mais pode ter mudado ───────────────────────────────────
    const esperadas = {
      media: 0,
      assets: 0,
      publications: 3,
      content_pieces: 7,
      offers: 16,
      channels: 4,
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

    if (problemas.length) throw new Error('[0096] ' + problemas.join(' | '))

    console.log(
      '[0096] ok — license_type espelha o Core: ' +
        (lic ? lic.values.join(', ') : '?') +
        ' | convertidas: ' +
        convertidas +
        ' | ' +
        JSON.stringify(contagens),
    )
  },
  (app) => {},
)
