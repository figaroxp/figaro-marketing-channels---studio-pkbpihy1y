// 0062_experiences_source.js
//
// Duas informações diferentes sobre uma experiência, e as duas servem à
// comunicação:
//
//   1) `source`  — DE ONDE ELA VEM. Decide o que dá para prometer na peça.
//   2) `status`  — se está ativa ou inativa HOJE. Esgotou ou expirou → inativa.
//
// ─────────────────────────────────────────────────────────────────────
// 1) ORIGEM  (correção do Daniel, 06/12/2026)
// ─────────────────────────────────────────────────────────────────────
//   "O publish state ativa e inativa não nos ajuda. Ajuda a ser se é uma
//    experiência nativa do Core (tem catálogo dentro do Core), de API de
//    partner ou de afiliado (por exemplo, somos afiliados do Booking,
//    GetYourGuide, Viator, Tiqets, Civitatis e outros)."
//
// Por que isso muda a peça:
//   core        — catálogo nosso: preço e estoque são nossos. Pode falar de
//                 disponibilidade e de escassez real.
//   partner_api — catálogo do partner via API: preço e estoque são dele e
//                 mudam sem aviso → "sujeito a disponibilidade".
//   affiliate   — somos afiliados (Booking, GetYourGuide, Viator, Tiqets,
//                 Civitatis…): o Guest compra NO SITE DELES. A peça leva ao
//                 link do parceiro e nunca promete estoque ou preço fechado.
//
// `partner` continua texto livre com o NOME (Booking, GetYourGuide…). O
// `source` diz a NATUREZA, o `partner` diz QUAL é — assim dá para filtrar
// "todas as de afiliado" sem fechar a lista, que o Daniel descreveu aberta.
//
// ─────────────────────────────────────────────────────────────────────
// 2) STATUS  (correção do próprio Daniel, logo em seguida)
// ─────────────────────────────────────────────────────────────────────
//   "Mas uma coisa tem razão sobre ativa e inativa: se a experiência
//    estiver esgotada ou expirada, vira inativa. Vale a pena sim ter."
//
// Então `status` NÃO é removido. Ele nasceu na 0061 e fica.
// Os dois convivem: uma experiência pode ser `affiliate` e estar `inativa`
// porque o partner esgotou — e isso é exatamente o que a peça precisa saber.
// Com o status, o seletor de Experiência em Ofertas barra a inativa: ninguém
// faz conteúdo para experiência esgotada ou expirada.
//
// ─────────────────────────────────────────────────────────────────────
// ARMADILHA (custou uma aplicação em 06/12)
// ─────────────────────────────────────────────────────────────────────
// `SelectField.values` é PROPRIEDADE (o array), não método. `campo.values()`
// estoura "Not a function: core,partner_api,affiliate" e a migração inteira
// não aplica. Leia `campo.values` direto.

migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('experiences')

    // ───────────────────────────────────────────────────────────────
    // source: core | partner_api | affiliate
    // ───────────────────────────────────────────────────────────────
    if (!col.fields.getByName('source')) {
      col.fields.add(
        new SelectField({
          name: 'source',
          // Valores em inglês (regra do backend); a tela mostra em
          // português via opcoesRotulo no studio-schema.ts.
          values: ['core', 'partner_api', 'affiliate'],
          maxSelect: 1,
        }),
      )
    }

    app.save(col)

    // ───────────────────────────────────────────────────────────────
    // VERIFICAÇÃO — o que não pegou, grita
    // ───────────────────────────────────────────────────────────────
    const depois = app.findCollectionByNameOrId('experiences')
    const problemas = []

    if (!depois.fields.getByName('source')) problemas.push('experiences.source ausente')
    if (!depois.fields.getByName('status')) problemas.push('experiences.status ausente')
    if (!depois.fields.getByName('partner')) problemas.push('experiences.partner ausente')
    if (!depois.fields.getByName('title')) problemas.push('experiences.title ausente')

    const campo = depois.fields.getByName('source')
    if (campo) {
      // propriedade, NÃO método
      const valores = campo.values || []
      const faltando = ['core', 'partner_api', 'affiliate'].filter((v) => valores.indexOf(v) === -1)
      if (faltando.length) {
        problemas.push('valores ausentes em source: ' + faltando.join(','))
      }
    }

    // status tem de continuar aceitando os dois valores que a tela oferece
    const campoStatus = depois.fields.getByName('status')
    if (campoStatus) {
      const valoresStatus = campoStatus.values || []
      const faltandoStatus = ['ativa', 'inativa'].filter((v) => valoresStatus.indexOf(v) === -1)
      if (faltandoStatus.length) {
        problemas.push('status perdeu valores: ' + faltandoStatus.join(','))
      }
    }

    if (problemas.length) {
      throw new Error('[0062] nao aplicado: ' + problemas.join(' | '))
    }

    // read-back: a coleção continua legível depois do campo novo
    try {
      app.findRecordsByFilter('experiences', '', '', 1, 0)
    } catch (e) {
      throw new Error('[0062] experiences ilegivel depois da mudanca: ' + e)
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId('experiences')
    col.fields.removeByName('source')
    app.save(col)
    // `status` nunca é tocado no down: ele é anterior a esta migração.
  },
)
