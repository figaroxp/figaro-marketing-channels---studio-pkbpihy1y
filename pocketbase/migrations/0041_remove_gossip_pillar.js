// 0041_remove_gossip_pillar.js
//
// CORREÇÃO DE CONCEITO (Daniel, 06/12/2026):
//
//   "Pilar Gossip está errado como conceito. O que tem ali são as macro
//    categorias de experiências da Figaro XP, que é igual para todos os
//    canais, não só para Gossip. Não deveria ter um Pilar Gossip, mas a qual
//    macrocategoria, categoria, subcategoria e segmento (são 4 níveis) que
//    aquele conteúdo pertence — e isso é geral para todos os canais."
//
// Ou seja: a classificação de assunto de uma peça é a TAXONOMIA (a coleção
// `categories`, 711 nós, 4 níveis: macro → category → subcategory →
// segment), que é a mesma do Core e vale para WhatsApp, Gossip, Instagram,
// e-mail — todos os canais. O campo `gossip_pillar` era uma lista fixa de 6
// valores que só fazia sentido dentro de uma linha editorial, e por isso
// nunca ia servir de classificação geral.
//
// EIXOS QUE FICAM, e que não se confundem:
//   `pillar`     -> pilar EDITORIAL do método AEC (A Inspiração … E Figaro
//                   por dentro). Diz o PAPEL da peça no funil.
//   `categories` -> a TAXONOMIA de 4 níveis. Diz o ASSUNTO da peça.
// São ortogonais: uma peça é "D — Oportunidades" E
// "tourism-leisure > hospitality > boutique-hotel".
//
// Esta migração APAGA o campo `gossip_pillar` de `content_pieces`.
// Os valores que estavam nele eram inferidos (TRAVEL/TOURISM), nunca
// confirmados por ninguém — não há informação a preservar.
//
// NÃO mexe em `publications` nem em `briefs`: eles ainda têm o campo, e a
// limpeza lá é outra decisão, a ser tomada com o Daniel (a coleção
// `publications` será aposentada na parte 2).

migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('content_pieces')

    if (!col.fields.getByName('gossip_pillar')) {
      console.log('[0041] gossip_pillar já não existe')
      return
    }

    col.fields.removeByName('gossip_pillar')
    app.save(col)
    console.log('[0041] campo gossip_pillar removido de content_pieces')

    // read-back: confirma que saiu e que o resto ficou
    const fim = app.findCollectionByNameOrId('content_pieces')
    const nomes = []
    for (const f of fim.fields) nomes.push(f.name)
    console.log('[0041] campos finais: ' + nomes.join(', '))

    if (fim.fields.getByName('gossip_pillar')) {
      throw new Error('[0041] gossip_pillar continua na colecao')
    }
    for (const obrigatorio of ['title', 'group_key', 'pillar', 'categories', 'owner']) {
      if (!fim.fields.getByName(obrigatorio)) {
        throw new Error('[0041] campo essencial sumiu: ' + obrigatorio)
      }
    }
  },
  (app) => {
    // down: devolve o campo, vazio (os valores eram inferidos)
    const col = app.findCollectionByNameOrId('content_pieces')
    if (!col.fields.getByName('gossip_pillar')) {
      col.fields.add(
        new SelectField({
          name: 'gossip_pillar',
          maxSelect: 1,
          values: ['LIVE', 'NIGHTLIFE', 'TOURISM', 'TRAVEL', 'GASTRONOMY', 'BOTTEGA 15'],
        }),
      )
      app.save(col)
    }
  },
)
