// valida_estrutura.pb.js — body_blocks não aceita texto solto
//
// O DEFEITO (medido em 06/12/2026): `assets.body_blocks` e
// `variants.body_blocks` são campos JSON no banco, mas a tela oferecia um
// textarea de texto livre. Testado por HTTP: gravar a string "texto solto"
// era ACEITO — o PocketBase só verifica que o valor é JSON válido, não que
// ele tem a forma de uma lista de blocos.
//
// DUAS ARMADILHAS MEDIDAS (custaram 4 aplicações para achar; anotadas para
// não repetir):
//   1. No hook de REQUEST o campo JSON chega como **bytes UTF-8** (array de
//      números), não como array de objetos. A sonda devolveu
//      `[91,123,34,116,101,120,116,...]` para a lista
//      `[{"text":"ok","type":"paragraph"}]`. Ler `Array.isArray()` sozinho
//      diz `true` e a validação recusa tudo, inclusive o válido. Decodifique
//      os bytes com `String.fromCharCode` e `JSON.parse` (com
//      `decodeURIComponent(escape(...))` para acento).
//   2. O JSVM executa cada callback em VM separado e o DEPLOY recusa função
//      de nível superior ("top-level declaration is referenced inside a
//      callback"). Toda a lógica fica dentro do callback, repetida.
//
// O QUE GARANTE: `body_blocks` é lista; cada item é objeto com `type` texto.
// O QUE NÃO FAZ: não fecha o vocabulário de tipos (`paragraph`, `heading`,
// `image`, `list`…). Quem define é o Figaro Gossip e o Core tem a palavra
// final — inventar aqui criaria um formato que ninguém combinou.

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
          throw new BadRequestError(
            'body_blocks não é JSON válido. Use uma lista de blocos, ex.: ' +
              '[{"type":"paragraph","text":"..."}]',
          )
        }
      }
    } else if (!vazio && Array.isArray(bruto)) {
      let somenteNumeros = bruto.length > 0
      for (let i = 0; i < bruto.length; i++) {
        if (typeof bruto[i] !== 'number') {
          somenteNumeros = false
          break
        }
      }
      if (somenteNumeros) {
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
            'Ex.: [{"type":"paragraph","text":"..."}]',
        )
      }
      if (!Array.isArray(valor)) {
        throw new BadRequestError('body_blocks precisa ser uma lista de blocos.')
      }
      for (let i = 0; i < valor.length; i++) {
        const item = valor[i]
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
          throw new BadRequestError('body_blocks[' + i + '] precisa ser um objeto com `type`.')
        }
        if (typeof item.type !== 'string' || item.type.trim() === '') {
          throw new BadRequestError('body_blocks[' + i + '] está sem `type`.')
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
          throw new BadRequestError(
            'body_blocks não é JSON válido. Use uma lista de blocos, ex.: ' +
              '[{"type":"paragraph","text":"..."}]',
          )
        }
      }
    } else if (!vazio && Array.isArray(bruto)) {
      let somenteNumeros = bruto.length > 0
      for (let i = 0; i < bruto.length; i++) {
        if (typeof bruto[i] !== 'number') {
          somenteNumeros = false
          break
        }
      }
      if (somenteNumeros) {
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
            'Ex.: [{"type":"paragraph","text":"..."}]',
        )
      }
      if (!Array.isArray(valor)) {
        throw new BadRequestError('body_blocks precisa ser uma lista de blocos.')
      }
      for (let i = 0; i < valor.length; i++) {
        const item = valor[i]
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
          throw new BadRequestError('body_blocks[' + i + '] precisa ser um objeto com `type`.')
        }
        if (typeof item.type !== 'string' || item.type.trim() === '') {
          throw new BadRequestError('body_blocks[' + i + '] está sem `type`.')
        }
      }
    }

    e.next()
  },
  'assets',
  'variants',
)
