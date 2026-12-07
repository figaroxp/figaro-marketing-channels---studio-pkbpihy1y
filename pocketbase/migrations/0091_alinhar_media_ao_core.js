// =====================================================================
// 0091_alinhar_media_ao_core.js
//
// O modal de Direitos da imagem do CORE é a referência. Função igual, então
// nome de campo, valor de enum e regra têm de ser iguais — é o que faz o
// import ser cópia em vez de tradução.
//
// O QUE ESTAVA ERRADO (medido, não suposto)
//   A tela de Mídias do Studio pedia 4 campos que a coleção `media` não tinha:
//       url · media_type · license · hash
//   Resultado: a tela oferecia campo que o banco recusa (400 ao salvar), e o
//   enum `license` do arquivo (5 valores) não é o do banco (7 valores).
//   Além disso a tela não tinha campo de ARQUIVO — e foto é upload.
//
// O QUE ESTA MIGRAÇÃO FAZ
//   1. renomeia 3 campos para o nome do Core:
//        license → license_type · hash → sha256 · license_url → license_ref
//   2. remove `media_type`, que duplicava `slot` (mesmos 4 valores)
//   3. cria `file` (upload) e `rights_guaranteed` se faltarem
//   4. fixa os enums: license_type (7), slot (4), kind (photo/video)
//
// POR QUE `license_type` E NÃO `license`
//   O Core chama de `license_type` (em `entity_media`); o contrato de bloco
//   `image` chama o mesmo dado de `license`. Backend em inglês e nome igual ao
//   do banco do Core → a COLUNA é `license_type`. Na hora de renderizar o
//   bloco, a chave é `license`.
//
// ENUM = 7, igual ao modal do Core
//   As 7 opções do modal mapeiam 1:1 nos 7 valores do banco:
//     Própria (Figaro)        → figaro_commercial
//     Licenciada / comprada   → licensed
//     Cortesia / press kit    → press_kit
//     Cortesia do autor       → courtesy
//     CC BY                   → CC_BY
//     CC BY-SA                → CC_BY_SA
//     Domínio público (CC0)   → CC0
// =====================================================================

migrate(
  (app) => {
    const problemas = []

    // ── conta temporária para provar o comportamento pela API ──────────
    const email = 'diag.media@figaro.invalid'
    const senha = 'DiagMedia2026!'
    const users = app.findCollectionByNameOrId('users')
    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      contas = []
    }
    for (const u of contas) app.delete(u)
    const conta = new Record(users)
    conta.set('email', email)
    conta.set('password', senha)
    conta.set('passwordConfirm', senha)
    conta.set('role', 'membro')
    conta.set('verified', true)
    conta.set('name', 'diag media (apagar)')
    app.save(conta)

    // ── renomes, um por um ─────────────────────────────────────────────
    const renomes = [
      ['license', 'license_type'],
      ['hash', 'sha256'],
      ['license_url', 'license_ref'],
    ]
    for (const par of renomes) {
      const de = par[0]
      const para = par[1]
      const col = app.findCollectionByNameOrId('media')
      const antigo = col.fields.getByName(de)
      const novo = col.fields.getByName(para)

      if (antigo && !novo) {
        // renomeia preservando o dado: o PocketBase guarda por nome de campo,
        // então trocamos no campo e reescrevemos a coleção.
        const campo = col.fields.getByName(de)
        campo.name = para
        app.save(col)
        console.log('[0091] renomeado ' + de + ' -> ' + para)
      } else if (antigo && novo) {
        let linhas = []
        try {
          linhas = app.findRecordsByFilter('media', '', '', 500, 0)
        } catch (e) {
          linhas = []
        }
        let migradas = 0
        for (const l of linhas) {
          const v = l.getString(de)
          if (v && !l.getString(para)) {
            l.set(para, v)
            app.save(l)
            migradas++
          }
        }
        const c2 = app.findCollectionByNameOrId('media')
        c2.fields.removeByName(de)
        app.save(c2)
        console.log('[0091] ' + de + ' -> ' + para + ' (' + migradas + ' linhas)')
      } else if (!antigo && !novo) {
        const c3 = app.findCollectionByNameOrId('media')
        c3.fields.add(new TextField({ name: para }))
        app.save(c3)
        console.log('[0091] criado ' + para)
      }
    }

    // ── media_type: duplicava `slot` ───────────────────────────────────
    const cMedia = app.findCollectionByNameOrId('media')
    if (cMedia.fields.getByName('media_type') && cMedia.fields.getByName('slot')) {
      cMedia.fields.removeByName('media_type')
      app.save(cMedia)
      console.log('[0091] media_type removido (duplicava slot)')
    }

    // ── file (upload) e rights_guaranteed ──────────────────────────────
    const cFile = app.findCollectionByNameOrId('media')
    if (!cFile.fields.getByName('file')) {
      cFile.fields.add(
        new FileField({
          name: 'file',
          maxSelect: 1,
          maxSize: 52428800,
          mimeTypes: [
            'image/jpeg',
            'image/png',
            'image/webp',
            'image/gif',
            'image/avif',
            'image/heic',
            'image/tiff',
            'video/mp4',
            'video/quicktime',
            'video/webm',
            'video/x-msvideo',
            'video/x-matroska',
            'video/mpeg',
            'video/x-ms-wmv',
            'video/x-flv',
            'video/3gpp',
          ],
        }),
      )
      console.log('[0091] campo file criado')
    }
    if (!cFile.fields.getByName('rights_guaranteed')) {
      cFile.fields.add(new BoolField({ name: 'rights_guaranteed' }))
      console.log('[0091] campo rights_guaranteed criado')
    }
    app.save(cFile)

    // ── enums fixados no Core ──────────────────────────────────────────
    const cEnum = app.findCollectionByNameOrId('media')

    const licenca = cEnum.fields.getByName('license_type')
    if (licenca) {
      licenca.required = true
      licenca.values = [
        'figaro_commercial',
        'licensed',
        'press_kit',
        'courtesy',
        'CC_BY',
        'CC_BY_SA',
        'CC0',
      ]
    } else {
      problemas.push('license_type ausente depois dos renomes')
    }

    const slot = cEnum.fields.getByName('slot')
    if (slot) slot.values = ['capa', 'corpo', 'cta', 'avatar']

    const kind = cEnum.fields.getByName('kind')
    if (kind) kind.values = ['photo', 'video']

    app.save(cEnum)

    // ── prova: relê a coleção ──────────────────────────────────────────
    const final = app.findCollectionByNameOrId('media')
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
    const naoExistem = []
    for (const n of devem) if (!final.fields.getByName(n)) naoExistem.push(n)
    if (naoExistem.length) problemas.push('FALTAM: ' + naoExistem.join(','))

    const proibidos = ['url', 'license', 'hash', 'media_type', 'license_url']
    const sobraram = []
    for (const n of proibidos) if (final.fields.getByName(n)) sobraram.push(n)
    if (sobraram.length) problemas.push('SOBRARAM: ' + sobraram.join(','))

    const lic = final.fields.getByName('license_type')
    // `field.type` é MÉTODO nesta versão do PocketBase (v0.36), não propriedade:
    // comparar com 'select' direto dá sempre diferente e a migração falha.
    if (lic && lic.type() !== 'select')
      problemas.push('license_type nao e select: ' + (lic ? lic.type() : '?'))
    if (lic && (!lic.values || lic.values.length !== 7)) {
      problemas.push('license_type tem ' + (lic ? lic.values.length : 0) + ' valores, esperava 7')
    }
    if (lic && !lic.required) problemas.push('license_type nao esta obrigatorio')

    if (problemas.length) throw new Error('[0091] ' + problemas.join(' | '))

    console.log(
      '[0091] ok — media alinhada ao Core: ' +
        final.fields.length +
        ' campos, license_type com ' +
        lic.values.length +
        ' valores',
    )
  },
  (app) => {},
)
