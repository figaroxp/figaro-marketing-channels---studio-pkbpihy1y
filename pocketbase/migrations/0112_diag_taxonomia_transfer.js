// 0112_diag_taxonomia_transfer.js
// Leitura pura: mostra o ramo de transporte/transfer na taxonomia e quantos
// nós existem por nível. `throw` aqui é CORRETO porque não grava nada — só
// relata (migração que lança desfaz a transação, e não há o que desfazer).
// Sem conta de diagnóstico: só leitura.

migrate(
  (app) => {
    const out = { niveis: {}, transfer: [] }

    // contagem por nível
    for (const nivel of ['macro', 'category', 'subcategory', 'segment']) {
      try {
        out.niveis[nivel] = app.findRecordsByFilter(
          'categories',
          "level = '" + nivel + "'",
          '',
          3000,
          0,
        ).length
      } catch (e) {
        out.niveis[nivel] = 'erro: ' + e
      }
    }

    // ramo de transfer: procura por slug/label
    let todos = []
    try {
      todos = app.findRecordsByFilter('categories', '', 'level,sort_order', 3000, 0)
    } catch (e) {
      todos = []
    }
    const porId = {}
    for (const c of todos) porId[c.id] = c

    const caminho = (c) => {
      const partes = []
      let atual = c
      let guarda = 0
      while (atual && guarda < 8) {
        partes.unshift((atual.getString('label_pt') || '?') + ' [' + atual.getString('level') + ']')
        const pai = atual.getString('parent')
        atual = pai ? porId[pai] : null
        guarda++
      }
      return partes.join(' > ')
    }

    for (const c of todos) {
      const h = (
        c.getString('slug') +
        ' ' +
        c.getString('label_pt') +
        ' ' +
        c.getString('label_en')
      ).toLowerCase()
      if (h.indexOf('transfer') >= 0) {
        out.transfer.push(caminho(c) + '  |slug: ' + c.getString('slug'))
      }
    }

    // e o ramo de transporte inteiro, um nível abaixo do macro
    const transporte = []
    for (const c of todos) {
      const h = (
        c.getString('slug') +
        ' ' +
        c.getString('label_en') +
        ' ' +
        c.getString('label_pt')
      ).toLowerCase()
      if (h.indexOf('transport') >= 0 && c.getString('level') !== 'segment') {
        transporte.push(caminho(c))
      }
    }
    out.transporte = transporte.slice(0, 25)

    throw new Error('[0112] ' + JSON.stringify(out, null, 1))
  },
  (app) => {},
)
