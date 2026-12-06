// valida_estrutura.pb.js — body_blocks não aceita texto solto
//
// O DEFEITO (medido em 06/12/2026): `assets.body_blocks` e
// `variants.body_blocks` são campos JSON no banco, mas a tela oferecia um
// textarea de texto livre. Teste feito: gravar a string "texto solto" foi
// ACEITO — o PocketBase só valida que o campo é JSON válido, não que ele tem
// a forma de uma lista de blocos. Resultado: o artigo chegava ao Core como
// string e o contrato `body_blocks jsonb not null default '[]'` quebrava lá.
//
// ARMADILHA MEDIDA (06/12, 2 aplicações): no hook de REQUEST o campo JSON
// chega como TEXTO (`'[{"type":"paragraph"}]'`), não como array JS. A
// primeira versão deu 400 até na lista válida porque iterava os caracteres
// da string. Por isso aqui: se vier string, `JSON.parse` primeiro — string
// que não parseia é lixo, string que parseia pode ser array (ok) ou string
// (lixo, é o texto solto).
//
// O QUE ESTE HOOK GARANTE (e só isso):
//   1. `body_blocks` é uma LISTA.
//   2. Cada item é um OBJETO com `type` texto não vazio.
//
// O QUE ELE NÃO FAZ: não fecha a lista de tipos de bloco. O vocabulário
// (paragraph, heading, image, list…) é do fluxo editorial — o Figaro Gossip
// define e o Core tem a palavra final. Fechar aqui seria inventar.
//
// Vazio é permitido: `[]`, `""` e nulo continuam válidos (rascunho sem corpo).

onRecordCreateRequest(
  (e) => {
    const bruto = e.record.get('body_blocks')

    if (bruto !== null && bruto !== undefined && bruto !== '') {
      // no request hook o campo chega como texto JSON
      let valor = bruto
      if (typeof valor === 'string') {
        try {
          valor = JSON.parse(valor)
        } catch (err) {
          throw new BadRequestError(
            'body_blocks não é JSON válido. Use uma lista de blocos, ex.: ' +
              '[{"type":"paragraph","text":"..."}]',
          )
        }
      }

      // string que parseou como string: é o "texto solto" que a tela deixava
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

    if (bruto !== null && bruto !== undefined && bruto !== '') {
      let valor = bruto
      if (typeof valor === 'string') {
        try {
          valor = JSON.parse(valor)
        } catch (err) {
          throw new BadRequestError(
            'body_blocks não é JSON válido. Use uma lista de blocos, ex.: ' +
              '[{"type":"paragraph","text":"..."}]',
          )
        }
      }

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
