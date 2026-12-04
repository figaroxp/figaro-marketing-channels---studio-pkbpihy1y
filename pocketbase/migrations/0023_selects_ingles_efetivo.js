// 0023_selects_ingles_efetivo.js
//
// CORRIGE a migração 0020.
//
// O QUE ACONTECEU
//   A 0020 tinha dois trabalhos: (A) migrar os DADOS de select para inglês e
//   (B) converter os VALORES declarados nos campos de select.
//   O (A) funcionou — as linhas hoje guardam 'approved', 'top', 'concierge',
//   'guest_discount'.
//   O (B) NÃO funcionou: ela fazia `f.values = novos; app.save(col)`.
//   No PocketBase, atribuir a `f.values` de um SelectField em memória e salvar
//   a coleção NÃO persiste — a armadilha já documentada no MIGRACOES.md.
//   É obrigatório remover o campo e adicionar um SelectField NOVO.
//
// CONSEQUÊNCIA ATUAL (bug real, verificado 04/12)
//   Todo registro de `publications` e `offers` está com valor que a declaração
//   do campo não aceita. Qualquer UPDATE nesses registros devolve 400
//   "validation_invalid_value" — inclusive a aprovação de um post no Studio.
//   Ou seja: sem esta migração, o Studio não consegue nem mudar o status de um
//   material, e o hook de sync nunca dispara.
//
// O QUE ESTA MIGRAÇÃO FAZ
//   Substitui os SelectField por campos novos, com os valores em inglês, para
//   casar com os dados que já estão gravados. Nenhuma linha é tocada.
//   Direção escolhida: inglês, porque (1) os dados já estão em inglês,
//   (2) é a regra geral do Daniel para backend/database.
//
//   `decisions` fica de fora de propósito: seus dados estão em português
//   ('ativa') e o `topic` é vocabulário de negócio. Converter exigiria migrar
//   dado também — assunto separado, não bloqueia o sync.
//
// Rollback: ao fim do arquivo.

migrate(
  (app) => {
    // colecao -> campo -> { id do campo, valores, maxSelect }
    const CAMPOS = {
      publications: {
        status: {
          id: 'select2063623452',
          values: ['draft', 'approved', 'published', 'discarded'],
        },
        validation: {
          id: 'select508453994',
          values: ['confirmed', 'under_review', 'pending'],
        },
        funnel_stage: {
          id: 'select2965580499',
          values: ['top', 'middle', 'bottom', 'closing'],
        },
        aec_goal: {
          id: 'select536724290',
          values: ['attract', 'engage', 'convert'],
        },
        click_destination: {
          id: 'select2165537082',
          values: ['concierge', 'platform', 'affiliate', 'none'],
        },
      },
      offers: {
        status: {
          id: 'select2063623452',
          values: ['new', 'used', 'expired', 'discarded'],
        },
        benefit_type: {
          id: 'select515303030',
          values: ['guest_discount', 'b2b_commission', 'courtesy', 'raffle_incentive'],
        },
        source_kind: {
          id: 'select3947710632',
          values: ['partner_email', 'affiliate_portal', 'web', 'partner_direct'],
        },
      },
      // as coleções abaixo estão vazias (0 registros em 04/12): converter é
      // seguro e fecha a regra de idioma
      assets: {
        status: {
          id: 'select2063623452',
          values: ['brief', 'draft', 'testing', 'core_ready', 'published', 'archived'],
        },
      },
      briefs: {
        lens: { id: 'select2732238191', values: ['past', 'present', 'future'] },
      },
      variants: {},
      channels: {
        channel_type: {
          id: 'select1882004807',
          values: ['general', 'event', 'niche'],
        },
      },
    }

    // briefs.status tem id próprio; declarado aqui para não errar o id
    const BRIEFS_STATUS_ID = 'select2063623452'

    for (const colecao of Object.keys(CAMPOS)) {
      let col
      try {
        col = app.findCollectionByNameOrId(colecao)
      } catch (_) {
        console.log('[0023] colecao ausente, pulando: ' + colecao)
        continue
      }

      const mapa = CAMPOS[colecao]
      const nomes = Object.keys(mapa)
      if (colecao === 'briefs') nomes.push('status')

      let mudou = 0

      for (const nome of nomes) {
        const def =
          nome === 'status' && colecao === 'briefs'
            ? {
                id: BRIEFS_STATUS_ID,
                values: ['suggested', 'approved', 'testing', 'core_approved', 'discarded'],
              }
            : mapa[nome]

        if (!def || !def.values || def.values.length === 0) continue

        const antigo = col.fields.getByName(nome)
        if (!antigo || antigo.type !== 'select') {
          console.log('[0023] ' + colecao + '.' + nome + ': nao e select, pulando')
          continue
        }

        // idempotente: se já está exatamente como deveria, não mexe
        const igual =
          antigo.values.length === def.values.length &&
          antigo.values.every((v, i) => v === def.values[i])
        if (igual) continue

        // A ARMADILHA: tem de remover e recriar com o MESMO id
        const maxSelect = antigo.maxSelect
        col.fields.removeByName(nome)
        col.fields.add(
          new SelectField({
            id: def.id,
            name: nome,
            values: def.values,
            maxSelect: maxSelect,
            required: antigo.required,
          }),
        )
        mudou += 1
        console.log(
          '[0023] ' +
            colecao +
            '.' +
            nome +
            ': ' +
            antigo.values.join(',') +
            ' -> ' +
            def.values.join(','),
        )
      }

      if (mudou > 0) {
        app.save(col)
        console.log('[0023] ' + colecao + ': ' + mudou + ' campo(s) convertido(s)')
      }
    }

    // ---------------- verificação: nenhum órfão ----------------
    // conta registros cujo valor de select não existe na declaração
    const CHECAGEM = [
      ['publications', 'status'],
      ['publications', 'validation'],
      ['publications', 'funnel_stage'],
      ['publications', 'aec_goal'],
      ['publications', 'click_destination'],
      ['offers', 'status'],
      ['offers', 'benefit_type'],
      ['offers', 'source_kind'],
    ]

    for (const [tab, campo] of CHECAGEM) {
      let col
      try {
        col = app.findCollectionByNameOrId(tab)
      } catch (_) {
        continue
      }
      const f = col.fields.getByName(campo)
      if (!f || f.type !== 'select') continue

      let orfaos = 0
      try {
        const rows = arrayOf(
          app
            .db()
            .newQuery(
              'SELECT DISTINCT ' + campo + ' AS v FROM ' + tab + ' WHERE ' + campo + " != ''",
            )
            .all(),
        )
        for (const r of rows) {
          const v = r.getString('v')
          if (v !== '' && f.values.indexOf(v) === -1) {
            orfaos += 1
            console.warn('[0023] ORFAO ' + tab + '.' + campo + ' = ' + v)
          }
        }
      } catch (err) {
        console.warn('[0023] checagem falhou em ' + tab + '.' + campo + ': ' + err)
      }
      if (orfaos > 0) {
        throw new Error(
          '[0023] ' + orfaos + ' valor(es) fora da declaracao em ' + tab + '.' + campo,
        )
      }
    }

    console.log('[0023] selects em ingles aplicados e verificados')
  },
  (app) => {
    // rollback: devolve as declaracoes em portugues.
    // ATENÇÃO: se os dados seguirem em inglês, os registros voltam a ficar
    // inválidos para edição. O rollback só faz sentido junto com o da 0020.
    const VOLTA = {
      publications: {
        status: ['rascunho', 'aprovado', 'publicado', 'descartado'],
        validation: ['confirmado', 'em análise', 'pendente'],
        funnel_stage: ['Topo', 'Meio', 'Fundo', 'Fechamento'],
        aec_goal: ['Atrair', 'Engajar', 'Converter'],
        click_destination: ['Concierge', 'Platform', 'Afiliado', 'Nenhum'],
      },
      offers: {
        status: ['novo', 'usado', 'expirado', 'descartado'],
        benefit_type: ['Desconto ao guest', 'Comissão B2B', 'Cortesia', 'Sorteio/Incentivo'],
        source_kind: ['E-mail', 'Portal de afiliado', 'Web', 'Direto do partner'],
      },
    }

    for (const colecao of Object.keys(VOLTA)) {
      let col
      try {
        col = app.findCollectionByNameOrId(colecao)
      } catch (_) {
        continue
      }
      const mapa = VOLTA[colecao]
      for (const nome of Object.keys(mapa)) {
        const antigo = col.fields.getByName(nome)
        if (!antigo || antigo.type !== 'select') continue
        const maxSelect = antigo.maxSelect
        const id = antigo.id
        const required = antigo.required
        col.fields.removeByName(nome)
        col.fields.add(
          new SelectField({
            id: id,
            name: nome,
            values: mapa[nome],
            maxSelect: maxSelect,
            required: required,
          }),
        )
      }
      app.save(col)
    }
  },
)
