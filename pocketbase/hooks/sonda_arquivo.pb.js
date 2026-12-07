// SONDA TEMPORÁRIA — descobre o que existe para ler arquivo e codificar base64.
// Substituída logo em seguida; só serve para não escrever API inventada.
routerAdd(
  'GET',
  '/backend/v1/sonda-arquivo',
  (e) => {
    const nomes = []
    const testar = (obj, nome) => {
      try {
        if (typeof obj === 'function') nomes.push(nome + ': function')
        else nomes.push(nome + ': ' + typeof obj)
      } catch (err) {
        nomes.push(nome + ': ERRO')
      }
    }

    let fsDesc = 'sem newFilesystem'
    let bytesApi = []
    try {
      const fsys = $app.newFilesystem()
      try {
        const chaves = []
        for (const k in fsys) {
          if (typeof fsys[k] === 'function') chaves.push(k)
          else chaves.push(k + '=' + typeof fsys[k])
        }
        fsDesc = chaves.join(', ')
        // se existir um get/read, dizer quantos bytes devolve
        if (typeof fsys.getFile === 'function') bytesApi.push('fsys.getFile existe')
      } finally {
        fsys.close()
      }
    } catch (err) {
      fsDesc = 'ERRO: ' + err
    }

    testar($security.encodeToString, '$security.encodeToString')
    testar($security.base64Encode, '$security.base64Encode')
    testar(typeof btoa !== 'undefined' ? btoa : undefined, 'btoa')

    return e.json(200, {
      fsys: fsDesc,
      bytesApi,
      seguranca: nomes.join(' | '),
      temTextDecoder: typeof TextDecoder !== 'undefined',
      temUint8Array: typeof Uint8Array !== 'undefined',
    })
  },
  $apis.requireAuth(),
)
