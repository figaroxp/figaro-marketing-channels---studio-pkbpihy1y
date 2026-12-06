// 0046_encerra_diagnostico_e_remove_gossip_pillar.js
//
// Fecha o ciclo de 06/12/2026 em duas frentes.
//
// 1) REMOVE A CONTA DE SERVIÇO do diagnóstico. Ela existiu só para eu falar
//    com a API autenticado e provar que as 7 peças estão lá. Provado, sai.
//
// 2) REMOVE O CAMPO `gossip_pillar` DAS COLEÇÕES QUE AINDA O TINHAM.
//    Correção de conceito do Daniel (06/12): "o que tem ali são as macro
//    categorias de experiências da Figaro XP, que é igual para todos os
//    canais, não só para Gossip. Não deveria ter um Pilar Gossip, mas a qual
//    macrocategoria, categoria, subcategoria e segmento (são 4 níveis) que
//    aquele conteúdo pertence — e isso é geral para todos os canais."
//
//    A 0041 já tirou de `content_pieces`. Ficou em `publications` (módulo
//    Materiais) e em `briefs`. Aqui saem das duas.
//
//    Os valores gravados eram inferidos (TRAVEL/TOURISM), nunca confirmados,
//    e a classificação de assunto passa a ser só a taxonomia (`categories`,
//    relação com os 711 nós) — que é a mesma do Core.
//
// Idempotente: cada passo confere antes de agir e não falha se já foi feito.

migrate(
  (app) => {
    // ---------- 1. conta de diagnóstico ----------
    try {
      const diag = app.findAuthRecordByEmail('_pb_users_auth_', 'diag.navegador@figaro.invalid')
      app.delete(diag)
    } catch (e) {
      // não existe: nada a fazer
    }

    // ---------- 2. gossip_pillar nas coleções restantes ----------
    const alvos = ['publications', 'briefs']
    const removidos = []
    const semCampo = []

    for (let i = 0; i < alvos.length; i++) {
      const nome = alvos[i]

      let col = null
      try {
        col = app.findCollectionByNameOrId(nome)
      } catch (e) {
        continue // coleção não existe nesta base
      }

      if (!col.fields.getByName('gossip_pillar')) {
        semCampo.push(nome)
        continue
      }

      col.fields.removeByName('gossip_pillar')
      app.save(col)
      removidos.push(nome)
    }

    // Não há o que relatar por console (log de migração não chega), mas se
    // uma coleção que deveria existir ficou sem a remoção, é sinal de erro.
    for (let i = 0; i < alvos.length; i++) {
      try {
        const col = app.findCollectionByNameOrId(alvos[i])
        if (col.fields.getByName('gossip_pillar')) {
          throw new Error('[0046] gossip_pillar continua em ' + alvos[i])
        }
      } catch (e) {
        if (String(e).indexOf('[0046]') === 0) throw e
      }
    }
  },
  (app) => {},
)
