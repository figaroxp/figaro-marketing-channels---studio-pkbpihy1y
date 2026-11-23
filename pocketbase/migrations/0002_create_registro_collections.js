migrate(
  (app) => {
    // ---------------------------------------------------------------
    // 1) canais — os canais de WhatsApp e o canal próprio de evento
    // ---------------------------------------------------------------
    const canais = new Collection({
      name: 'canais',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        {
          name: 'nome',
          type: 'select',
          required: true,
          values: ['PT', 'EN', 'IT', 'MEDNESP', 'Outro'],
          maxSelect: 1,
        },
        { name: 'titulo', type: 'text', required: true },
        {
          name: 'idioma',
          type: 'select',
          values: ['pt-BR', 'en', 'it', 'es'],
          maxSelect: 1,
        },
        {
          name: 'tipo',
          type: 'select',
          values: ['geral', 'evento', 'nicho'],
          maxSelect: 1,
        },
        { name: 'tem_audiencia', type: 'bool' },
        { name: 'observacoes', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(canais)

    // ---------------------------------------------------------------
    // 2) decisoes — decisões estratégicas, com data e motivo
    // ---------------------------------------------------------------
    const decisoes = new Collection({
      name: 'decisoes',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'titulo', type: 'text', required: true },
        { name: 'data', type: 'date', required: true },
        {
          name: 'tema',
          type: 'select',
          required: true,
          values: [
            'Estratégia',
            'Pauta',
            'Horário',
            'Idioma',
            'Oferta',
            'Tom de voz',
            'Segmentação',
            'Operação',
            'Ferramenta',
          ],
          maxSelect: 1,
        },
        { name: 'decisao', type: 'text', required: true },
        { name: 'motivo', type: 'text' },
        { name: 'alternativas', type: 'text' },
        {
          name: 'status',
          type: 'select',
          values: ['ativa', 'revisar', 'substituída'],
          maxSelect: 1,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(decisoes)

    const canaisId = app.findCollectionByNameOrId('canais').id

    // ---------------------------------------------------------------
    // 3) materiais — cada peça produzida, com funil e status
    // ---------------------------------------------------------------
    const materiais = new Collection({
      name: 'materiais',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'titulo', type: 'text', required: true },
        { name: 'data_prevista', type: 'date' },
        {
          name: 'canal',
          type: 'relation',
          collectionId: canaisId,
          cascadeDelete: false,
          maxSelect: 1,
        },
        {
          name: 'pilar',
          type: 'select',
          values: [
            'A — Inspiração',
            'B — Cultura e entretenimento',
            'C — Concierge explica',
            'D — Oportunidades selecionadas',
            'E — Figaro XP por dentro',
            'Logística',
            'Hospedagem',
            'Destino',
            'Serviço',
          ],
          maxSelect: 1,
        },
        {
          name: 'objetivo_aec',
          type: 'select',
          values: ['Atrair', 'Engajar', 'Converter'],
          maxSelect: 1,
        },
        {
          name: 'estagio_funil',
          type: 'select',
          values: ['Topo', 'Meio', 'Fundo', 'Fechamento'],
          maxSelect: 1,
        },
        {
          name: 'categorias',
          type: 'text',
        },
        {
          name: 'destino_clique',
          type: 'select',
          values: ['Concierge', 'Platform', 'Afiliado', 'Nenhum'],
          maxSelect: 1,
        },
        { name: 'codigo_rastreio', type: 'text' },
        { name: 'texto', type: 'text' },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['rascunho', 'aprovado', 'publicado', 'descartado'],
          maxSelect: 1,
        },
        {
          name: 'validacao',
          type: 'select',
          values: ['confirmado', 'em análise', 'pendente'],
          maxSelect: 1,
        },
        { name: 'fonte', type: 'text' },
        { name: 'observacoes', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(materiais)

    // ---------------------------------------------------------------
    // 4) ofertas — banco de ofertas de partners
    // ---------------------------------------------------------------
    const ofertas = new Collection({
      name: 'ofertas',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'partner', type: 'text', required: true },
        { name: 'produto', type: 'text', required: true },
        { name: 'desconto', type: 'text' },
        {
          name: 'tipo_beneficio',
          type: 'select',
          required: true,
          values: ['Desconto ao guest', 'Comissão B2B', 'Cortesia', 'Sorteio/Incentivo'],
          maxSelect: 1,
        },
        {
          name: 'categoria',
          type: 'text',
        },
        { name: 'reserva_ate', type: 'date' },
        { name: 'viagem_ate', type: 'date' },
        { name: 'restricoes', type: 'text' },
        {
          name: 'origem',
          type: 'select',
          values: ['E-mail', 'Portal de afiliado', 'Web', 'Direto do partner'],
          maxSelect: 1,
        },
        {
          name: 'status',
          type: 'select',
          values: ['novo', 'usado', 'expirado', 'descartado'],
          maxSelect: 1,
        },
        { name: 'usado_em', type: 'date' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(ofertas)
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId('ofertas'))
    app.delete(app.findCollectionByNameOrId('materiais'))
    app.delete(app.findCollectionByNameOrId('decisoes'))
    app.delete(app.findCollectionByNameOrId('canais'))
  },
)
