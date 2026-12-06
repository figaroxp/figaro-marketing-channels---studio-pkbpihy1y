// valida_estrutura.pb.js — body_blocks não aceita texto solto
//
// O DEFEITO (medido em 06/12/2026): `assets.body_blocks` e
// `variants.body_blocks` são campos JSON no banco, mas a tela oferecia um
// textarea de texto livre. Teste feito: gravar a string "texto solto" foi
// ACEITO — o PocketBase só valida que o campo é JSON válido, não que ele tem
// a forma de uma lista de blocos. Resultado: o artigo chegava ao Core como
// string e o contrato `body_blocks jsonb not null default '[]'` quebrava lá.
//
// O QUE ESTE HOOK GARANTE (e só isso):
//   1. `body_blocks` é uma LISTA.
//   2. Cada item é um OBJETO com `type` texto não vazio.
//
// O QUE ELE NÃO FAZ: não fecha a lista de tipos de bloco. O vocabulário
// (paragraph, heading, image, list…) é do fluxo editorial — é o Figaro Gossip
// quem define, e o Core tem a palavra final. Fechar aqui seria inventar.
//
// Vazio é permitido: `[]` ou campo nulo continuam válidos (rascunho sem
// corpo). O que não passa é string, número, objeto solto e item sem `type`.
//
// Nota (JSVM): a checagem é escrita dentro de cada callback, de propósito.
// A fiação de helper de nível superior não é confiável entre hooks — repetir
// seis linhas é mais barato que um `is not defined` que ninguém vê.

onRecordCreateRequest(
  (e) => {
    const bruto = e.record.get('body_blocks')

    if (bruto !== null && bruto !== undefined && bruto !== '') {
      if (typeof bruto === 'string') {
        throw new BadRequestError(
          'body_blocks precisa ser uma lista de blocos, não texto. ' +
            'Exemplo: [{"type":"paragraph","text":"..."}].',
        )
      }
      if (!Array.isArray(bruto)) {
        throw new BadRequestError('body_blocks precisa ser uma lista de blocos.')
      }
      for (let i = 0; i < bruto.length; i++) {
        const item = bruto[i]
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
      if (typeof bruto === 'string') {
        throw new BadRequestError(
          'body_blocks precisa ser uma lista de blocos, não texto. ' +
            'Exemplo: [{"type":"paragraph","text":"..."}].',
        )
      }
      if (!Array.isArray(bruto)) {
        throw new BadRequestError('body_blocks precisa ser uma lista de blocos.')
      }
      for (let i = 0; i < bruto.length; i++) {
        const item = bruto[i]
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
