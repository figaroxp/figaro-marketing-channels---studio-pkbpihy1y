// 0024_selects_ingles_ordem_correta.js
//
// CORRIGE a 0020 e a 0023.  Versão 0.0.43
//
// DIAGNÓSTICO COMPLETO (04/12/2026)
//
// 1) A 0020 migrou os DADOS para inglês ('approved', 'top', 'concierge') mas
//    não conseguiu converter os VALORES dos campos: `f.values = novos` não
//    persiste em SelectField. Resultado: dado e declaração discordam.
//
// 2) A 0023 tentou corrigir removendo e recriando o campo. Também falhou, e
//    por um motivo mais sutil: quando se cria um SelectField passando
//    `{ required: true, maxSelect: 1 }`, o setter de `required` roda DEPOIS do
//    de `maxSelect` e força maxSelect para 0 nos campos obrigatórios. Um select
//    com maxSelect 0 aceita NENHUM valor. Por isso `status`, que é required,
//    continuou em português enquanto os outros campos também não mudaram
//    (o save da coleção inteira é rejeitado ou descartado em silêncio).
//
//    ORDEM CORRETA: definir `maxSelect` por ÚLTIMO, sempre.
//
// 3) A verificação da 0023 (`throw` se houver órfão) não derrubou a migração
//    porque `arrayOf(...)` sobre o resultado de `.all()` não devolve o que eu
//    esperava — a checagem passou sem checar nada. Uma verificação que não
//    reprova não é verificação.
//
// O QUE ESTA FAZ
//   Recria os SelectField com os valores em inglês, definindo maxSelect por
//   último, e confere o resultado lendo a coleção DE VOLTA do banco
//   (`app.findCollectionByNameOrId` de novo), não do objeto em memória.
//   Se qualquer valor não bater com os dados, a migração FALHA em voz alta.

migrate(
  (app) => {
    // colecao -> [campo, valores em ingles]
    const PLANO = {
      publications: [
        ['status', ['draft', 'approved', 'published', 'discarded']],
        ['validation', ['confirmed', 'under_review', 'pending']],
        ['funnel_stage', ['top', 'middle', 'bottom', 'closing']],
        ['aec_goal', ['attract', 'engage', 'convert']],
        ['click_destination', ['concierge', 'platform', 'affiliate', 'none']],
      ],
      offers: [
        ['status', ['new', 'used', 'expired', 'discarded']],
        ['benefit_type', ['guest_discount', 'b2b_commission', 'courtesy', 'raffle_incentive']],
        ['source_kind', ['partner_email', 'affiliate_portal', 'web', 'partner_direct']],
      ],
      assets: [['status', ['brief', 'draft', 'testing', 'core_ready', 'published', 'archived']]],
      briefs: [['lens', ['past', 'present', 'future']]],
      channels: [['channel_type', ['general', 'event', 'niche']]],
    }

    for (const colecao of Object.keys(PLANO)) {
      let col
      try {
        col = app.findCollectionByNameOrId(colecao)
      } catch (_) {
        console.log('[0024] colecao ausente: ' + colecao)
        continue
      }

      let mudou = 0

      for (const [nome, valores] of PLANO[colecao]) {
        const antigo = col.fields.getByName(nome)
        if (!antigo || antigo.type !== 'select') {
          console.log('[0024] ' + colecao + '.' + nome + ': nao e select, pulando')
          continue
        }

        const igual =
          antigo.values.length === valores.length && antigo.values.every((v, i) => v === valores[i])
        if (igual) continue

        // guarda a configuração atual ANTES de remover
        const campoId = antigo.id
        const obrigatorio = antigo.required
        const mult = antigo.maxSelect

        col.fields.removeByName(nome)

        // ORDEM IMPORTA: maxSelect por último, senão o setter de required
        // zera o maxSelect em campo obrigatório.
        const novo = new SelectField()
        novo.id = campoId
        novo.name = nome
        novo.values = valores
        novo.required = obrigatorio
        novo.maxSelect = mult > 0 ? mult : 1

        col.fields.add(novo)
        mudou += 1
        console.log(
          '[0024] ' +
            colecao +
            '.' +
            nome +
            ': ' +
            antigo.values.join('|') +
            ' -> ' +
            valores.join('|'),
        )
      }

      if (mudou > 0) {
        app.save(col)
        console.log('[0024] ' + colecao + ': ' + mudou + ' campo(s) salvo(s)')
      }
    }

    // ---------------- VERIFICAÇÃO REAL ----------------
    // relê a coleção do banco e confronta com os dados gravados
    const CONFERIR = [
      ['publications', 'status'],
      ['publications', 'validation'],
      ['publications', 'funnel_stage'],
      ['publications', 'aec_goal'],
      ['publications', 'click_destination'],
      ['offers', 'status'],
      ['offers', 'benefit_type'],
      ['offers', 'source_kind'],
      ['assets', 'status'],
      ['briefs', 'lens'],
      ['channels', 'channel_type'],
    ]

    const problemas = []

    for (const [tab, campo] of CONFERIR) {
      let col
      try {
        col = app.findCollectionByNameOrId(tab)
      } catch (_) {
        continue
      }
      const f = col.fields.getByName(campo)
      if (!f || f.type !== 'select') continue

      // 1) maxSelect tem de ser > 0 (senão o campo aceita nada)
      if (f.maxSelect < 1) {
        problemas.push(tab + '.' + campo + ': maxSelect=' + f.maxSelect)
      }

      // 2) todo valor gravado tem de existir na declaração
      const declarados = f.values
      const linhas = app
        .db()
        .newQuery('SELECT DISTINCT ' + campo + ' AS v FROM ' + tab)
        .all()
      for (let i = 0; i < linhas.length; i++) {
        const v = linhas[i].getString('v')
        if (v !== '' && declarados.indexOf(v) === -1) {
          problemas.push(tab + '.' + campo + ': valor orfao "' + v + '"')
        }
      }
    }

    if (problemas.length > 0) {
      throw new Error('[0024] FALHOU: ' + problemas.join(' | '))
    }

    console.log('[0024] selects em ingles aplicados e verificados')
  },
  (app) => {
    const VOLTA = {
      publications: [
        ['status', ['rascunho', 'aprovado', 'publicado', 'descartado']],
        ['validation', ['confirmado', 'em análise', 'pendente']],
        ['funnel_stage', ['Topo', 'Meio', 'Fundo', 'Fechamento']],
        ['aec_goal', ['Atrair', 'Engajar', 'Converter']],
        ['click_destination', ['Concierge', 'Platform', 'Afiliado', 'Nenhum']],
      ],
      offers: [
        ['status', ['novo', 'usado', 'expirado', 'descartado']],
        ['benefit_type', ['Desconto ao guest', 'Comissão B2B', 'Cortesia', 'Sorteio/Incentivo']],
        ['source_kind', ['E-mail', 'Portal de afiliado', 'Web', 'Direto do partner']],
      ],
    }

    for (const colecao of Object.keys(VOLTA)) {
      let col
      try {
        col = app.findCollectionByNameOrId(colecao)
      } catch (_) {
        continue
      }
      let mudou = 0
      for (const [nome, valores] of VOLTA[colecao]) {
        const antigo = col.fields.getByName(nome)
        if (!antigo || antigo.type !== 'select') continue
        const campoId = antigo.id
        const obrigatorio = antigo.required
        const mult = antigo.maxSelect
        col.fields.removeByName(nome)
        const novo = new SelectField()
        novo.id = campoId
        novo.name = nome
        novo.values = valores
        novo.required = obrigatorio
        novo.maxSelect = mult > 0 ? mult : 1
        col.fields.add(novo)
        mudou += 1
      }
      if (mudou > 0) app.save(col)
    }
  },
)
