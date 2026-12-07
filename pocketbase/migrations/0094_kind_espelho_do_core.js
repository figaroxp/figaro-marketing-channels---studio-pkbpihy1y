// =====================================================================
// 0094_kind_espelho_do_core.js
//
// `kind` do Studio era photo/video. O Core usa `media_type` com CINCO valores
// (constraint entity_media_media_type_chk, do DDL enviado em 07/12):
//
//     image · video · document · audio · embed
//
// `photo` não existe no Core. Como foto é o caso de 99% do que o Studio
// produz, deixar `photo` obrigaria uma tradução em cada import — e vocabulário
// duplicado é exatamente o que "espelhar" quer evitar.
//
// O QUE MUDA
//   1. `kind` passa a aceitar os 5 do Core, com padrão 'image'.
//   2. As linhas que tiverem 'photo' viram 'image' (não há nenhuma hoje).
//   3. O rótulo na tela continua em português: Foto, Vídeo, Documento, Áudio,
//      Incorporado.
//
// POR QUE NÃO RENOMEIO A COLUNA PARA `media_type`
//   `kind` já é lido pelo hook `envia_midia` e pelo Worker. Renomear mudaria
//   duas peças para ganhar um nome — e o VALOR, que é o que precisa bater com o
//   Core, já vai bater. Se você preferir o nome `media_type` também, eu faço:
//   é uma migração de renome, sem risco de dado.

migrate(
  (app) => {
    const problemas = []
    const TIPOS = ['image', 'video', 'document', 'audio', 'embed']

    // ── 1. converter 'photo' -> 'image' antes de trocar o enum ─────────
    let linhas = []
    try {
      linhas = app.findRecordsByFilter('media', '', '', 500, 0)
    } catch (e) {
      problemas.push('nao consegui ler media: ' + e)
      linhas = []
    }
    let convertidas = 0
    for (const l of linhas) {
      if (l.getString('kind') === 'photo') {
        l.set('kind', 'image')
        app.save(l)
        convertidas++
      }
    }

    // ── 2. o enum ──────────────────────────────────────────────────────
    const media = app.findCollectionByNameOrId('media')
    const campo = media.fields.getByName('kind')
    if (!campo) {
      problemas.push('kind nao existe')
    } else {
      campo.values = TIPOS
      campo.required = true
      app.save(media)
    }

    // ── 3. prova ───────────────────────────────────────────────────────
    const final = app.findCollectionByNameOrId('media')
    const kind = final.fields.getByName('kind')
    if (!kind) {
      problemas.push('kind sumiu')
    } else {
      if (kind.type() !== 'select') problemas.push('kind tipo=' + kind.type())
      if (!kind.values || kind.values.length !== 5) {
        problemas.push('kind tem ' + (kind.values ? kind.values.length : 0) + ', esperava 5')
      }
      for (const t of TIPOS) {
        if (!kind.values || kind.values.indexOf(t) < 0) problemas.push('falta ' + t)
      }
      if (kind.values && kind.values.indexOf('photo') >= 0) {
        problemas.push("'photo' ainda esta no enum")
      }
      if (!kind.required) problemas.push('kind nao e obrigatorio')
    }

    // o que nao pode ter mudado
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
      if (n !== esperadas[nome])
        problemas.push(nome + ': ' + n + ' (esperava ' + esperadas[nome] + ')')
    }

    if (problemas.length) throw new Error('[0094] ' + problemas.join(' | '))

    console.log(
      '[0094] ok — kind espelha media_type do Core: ' +
        (kind ? kind.values.join(', ') : '?') +
        ' | photo->image: ' +
        convertidas,
    )
  },
  (app) => {},
)
