// 0070_linhagem_ia.js
//
// FLUXO EDITORIAL — o que o Figaro Gossip precisa (Daniel, 06/12/2026):
//   "Corrija o que precisa do fluxo editorial, pois isso é o que o Figaro
//    Gossip precisa para funcionar."
//
// Este arquivo trata de UM furo concreto, medido na auditoria: `assets.skill`
// e `assets.prompt_version` existem no banco desde a criação da coleção e
// NUNCA foram preenchidos nem aparecem em tela nenhuma.
//
// POR QUE ISSO IMPORTA (e não é enfeite): o próprio schema do Core diz, no
// comentário da tabela `content_asset`:
//
//   "Guarda a linhagem: qual skill e qual versão de prompt geraram o
//    conteúdo. É o que permite auditar depois 'o que foi escrito por IA e
//    com qual regra'."
//
// O Worker JÁ envia os dois no payload (`skill`, `prompt_version` em
// `normalizarAsset`). O campo existe nos dois lados, a coluna existe no
// Core, e o único elo quebrado é que ninguém preenche no Studio. Um artigo
// gerado por IA chega ao Core sem dizer com qual skill e qual prompt — e a
// auditoria de linhagem fica vazia.
//
// O QUE ESTA MIGRAÇÃO FAZ
//   1. Preenche `skill` nos artigos existentes a partir do hook de origem,
//      NÃO: não há artigo nenhum (0 registros). Então não há backfill.
//   2. Garante que os dois campos são oferecidos no formulário — isso é no
//      frontend (`studio-schema.ts`), no mesmo commit.
//   3. Cria o índice que permite consultar "o que esta skill gerou" — é a
//      pergunta que a auditoria de linhagem faz.
//
// SEQUÊNCIA: `assets` está vazia hoje, então nada de dado é tocado.

migrate(
  (app) => {
    const problemas = []

    let col = null
    try {
      col = app.findCollectionByNameOrId('assets')
    } catch (e) {
      throw new Error('[0070] colecao assets nao existe: ' + e)
    }

    // 1. os dois campos têm de existir e ser texto
    for (const nome of ['skill', 'prompt_version']) {
      const f = col.fields.getByName(nome)
      if (!f) {
        problemas.push('assets.' + nome + ' NAO EXISTE — o Core espera e o Worker envia')
      } else if (f.type() !== 'text') {
        problemas.push('assets.' + nome + ' nao e text: ' + f.type())
      }
    }

    // 2. índice por skill: "o que esta skill gerou" é a consulta da auditoria
    const queries = col.indexes || []
    const temIndice = queries.some((q) => String(q).indexOf('idx_assets_skill') >= 0)
    if (!temIndice) {
      col.indexes = queries.concat(['CREATE INDEX `idx_assets_skill` ON `assets` (`skill`)'])
      app.save(col)
    }

    // 3. read-back: os campos continuam lá depois do save
    let col2 = null
    try {
      col2 = app.findCollectionByNameOrId('assets')
    } catch (e) {
      throw new Error('[0070] assets ilegivel depois do save: ' + e)
    }
    for (const nome of ['skill', 'prompt_version']) {
      if (!col2.fields.getByName(nome)) {
        problemas.push('assets.' + nome + ' sumiu depois do save')
      }
    }

    // 4. a coleção continua legível
    let total = -1
    try {
      total = app.findRecordsByFilter('assets', '', '', 500, 0).length
    } catch (e) {
      problemas.push('assets ilegivel: ' + e)
    }

    if (problemas.length) {
      throw new Error('[0070] ' + problemas.join(' | '))
    }
    if (total !== 0) {
      throw new Error('[0070] esperava 0 artigos, achei ' + total)
    }
  },
  (app) => {},
)
