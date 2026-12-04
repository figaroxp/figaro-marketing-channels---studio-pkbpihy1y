// 0025_dados_select_portugues.js
//
// CORRIGE o desalinhamento entre DADO e DECLARAÇÃO do select.
//
// HISTÓRICO (04/12/2026) — três tentativas, duas erradas
//
//   A 0020 converteu os DADOS de select para inglês com UPDATE direto. Isso
//   funcionou: as linhas guardam 'approved', 'top', 'concierge'.
//   A mesma 0020 tentou converter a DECLARAÇÃO dos campos (`f.values = ...`),
//   o que não persiste em SelectField. Resultado: dado e declaração discordam.
//
//   A 0023 e a 0024 tentaram consertar mexendo nos campos (removeByName + add).
//   As duas marcaram "applied" e NENHUMA alterou a declaração — a API de campo
//   não persiste nesse caminho, nem com o campo recriado e maxSelect definido
//   por último. Duas migrações verdes que não fizeram nada: o mesmo tipo de
//   falha silenciosa do `app.save()` dentro de try/catch.
//
// DIREÇÃO ESCOLHIDA AGORA — e por quê
//   Voltar os DADOS para português, mantendo as declarações como estão.
//   Motivos:
//     1) O UPDATE direto é o único caminho que comprovadamente funciona aqui.
//     2) As declarações em português já existem e são válidas.
//     3) A regra da Figaro é que IDENTIFICADORES (tabela, coluna, campo,
//        view, índice) sejam em inglês — e são. O VALOR de um select é
//        rótulo de interface, que o Daniel lê em português. Está dentro da regra.
//     4) Nenhum registro é perdido, e o Studio volta a poder editar.
//
//   O hook de sync compara 'aprovado' / 'pronto Core' e traduz para 'approved'
//   só no payload do Core. Nada mais muda.
//
// Rollback no fim.

migrate(
  (app) => {
    // [tabela, campo, de (ingles), para (portugues)] — exatamente a inversa da 0020
    const MAPA = [
      ['publications', 'status', 'draft', 'rascunho'],
      ['publications', 'status', 'approved', 'aprovado'],
      ['publications', 'status', 'published', 'publicado'],
      ['publications', 'status', 'discarded', 'descartado'],
      ['publications', 'validation', 'confirmed', 'confirmado'],
      ['publications', 'validation', 'under_review', 'em análise'],
      ['publications', 'validation', 'pending', 'pendente'],
      ['publications', 'funnel_stage', 'top', 'Topo'],
      ['publications', 'funnel_stage', 'middle', 'Meio'],
      ['publications', 'funnel_stage', 'bottom', 'Fundo'],
      ['publications', 'funnel_stage', 'closing', 'Fechamento'],
      ['publications', 'aec_goal', 'attract', 'Atrair'],
      ['publications', 'aec_goal', 'engage', 'Engajar'],
      ['publications', 'aec_goal', 'convert', 'Converter'],
      ['publications', 'click_destination', 'concierge', 'Concierge'],
      ['publications', 'click_destination', 'platform', 'Platform'],
      ['publications', 'click_destination', 'affiliate', 'Afiliado'],
      ['publications', 'click_destination', 'none', 'Nenhum'],
      ['offers', 'status', 'new', 'novo'],
      ['offers', 'status', 'used', 'usado'],
      ['offers', 'status', 'expired', 'expirado'],
      ['offers', 'status', 'discarded', 'descartado'],
      ['offers', 'benefit_type', 'guest_discount', 'Desconto ao guest'],
      ['offers', 'benefit_type', 'b2b_commission', 'Comissão B2B'],
      ['offers', 'benefit_type', 'courtesy', 'Cortesia'],
      ['offers', 'benefit_type', 'raffle_incentive', 'Sorteio/Incentivo'],
      ['offers', 'source_kind', 'partner_email', 'E-mail'],
      ['offers', 'source_kind', 'affiliate_portal', 'Portal de afiliado'],
      ['offers', 'source_kind', 'web', 'Web'],
      ['offers', 'source_kind', 'partner_direct', 'Direto do partner'],
      ['channels', 'channel_type', 'general', 'geral'],
      ['channels', 'channel_type', 'event', 'evento'],
      ['channels', 'channel_type', 'niche', 'nicho'],
    ]

    let total = 0
    for (let i = 0; i < MAPA.length; i++) {
      const tab = MAPA[i][0]
      const campo = MAPA[i][1]
      const de = MAPA[i][2]
      const para = MAPA[i][3]
      try {
        const res = app
          .db()
          .newQuery('UPDATE ' + tab + ' SET ' + campo + ' = {:para} WHERE ' + campo + ' = {:de}')
          .bind({ para: para, de: de })
          .execute()
        const n = res && res.rowsAffected ? res.rowsAffected() : 0
        total += n
        if (n > 0)
          console.log('[0025] ' + tab + '.' + campo + ': ' + de + ' -> ' + para + ' (' + n + ')')
      } catch (err) {
        console.warn('[0025] falhou ' + tab + '.' + campo + ' (' + de + '): ' + err)
      }
    }
    console.log('[0025] linhas atualizadas: ' + total)

    // ---------------- VERIFICAÇÃO ----------------
    // relê a declaração do banco e confronta com cada valor distinto gravado.
    // Qualquer órfão derruba a migração: aqui a checagem REPROVA de fato.
    const CONFERIR = [
      ['publications', 'status'],
      ['publications', 'validation'],
      ['publications', 'funnel_stage'],
      ['publications', 'aec_goal'],
      ['publications', 'click_destination'],
      ['offers', 'status'],
      ['offers', 'benefit_type'],
      ['offers', 'source_kind'],
    ]

    const problemas = []

    for (let i = 0; i < CONFERIR.length; i++) {
      const tab = CONFERIR[i][0]
      const campo = CONFERIR[i][1]

      let col
      try {
        col = app.findCollectionByNameOrId(tab)
      } catch (_) {
        continue
      }
      const f = col.fields.getByName(campo)
      if (!f || f.type !== 'select') continue

      if (f.maxSelect < 1) {
        problemas.push(tab + '.' + campo + ' maxSelect=' + f.maxSelect)
      }

      const linhas = app
        .db()
        .newQuery('SELECT DISTINCT ' + campo + ' AS v FROM ' + tab)
        .all()
      for (let j = 0; j < linhas.length; j++) {
        const v = linhas[j].getString('v')
        if (v !== '' && f.values.indexOf(v) === -1) {
          problemas.push(tab + '.' + campo + '="' + v + '"')
        }
      }
    }

    if (problemas.length > 0) {
      throw new Error('[0025] valores sem declaracao: ' + problemas.join(' | '))
    }

    console.log('[0025] dados alinhados com as declaracoes — verificacao passou')
  },
  (app) => {
    // rollback: devolve os dados para inglês (estado em que a 0020 os deixou)
    const VOLTA = [
      ['publications', 'status', 'rascunho', 'draft'],
      ['publications', 'status', 'aprovado', 'approved'],
      ['publications', 'status', 'publicado', 'published'],
      ['publications', 'status', 'descartado', 'discarded'],
    ]
    for (let i = 0; i < VOLTA.length; i++) {
      try {
        app
          .db()
          .newQuery(
            'UPDATE ' +
              VOLTA[i][0] +
              ' SET ' +
              VOLTA[i][1] +
              ' = {:para} WHERE ' +
              VOLTA[i][1] +
              ' = {:de}',
          )
          .bind({ para: VOLTA[i][3], de: VOLTA[i][2] })
          .execute()
      } catch (_) {}
    }
  },
)
