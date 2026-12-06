// 0048_diag_leitura_pilares.js
//
// TEMPORÁRIO — apagar junto com a 0049.
//
// Verifica, lendo pelo Record como a API lê, se a normalização da 0047
// preservou os pilares das 7 peças e das 9 publicações. A 0047 rodou UPDATE
// em TODAS as linhas; se o casamento por prefixo falhou, os pilares ficaram
// vazios e é preciso saber agora, não quando alguém abrir a tela.
//
// Lança erro com o relatório se algo estiver fora do enum — é o único jeito
// de dado de migração chegar até mim.

migrate(
  (app) => {
    const AEC = ['inspiration', 'culture', 'concierge', 'opportunities', 'inside']

    const ler = (colecao, campo, limite) => {
      try {
        return app.findRecordsByFilter(colecao, '', '-created', limite, 0)
      } catch (e) {
        return null
      }
    }

    const relato = []

    // ---- content_pieces: 7 peças, pilar precisa ser válido ----
    const pecas = ler('content_pieces', '', 100)
    if (!pecas) {
      throw new Error('[0048] content_pieces ilegivel')
    }

    let vazias = 0
    for (let i = 0; i < pecas.length; i++) {
      const p = pecas[i].getString('pillar')
      if (p === '') vazias++
      else if (AEC.indexOf(p) === -1) {
        throw new Error(
          '[0048] peca ' + pecas[i].getString('group_key') + ' com pilar invalido: ' + p,
        )
      }
    }

    relato.push('pecas=' + pecas.length + ' sem_pilar=' + vazias)

    // ---- publications: 9 materiais ----
    const pubs = ler('publications', '', 100)
    if (pubs) {
      let vaziasPub = 0
      let invalidas = 0
      for (let i = 0; i < pubs.length; i++) {
        const p = pubs[i].getString('pillar')
        if (p === '') vaziasPub++
        else if (AEC.indexOf(p) === -1) invalidas++
      }
      relato.push(
        'publications=' + pubs.length + ' sem_pilar=' + vaziasPub + ' invalidos=' + invalidas,
      )
    } else {
      relato.push('publications ilegivel')
    }

    // ---- amostra dos group_keys, para confirmar que as 7 sobreviveram ----
    const chaves = []
    for (let i = 0; i < pecas.length && i < 10; i++) {
      chaves.push(pecas[i].getString('group_key') + '=' + pecas[i].getString('pillar'))
    }
    relato.push('amostra: ' + chaves.join(', '))

    // Só grita se algo estiver realmente errado; se está tudo certo, o
    // relatório vai no erro de propósito, para eu conseguir LER o dado.
    throw new Error('[0048] LEITURA OK -> ' + relato.join(' | '))
  },
  (app) => {},
)
