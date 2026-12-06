// 0047_pillar_aec_enum.js
//
// PILAR AEC VIRA ENUM EM TODO O SISTEMA (Daniel, 06/12/2026):
//   "Pilar AEC tem que ser enum em todo o sistema e hoje está campo de
//    preenchimento livre. E lembro que backend é inglês e frontend é
//    português."
//
// ERRADO ANTES: `pillar` era `text` nos dois lugares onde existe
// (`content_pieces` e `publications`). Texto livre faz o mesmo pilar virar
// valores diferentes ("D — Oportunidades selecionadas", "D - Oportunidades",
// "Oportunidades") e quebra filtro, agrupamento e relatório.
//
// AGORA: `select` de 1 valor, com o identificador em INGLÊS (o banco é
// backend). O frontend traduz para o rótulo em português na leitura
// (AEC_ROTULOS em studio-schema.ts).
//
// PILAR AEC é o PAPEL da peça no funil — 5 valores fixos. NÃO se confunde
// com `categories` (taxonomia de 4 níveis, assunto, a mesma do Core, que
// vale para todos os canais). Este campo não é "pilar de canal".
//
// ORDEM IMPORTA: primeiro normaliza o que está gravado, depois restringe o
// campo. Invertido, o enum recusaria as linhas existentes.
//
// A normalização casa pelo PREFIXO da letra (A–E), porque o texto livre varia
// no travessão, no acento e no sufixo. O que não casar com nenhum pilar é
// esvaziado — não se inventa pilar para preencher.
//
// NOTA JSVM: o tipo e os valores de um campo são MÉTODOS do struct Go, não
// propriedades JS. Ler `f.type` devolve a própria função; tem de chamar
// `f.type()`. Foi o que quebrou a primeira versão desta migração.

migrate(
  (app) => {
    const AEC = ['inspiration', 'culture', 'concierge', 'opportunities', 'inside']

    const mapa = [
      ['A', 'inspiration'],
      ['B', 'culture'],
      ['C', 'concierge'],
      ['D', 'opportunities'],
      ['E', 'inside'],
    ]

    const tabelas = ['content_pieces', 'publications']

    const tipoDe = (f) => {
      if (!f) return ''
      try {
        const v = f.type
        return typeof v === 'function' ? String(v()) : String(v)
      } catch (e) {
        return ''
      }
    }

    const valoresDe = (f) => {
      if (!f) return []
      try {
        const v = f.values
        const arr = typeof v === 'function' ? v() : v
        return arr || []
      } catch (e) {
        return []
      }
    }

    // ---------- 1. normaliza os valores existentes ----------
    for (let t = 0; t < tabelas.length; t++) {
      const tabela = tabelas[t]

      for (let m = 0; m < mapa.length; m++) {
        const letra = mapa[m][0]
        const valor = mapa[m][1]
        try {
          app
            .db()
            .newQuery(
              'UPDATE ' +
                tabela +
                " SET pillar = '" +
                valor +
                "' WHERE pillar IS NOT NULL AND pillar <> '' " +
                "AND UPPER(TRIM(pillar)) LIKE '" +
                letra +
                "%'",
            )
            .execute()
        } catch (e) {
          // tabela ausente em base copiada: segue
        }
      }

      // o que sobrou e não é um dos 5 vira vazio (não se inventa pilar)
      try {
        app
          .db()
          .newQuery(
            'UPDATE ' +
              tabela +
              " SET pillar = '' WHERE pillar IS NOT NULL AND pillar <> '' " +
              "AND pillar NOT IN ('inspiration','culture','concierge','opportunities','inside')",
          )
          .execute()
      } catch (e) {
        // idem
      }
    }

    // ---------- 2. troca o tipo do campo: text -> select ----------
    for (let t = 0; t < tabelas.length; t++) {
      const nome = tabelas[t]

      let col = null
      try {
        col = app.findCollectionByNameOrId(nome)
      } catch (e) {
        continue
      }

      const atual = col.fields.getByName('pillar')
      if (!atual) continue

      // já está no formato final: não mexe
      if (tipoDe(atual) === 'select' && valoresDe(atual).join('|') === AEC.join('|')) continue

      col.fields.removeByName('pillar')
      col.fields.add(
        new SelectField({
          name: 'pillar',
          maxSelect: 1,
          values: AEC,
        }),
      )
      app.save(col)
    }

    // ---------- 3. verificação: se não pegou, grita ----------
    const problemas = []
    for (let t = 0; t < tabelas.length; t++) {
      const nome = tabelas[t]
      try {
        const col = app.findCollectionByNameOrId(nome)
        const f = col.fields.getByName('pillar')
        if (!f) {
          problemas.push(nome + ': campo pillar sumiu')
        } else if (tipoDe(f) !== 'select') {
          problemas.push(nome + ': pillar ficou ' + tipoDe(f))
        } else if (valoresDe(f).join('|') !== AEC.join('|')) {
          problemas.push(nome + ': enum com valores errados (' + valoresDe(f).join(',') + ')')
        }
      } catch (e) {
        // coleção ausente é aceitável
      }
    }

    if (problemas.length) {
      throw new Error('[0047] enum nao aplicado: ' + problemas.join(' | '))
    }
  },
  (app) => {},
)
