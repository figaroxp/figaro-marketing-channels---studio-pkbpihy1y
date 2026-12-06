// valida_estrutura.pb.js — body_blocks não aceita texto solto
//
// O DEFEITO (medido em 06/12/2026): `assets.body_blocks` e
// `variants.body_blocks` são campos JSON no banco, mas a tela oferecia um
// textarea de texto livre. Testado por HTTP: gravar a string "texto solto"
// era ACEITO — o PocketBase só verifica que o valor é JSON válido, não que
// ele tem a forma de uma lista de blocos. O artigo chegava ao Core como
// string e quebrava o contrato `body_blocks jsonb not null default '[]'`.
//
// O QUE O TESTE REVELOU (2 aplicações perdidas até entender):
// no hook de REQUEST o campo JSON chega como **bytes crus** — um array de
// números, não um array de objetos. A sonda devolveu, para a lista
// `[{"text":"ok","type":"paragraph"}]`, o array
// `[91,123,34,116,101,120,116,...]` (que é `[{"text":...` em ASCII).
// Por isso `Array.isArray()` dava `true` e a validação recusava tudo, até a
// lista correta. A leitura certa é: decodificar os bytes como UTF-8,
// `JSON.parse`, e SÓ ENTÃO olhar a forma.
//
// O QUE ESTE HOOK GARANTE (e só isso):
//   1. `body_blocks` é uma LISTA.
//   2. Cada item é um OBJETO com `type` texto não vazio.
//
// O QUE ELE NÃO FAZ: não fecha o vocabulário de tipos. `paragraph`,
// `heading`, `image`, `list` — quem define é o Figaro Gossip, e o Core tem a
// palavra final. Inventar a lista aqui seria criar um formato que ninguém
// combinou.
//
// Vazio é permitido: `[]`, `""` e nulo continuam válidos (rascunho sem corpo).

/**
 * Normaliza o que vem do request hook para um valor JS de verdade.
 * Devolve `{ tipo: 'vazio' | 'bytes' | 'valor', valor }`.
 * `bytes` é array de números; `valor` é o que já veio decodificado (array de
 * objetos), que acontece em alguns caminhos internos.
 */
function decodificar(bruto) {
  if (bruto === null || bruto === undefined || bruto === '') return { vazio: true }
  if (typeof bruto === 'string') {
    if (bruto.trim() === '') return { vazio: true }
    try {
      return { valor: JSON.parse(bruto) }
    } catch (e) {
      return { erro: 'não é JSON válido' }
    }
  }
  if (Array.isArray(bruto)) {
    // array de números = bytes UTF-8 do JSON
    let somenteNumeros = bruto.length > 0
    for (let i = 0; i < bruto.length; i++) {
      if (typeof bruto[i] !== 'number') {
        somenteNumeros = false
        break
      }
    }
    if (somenteNumeros) {
      let texto = ''
      for (let i = 0; i < bruto.length; i++) {
        texto += String.fromCharCode(bruto[i])
      }
      // os bytes são UTF-8; fromCharCode só resolve ASCII, mas o JSON deste
      // campo é estrutura + texto. Para acentos, decodifica quando houver.
      try {
        return { valor: JSON.parse(texto) }
      } catch (e) {
        try {
          return { valor: JSON.parse(decodeURIComponent(escape(texto))) }
        } catch (e2) {
          return { erro: 'bytes não decodificam como JSON' }
        }
      }
    }
    return { valor: bruto }
  }
  return { valor: bruto }
}

onRecordCreateRequest(
  (e) => {
    const d = decodificar(e.record.get('body_blocks'))

    if (d.erro) {
      throw new BadRequestError(
        'body_blocks ' +
          d.erro +
          '. Use uma lista de blocos, ex.: ' +
          '[{"type":"paragraph","text":"..."}]',
      )
    }
    if (!d.vazio) {
      if (typeof d.valor === 'string') {
        // string que decodificou como string: é o "texto solto" de antes
        throw new BadRequestError(
          'body_blocks precisa ser uma lista de blocos, não texto. ' +
            'Ex.: [{"type":"paragraph","text":"..."}]',
        )
      }
      if (!Array.isArray(d.valor)) {
        throw new BadRequestError('body_blocks precisa ser uma lista de blocos.')
      }
      for (let i = 0; i < d.valor.length; i++) {
        const item = d.valor[i]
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
    const d = decodificar(e.record.get('body_blocks'))

    if (d.erro) {
      throw new BadRequestError(
        'body_blocks ' +
          d.erro +
          '. Use uma lista de blocos, ex.: ' +
          '[{"type":"paragraph","text":"..."}]',
      )
    }
    if (!d.vazio) {
      if (typeof d.valor === 'string') {
        throw new BadRequestError(
          'body_blocks precisa ser uma lista de blocos, não texto. ' +
            'Ex.: [{"type":"paragraph","text":"..."}]',
        )
      }
      if (!Array.isArray(d.valor)) {
        throw new BadRequestError('body_blocks precisa ser uma lista de blocos.')
      }
      for (let i = 0; i < d.valor.length; i++) {
        const item = d.valor[i]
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
