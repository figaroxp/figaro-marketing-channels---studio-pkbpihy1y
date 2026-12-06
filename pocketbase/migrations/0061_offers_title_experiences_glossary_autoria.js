// 0061_offers_title_experiences_glossary_autoria.js
//
// Três entregas pedidas pelo Daniel em 06/12/2026.
//
// ─────────────────────────────────────────────────────────────────────
// 1) TÍTULO EM OFERTAS  (pedido explícito: "Sim, crie Título de Ofertas")
// ─────────────────────────────────────────────────────────────────────
// A tela de Ofertas pedia `title` desde sempre — campo obrigatório, é a
// coluna principal da lista — e o banco NÃO TINHA esse campo. Resultado
// provado em auditoria: a API aceitava o POST com 200 e DESCARTAVA o valor
// em silêncio. Nenhuma das 16 ofertas tem título porque o campo nunca
// existiu.
//
// ─────────────────────────────────────────────────────────────────────
// 2) EXPERIÊNCIA ≠ OFERTA  (modelo do Daniel, igual ao Core)
// ─────────────────────────────────────────────────────────────────────
// "Experiências e Ofertas, como coisas diferentes e ambos podem ter
//  títulos. Experiência é por exemplo um espetáculo ou hotel; ofertas é
//  qual seção/quarto de qual dia de qual tarifa. Uma oferta é sempre
//  ligada a uma experiência. Mas uma experiência não precisa ter oferta."
//
// Confirmado na documentação do Core (Spec Wizard Teatro Arcimboldi):
//   "Oferta Única ou Variantes: Variantes (12 setores + discounts/upsell)"
//   → a EXPERIÊNCIA é "Peter Pan - O Musical"; as OFERTAS são os 12 setores
//     (Platea Vip €100, Platea A €90, …, Balconata €34.5), cada um com
//     preço, custo de fornecedor e estoque próprios.
//
// Então:
//   `experiences` = o que se vive (espetáculo, hotel, tour, restaurante).
//   `offers`      = a condição comercial de um recorte da experiência
//                   (seção, quarto, data, tarifa), com preço e estoque.
//
// `offers.experience` é relação. Nesta migração fica OPCIONAL de propósito:
// as 16 ofertas que existem são promoções de partner (RateHawk, Civitatis,
// Italo) sem experiência catalogada. Tornar obrigatório agora quebraria
// todas elas. A obrigatoriedade entra quando o catálogo de experiências
// estiver populado — isso é decisão separada, com o Daniel.
//
// ─────────────────────────────────────────────────────────────────────
// 3) AUTORIA NO GLOSSÁRIO  ("precisa de quem criou e atualizou")
// ─────────────────────────────────────────────────────────────────────
// `glossary` não tinha `owner`, e o hook de autoria tentava gravar nele um
// campo inexistente (no-op silencioso). Agora ganha `owner` (quem criou) e
// `updated_by` (quem alterou por último), ambos relação com `users`.
// O hook volta a incluir `glossary`, agora com campo real para gravar.

migrate(
  (app) => {
    // ═════════════════════════════════════════════════════════════════
    // 1. TÍTULO EM OFERTAS
    // ═════════════════════════════════════════════════════════════════
    const colOfertas = app.findCollectionByNameOrId('offers')

    if (!colOfertas.fields.getByName('title')) {
      colOfertas.fields.add(
        new TextField({
          name: 'title',
          // Não é obrigatório NESTA migração: as 16 ofertas existentes não
          // têm título e ficariam inválidas. Passa a obrigatório quando o
          // Daniel preencher a base — decisão dele, não minha.
          required: false,
          max: 0,
        }),
      )
    }

    app.save(colOfertas)

    // ═════════════════════════════════════════════════════════════════
    // 2. COLEÇÃO EXPERIÊNCIAS
    // ═════════════════════════════════════════════════════════════════
    let colExp = null
    try {
      colExp = app.findCollectionByNameOrId('experiences')
    } catch (e) {
      colExp = null
    }

    if (!colExp) {
      colExp = new Collection({
        name: 'experiences',
        type: 'base',
        // autodate explícito: sem created/updated o save estoura nil pointer
        fields: [
          { name: 'title', type: 'text', required: true },
          { name: 'summary', type: 'text' },
          { name: 'slug', type: 'text' },
          { name: 'partner', type: 'text' },
          { name: 'status', type: 'select', maxSelect: 1, values: ['ativa', 'inativa'] },
          { name: 'notes', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        // Regra de idioma: nome de campo e valor de enum em inglês;
        // o que a pessoa lê (rótulo de tela) fica em pt-BR no frontend.
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != ''",
      })

      app.save(colExp)
      // reler: o id definitivo só existe depois do save
      colExp = app.findCollectionByNameOrId('experiences')
    }

    // relações que dependem da coleção já existente
    const colExpAtual = app.findCollectionByNameOrId('experiences')

    if (!colExpAtual.fields.getByName('categories')) {
      colExpAtual.fields.add(
        new RelationField({
          name: 'categories',
          collectionId: app.findCollectionByNameOrId('categories').id,
          maxSelect: 20,
          minSelect: 0,
          cascadeDelete: false,
        }),
      )
    }

    if (!colExpAtual.fields.getByName('owner')) {
      colExpAtual.fields.add(
        new RelationField({
          name: 'owner',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
          minSelect: 0,
          cascadeDelete: false,
        }),
      )
    }

    app.save(colExpAtual)

    // ═════════════════════════════════════════════════════════════════
    // 2b. offers.experience  →  experiences
    // ═════════════════════════════════════════════════════════════════
    const colOfertas2 = app.findCollectionByNameOrId('offers')
    const expId = app.findCollectionByNameOrId('experiences').id

    if (!colOfertas2.fields.getByName('experience')) {
      colOfertas2.fields.add(
        new RelationField({
          name: 'experience',
          collectionId: expId,
          maxSelect: 1,
          minSelect: 0,
          cascadeDelete: false,
        }),
      )
    }

    app.save(colOfertas2)

    // ═════════════════════════════════════════════════════════════════
    // 3. AUTORIA NO GLOSSÁRIO
    // ═════════════════════════════════════════════════════════════════
    const colGloss = app.findCollectionByNameOrId('glossary')

    if (!colGloss.fields.getByName('owner')) {
      colGloss.fields.add(
        new RelationField({
          name: 'owner',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
          minSelect: 0,
          cascadeDelete: false,
        }),
      )
    }

    if (!colGloss.fields.getByName('updated_by')) {
      colGloss.fields.add(
        new RelationField({
          name: 'updated_by',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
          minSelect: 0,
          cascadeDelete: false,
        }),
      )
    }

    app.save(colGloss)

    // ═════════════════════════════════════════════════════════════════
    // VERIFICAÇÃO — o que não pegou, grita
    // ═════════════════════════════════════════════════════════════════
    const problemas = []

    const of = app.findCollectionByNameOrId('offers')
    if (!of.fields.getByName('title')) problemas.push('offers.title ausente')
    if (!of.fields.getByName('experience')) problemas.push('offers.experience ausente')

    const ex = app.findCollectionByNameOrId('experiences')
    if (!ex.fields.getByName('title')) problemas.push('experiences.title ausente')
    if (!ex.fields.getByName('created')) problemas.push('experiences.created ausente')
    if (!ex.fields.getByName('categories')) problemas.push('experiences.categories ausente')

    const gl = app.findCollectionByNameOrId('glossary')
    if (!gl.fields.getByName('owner')) problemas.push('glossary.owner ausente')
    if (!gl.fields.getByName('updated_by')) problemas.push('glossary.updated_by ausente')

    if (problemas.length) {
      throw new Error('[0061] nao aplicado: ' + problemas.join(' | '))
    }

    // read-back: as 16 ofertas continuam legíveis (nenhuma quebrou)
    let ofertas = 0
    try {
      ofertas = app.findRecordsByFilter('offers', '', '', 200, 0).length
    } catch (e) {
      throw new Error('[0061] ofertas ilegiveis depois da mudanca: ' + e)
    }
    if (ofertas < 16) {
      throw new Error('[0061] ofertas encolheram: ' + ofertas + ' (esperado >= 16)')
    }
  },
  (app) => {},
)
