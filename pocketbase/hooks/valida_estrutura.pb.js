// valida_estrutura.pb.js — body_blocks com o vocabulário FECHADO do Core
//
// O contrato veio do Figaro Gossip (06/12/2026), que levantou do código de
// produção do Core (`GossipArticleEditor`, `GossipArticle`) e de 168 blocos em
// 16 artigos reais. É fonte primária — vale mais que qualquer suposição minha.
//
// ⚠ POR QUE ESTE HOOK É O PONTO MAIS IMPORTANTE DO FLUXO EDITORIAL:
// tipo de bloco desconhecido NÃO dá erro no Core — o bloco DESAPARECE na
// renderização (`if type === "text" … return null`). Um artigo com bloco
// errado publica com pedaço faltando e ninguém vê até estar no ar. Por isso a
// lista é fechada aqui, no banco.
//
// OS 6 TIPOS (não existe `paragraph`, não existe `list`):
//   text     → { type, content }              content é HTML sanitizado
//   heading  → { type, level:2|3, content }   ≤160 chars, texto simples
//   image    → { type, url, alt, caption, credit, license, license_ref,
//                photographer, ai_generated, ai_tool }
//   quote    → { type, content, author }
//   cta      → { type, cta_key } ou { type, cta_id }
//   video    → { type, url, provider }        só YouTube e TikTok geram embed
//
// CTA — POR QUE A CHAVE E NÃO SÓ O ID (correção de 07/12):
// a CTA vive em `gossip.ctas` no Core. Exigir `cta_id` invertia a ordem: o
// artigo não podia ser escrito aqui antes de a CTA existir lá. Aceitar
// `cta_key` (ex.: "concierge-pt") permite produzir agora e resolver o id na
// importação — o Core cria ou reaproveita a CTA a partir da chave.
//
// REGRAS DE NEGÓCIO:
//   · imagem CC_* sem `photographer` → RECUSA (o crédito do Core usa
//     photographer + license; `credit` sozinho só vale para copyright)
//   · heading > 160 caracteres → RECUSA (o Core trunca na tela)
//   · `text` com markdown (`**`, `## `, `- `) → RECUSA, porque publica cru
//
// ARMADILHAS DO POCKETBASE (medidas nesta sessão):
//   1. No hook de REQUEST um campo JSON chega como BYTES UTF-8 (array de
//      números). `Array.isArray` diz `true` e a validação recusa até o válido.
//      Decodifique com String.fromCharCode + JSON.parse.
//   2. O deploy RECUSA função de nível superior usada dentro de callback
//      ("top-level declaration is referenced inside a callback"): cada
//      callback roda em VM próprio. Tudo inline, repetido.

onRecordCreateRequest(
  (e) => {
    const bruto = e.record.get('body_blocks')
    let valor = bruto
    let vazio = bruto === null || bruto === undefined || bruto === ''

    if (!vazio && typeof bruto === 'string') {
      if (bruto.trim() === '') {
        vazio = true
      } else {
        try {
          valor = JSON.parse(bruto)
        } catch (err) {
          throw new BadRequestError('body_blocks não é JSON válido.')
        }
      }
    } else if (!vazio && Array.isArray(bruto)) {
      let numeros = bruto.length > 0
      for (let i = 0; i < bruto.length; i++) {
        if (typeof bruto[i] !== 'number') {
          numeros = false
          break
        }
      }
      if (numeros) {
        let texto = ''
        for (let i = 0; i < bruto.length; i++) texto += String.fromCharCode(bruto[i])
        try {
          valor = JSON.parse(texto)
        } catch (err) {
          try {
            valor = JSON.parse(decodeURIComponent(escape(texto)))
          } catch (err2) {
            throw new BadRequestError('body_blocks não decodifica como JSON.')
          }
        }
      }
    }

    if (!vazio) {
      if (typeof valor === 'string') {
        throw new BadRequestError(
          'body_blocks precisa ser uma lista de blocos, não texto. ' +
            'Texto vai como {"type":"text","content":"<p>…</p>"}.',
        )
      }
      if (!Array.isArray(valor)) {
        throw new BadRequestError('body_blocks precisa ser uma lista de blocos.')
      }

      const TIPOS = ['text', 'heading', 'image', 'quote', 'cta', 'video']
      // ESPELHO do `entity_media.license_type` do Core (DDL de 07/12).
      // Antes aqui havia `licensed`, `press_kit` e `courtesy` — invenção minha,
      // removida — e FALTAVA `guest_consent`, que é o consentimento de guest.
      // O Gossip apontou em 08/12: um guest que assinou consentimento não
      // conseguia ter foto no corpo do artigo. Corrigido.
      const LICENCAS = [
        'copyright',
        'CC_BY',
        'CC_BY_SA',
        'CC0',
        'figaro_commercial',
        'guest_consent',
      ]

      for (let i = 0; i < valor.length; i++) {
        const b = valor[i]
        if (!b || typeof b !== 'object' || Array.isArray(b)) {
          throw new BadRequestError('body_blocks[' + i + '] precisa ser um objeto com `type`.')
        }
        if (typeof b.type !== 'string' || b.type === '') {
          throw new BadRequestError('body_blocks[' + i + '] está sem `type`.')
        }
        if (TIPOS.indexOf(b.type) < 0) {
          throw new BadRequestError(
            'body_blocks[' +
              i +
              ']: tipo "' +
              b.type +
              '" não existe no Core e NÃO renderiza. Use um de: ' +
              TIPOS.join(', ') +
              '.',
          )
        }

        if (b.type === 'text') {
          if (typeof b.content !== 'string' || b.content === '') {
            throw new BadRequestError('body_blocks[' + i + '] (text) precisa de `content`.')
          }
          if (
            /(^|\n)\s*(#{1,6}\s|[-*+]\s|\d+\.\s)/.test(b.content) ||
            b.content.indexOf('**') >= 0
          ) {
            throw new BadRequestError(
              'body_blocks[' +
                i +
                '] (text) tem markdown, que publica cru. Use HTML: <strong>, <em>, <ul><li>.',
            )
          }
        }

        if (b.type === 'heading') {
          if (typeof b.content !== 'string' || b.content === '') {
            throw new BadRequestError('body_blocks[' + i + '] (heading) precisa de `content`.')
          }
          if (b.content.length > 160) {
            throw new BadRequestError(
              'body_blocks[' +
                i +
                '] (heading) tem ' +
                b.content.length +
                ' caracteres; o Core limita a 160.',
            )
          }
          if (b.level !== 2 && b.level !== 3) {
            throw new BadRequestError('body_blocks[' + i + '] (heading): `level` só aceita 2 ou 3.')
          }
        }

        if (b.type === 'image') {
          if (typeof b.url !== 'string' || b.url === '') {
            throw new BadRequestError('body_blocks[' + i + '] (image) precisa de `url`.')
          }
          if (b.license && LICENCAS.indexOf(b.license) < 0) {
            throw new BadRequestError(
              'body_blocks[' +
                i +
                '] (image): licença "' +
                b.license +
                '" não é aceita. Use: ' +
                LICENCAS.join(', ') +
                '. CC-BY-NC e CC-BY-ND são proibidas (a Figaro comercializa).',
            )
          }
          // CC0 NÃO exige fotógrafo: no Core o crédito de domínio público é
          // recomendado, não condição (CHECK entity_media_cc_photographer_chk).
          const cc = b.license === 'CC_BY' || b.license === 'CC_BY_SA'
          if (cc && (!b.photographer || String(b.photographer).trim() === '')) {
            throw new BadRequestError(
              'body_blocks[' +
                i +
                '] (image): licença ' +
                b.license +
                ' exige `photographer`. Só `credit` não basta — o crédito do Core usa ' +
                'photographer + license.',
            )
          }
        }

        if (b.type === 'quote') {
          if (typeof b.content !== 'string' || b.content === '') {
            throw new BadRequestError('body_blocks[' + i + '] (quote) precisa de `content`.')
          }
        }

        if (b.type === 'cta') {
          const temId = typeof b.cta_id === 'string' && b.cta_id !== ''
          const temChave = typeof b.cta_key === 'string' && b.cta_key !== ''
          if (!temId && !temChave) {
            throw new BadRequestError(
              'body_blocks[' +
                i +
                '] (cta) precisa de `cta_key` (ex.: "concierge-pt") ou de `cta_id` depois ' +
                'de importado.',
            )
          }
        }

        if (b.type === 'video') {
          if (typeof b.url !== 'string' || b.url === '') {
            throw new BadRequestError('body_blocks[' + i + '] (video) precisa de `url`.')
          }
        }
      }
    }

    e.next()
  },
  'assets',
  'variants',
)

onRecordUpdateRequest(
  (e) => {
    const bruto = e.record.get('body_blocks')
    let valor = bruto
    let vazio = bruto === null || bruto === undefined || bruto === ''

    if (!vazio && typeof bruto === 'string') {
      if (bruto.trim() === '') {
        vazio = true
      } else {
        try {
          valor = JSON.parse(bruto)
        } catch (err) {
          throw new BadRequestError('body_blocks não é JSON válido.')
        }
      }
    } else if (!vazio && Array.isArray(bruto)) {
      let numeros = bruto.length > 0
      for (let i = 0; i < bruto.length; i++) {
        if (typeof bruto[i] !== 'number') {
          numeros = false
          break
        }
      }
      if (numeros) {
        let texto = ''
        for (let i = 0; i < bruto.length; i++) texto += String.fromCharCode(bruto[i])
        try {
          valor = JSON.parse(texto)
        } catch (err) {
          try {
            valor = JSON.parse(decodeURIComponent(escape(texto)))
          } catch (err2) {
            throw new BadRequestError('body_blocks não decodifica como JSON.')
          }
        }
      }
    }

    if (!vazio) {
      if (typeof valor === 'string') {
        throw new BadRequestError(
          'body_blocks precisa ser uma lista de blocos, não texto. ' +
            'Texto vai como {"type":"text","content":"<p>…</p>"}.',
        )
      }
      if (!Array.isArray(valor)) {
        throw new BadRequestError('body_blocks precisa ser uma lista de blocos.')
      }

      const TIPOS = ['text', 'heading', 'image', 'quote', 'cta', 'video']
      // ESPELHO do `entity_media.license_type` do Core (DDL de 07/12).
      // Antes aqui havia `licensed`, `press_kit` e `courtesy` — invenção minha,
      // removida — e FALTAVA `guest_consent`, que é o consentimento de guest.
      // O Gossip apontou em 08/12: um guest que assinou consentimento não
      // conseguia ter foto no corpo do artigo. Corrigido.
      const LICENCAS = [
        'copyright',
        'CC_BY',
        'CC_BY_SA',
        'CC0',
        'figaro_commercial',
        'guest_consent',
      ]

      for (let i = 0; i < valor.length; i++) {
        const b = valor[i]
        if (!b || typeof b !== 'object' || Array.isArray(b)) {
          throw new BadRequestError('body_blocks[' + i + '] precisa ser um objeto com `type`.')
        }
        if (typeof b.type !== 'string' || b.type === '') {
          throw new BadRequestError('body_blocks[' + i + '] está sem `type`.')
        }
        if (TIPOS.indexOf(b.type) < 0) {
          throw new BadRequestError(
            'body_blocks[' +
              i +
              ']: tipo "' +
              b.type +
              '" não existe no Core e NÃO renderiza. Use um de: ' +
              TIPOS.join(', ') +
              '.',
          )
        }

        if (b.type === 'text') {
          if (typeof b.content !== 'string' || b.content === '') {
            throw new BadRequestError('body_blocks[' + i + '] (text) precisa de `content`.')
          }
          if (
            /(^|\n)\s*(#{1,6}\s|[-*+]\s|\d+\.\s)/.test(b.content) ||
            b.content.indexOf('**') >= 0
          ) {
            throw new BadRequestError(
              'body_blocks[' +
                i +
                '] (text) tem markdown, que publica cru. Use HTML: <strong>, <em>, <ul><li>.',
            )
          }
        }

        if (b.type === 'heading') {
          if (typeof b.content !== 'string' || b.content === '') {
            throw new BadRequestError('body_blocks[' + i + '] (heading) precisa de `content`.')
          }
          if (b.content.length > 160) {
            throw new BadRequestError(
              'body_blocks[' +
                i +
                '] (heading) tem ' +
                b.content.length +
                ' caracteres; o Core limita a 160.',
            )
          }
          if (b.level !== 2 && b.level !== 3) {
            throw new BadRequestError('body_blocks[' + i + '] (heading): `level` só aceita 2 ou 3.')
          }
        }

        if (b.type === 'image') {
          if (typeof b.url !== 'string' || b.url === '') {
            throw new BadRequestError('body_blocks[' + i + '] (image) precisa de `url`.')
          }
          if (b.license && LICENCAS.indexOf(b.license) < 0) {
            throw new BadRequestError(
              'body_blocks[' +
                i +
                '] (image): licença "' +
                b.license +
                '" não é aceita. Use: ' +
                LICENCAS.join(', ') +
                '. CC-BY-NC e CC-BY-ND são proibidas (a Figaro comercializa).',
            )
          }
          // CC0 NÃO exige fotógrafo: no Core o crédito de domínio público é
          // recomendado, não condição (CHECK entity_media_cc_photographer_chk).
          const cc = b.license === 'CC_BY' || b.license === 'CC_BY_SA'
          if (cc && (!b.photographer || String(b.photographer).trim() === '')) {
            throw new BadRequestError(
              'body_blocks[' +
                i +
                '] (image): licença ' +
                b.license +
                ' exige `photographer`. Só `credit` não basta — o crédito do Core usa ' +
                'photographer + license.',
            )
          }
        }

        if (b.type === 'quote') {
          if (typeof b.content !== 'string' || b.content === '') {
            throw new BadRequestError('body_blocks[' + i + '] (quote) precisa de `content`.')
          }
        }

        if (b.type === 'cta') {
          const temId = typeof b.cta_id === 'string' && b.cta_id !== ''
          const temChave = typeof b.cta_key === 'string' && b.cta_key !== ''
          if (!temId && !temChave) {
            throw new BadRequestError(
              'body_blocks[' +
                i +
                '] (cta) precisa de `cta_key` (ex.: "concierge-pt") ou de `cta_id` depois ' +
                'de importado.',
            )
          }
        }

        if (b.type === 'video') {
          if (typeof b.url !== 'string' || b.url === '') {
            throw new BadRequestError('body_blocks[' + i + '] (video) precisa de `url`.')
          }
        }
      }
    }

    e.next()
  },
  'assets',
  'variants',
)
