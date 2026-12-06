// 0060_diag_getstring_campo_inexistente.js
//
// VERIFICAÇÃO DE FRANKENSTEIN — o hook `sync_supabase.pb.js` ainda tem
// `e.record.getString('gossip_pillar')` como fallback de `pillar`, mas o
// campo `gossip_pillar` foi REMOVIDO de `publications` pela migração 0046.
//
// Se `getString` num campo inexistente LANÇA em vez de devolver '', então o
// commit para o Core estoura e a publicação nunca sincroniza — um defeito
// que só apareceria no primeiro post aprovado depois de hoje.
//
// Este teste chama getString('gossip_pillar') num registro real e relata o
// que acontece. O relatório vem por throw (único canal de dado de migração).

migrate(
  (app) => {
    const pubs = app.findRecordsByFilter('publications', '', '-created', 1, 0)
    if (!pubs.length) {
      throw new Error('[0060] sem publicacao para testar')
    }

    const r = pubs[0]
    let resultado = ''

    try {
      const v = r.getString('gossip_pillar')
      resultado = 'NAO LANCA -> devolveu ' + JSON.stringify(v)
    } catch (e) {
      resultado = 'LANCA -> ' + String(e)
    }

    let tamPillar = ''
    try {
      tamPillar = '| pillar atual = ' + JSON.stringify(r.getString('pillar'))
    } catch (e) {
      tamPillar = '| pillar tambem falhou'
    }

    throw new Error('[0060] getString(gossip_pillar): ' + resultado + ' ' + tamPillar)
  },
  (app) => {},
)
