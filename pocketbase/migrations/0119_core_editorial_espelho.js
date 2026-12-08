// 0119_core_editorial_espelho.js
//
// ESPELHO DO EDITOR DE MATÉRIA DO CORE, a partir dos 9 prints que o Daniel
// mandou em 08/12/2026. Ele pediu: "podemos fazer igual, pois a função é a
// mesma" (mesma frase que usou nas licenças de mídia).
//
// O QUE O CORE TEM (print por print):
//   Conteúdo: Título*, Subtítulo, Categoria*, Autor*, Imagem de capa,
//             Corpo em blocos (text/heading/image/quote/cta/video)
//   Meta&SEO: Meta description (<=160), Formato, Tempo de leitura (auto),
//             País (ISO), Cidade (mercado), Tags, Evergreen, Patrocinado,
//             Exibir CTAs comerciais, Slug
//   CTAs:     aba própria. Tipos: marketplace/concierge/affiliate/bottega/
//             external. Campos: título, subtítulo, URL destino (só
//             external/affiliate), preço + moeda, URL imagem.
//   Publicação: Status (Rascunho/Agendado/Publicado/Arquivado),
//             Publicado em, Colocar no HERO da home.
//
// O QUE FALTAVA NO BANCO (medido antes de mexer):
//   1. coleção de CTAs — o bloco `cta` do corpo existe desde 06/12, mas só
//      aponta para `cta_key`/`cta_id`; não há ONDE a CTA viver.
//   2. catálogo de autores — o Core mostra "Figaro (AI)" e "Daniel Kosttas";
//      aqui `author_key` só aceita figaro/figaro-ai e `author` é texto livre.
//   3. imagem de capa — `media` tem `slot`/`is_cover`, mas não há jeito de
//      marcar a capa da matéria sem slot mágico.
//   4. HERO da home — não existe campo.
//   5. status `agendado` — `publications` tem os 4 (rascunho/aprovado/
//      publicado/descartado) e `assets` tem 6, mas nenhum tem `agendado`.
//
// REGRAS QUE NÃO MUDAM:
//   · nome de campo e coleção em INGLÊS; rótulo de tela em PT.
//   · valores de STATUS em português (decisão de 04/12, confirmada no banco).
//   · não criar o que não tem uso. Aqui cada campo existe do outro lado.

migrate(
  (app) => {
    const relatorio = []

    // ═══════════════════════════════════════════════════════════════
    // 1. CTAs — a aba que o Core tem e aqui não existia
    // ═══════════════════════════════════════════════════════════════
    // Os 5 tipos são os do print (marketplace, concierge, affiliate,
    // bottega, external). `url` só faz sentido nos dois últimos — a regra
    // fica no hook, não no banco, porque o Core também valida na tela.
    if (!app.hasTable('ctas')) {
      const ctas = new Collection({
        type: 'base',
        name: 'ctas',
        fields: [
          // referência estável para o bloco `cta` do corpo apontar
          { name: 'cta_key', type: 'text', required: true, max: 60 },
          { name: 'title', type: 'text' },
          { name: 'subtitle', type: 'text' },
          {
            name: 'kind',
            type: 'select',
            required: true,
            maxSelect: 1,
            values: ['marketplace', 'concierge', 'affiliate', 'bottega', 'external'],
          },
          { name: 'url', type: 'url' },
          { name: 'price', type: 'number' },
          {
            name: 'currency',
            type: 'select',
            maxSelect: 1,
            values: ['BRL', 'EUR', 'USD', 'GBP'],
          },
          { name: 'image_url', type: 'url' },
          // a qual matéria pertence (opcional: a mesma CTA pode ser reusada)
          {
            name: 'asset',
            type: 'relation',
            maxSelect: 1,
            collectionId: app.findCollectionByNameOrId('assets').id,
            cascadeDelete: false,
          },
          {
            name: 'link_target',
            type: 'relation',
            maxSelect: 1,
            collectionId: app.findCollectionByNameOrId('link_targets').id,
            cascadeDelete: false,
          },
          {
            name: 'locale',
            type: 'select',
            maxSelect: 1,
            values: ['pt-BR', 'en', 'it', 'es', 'fr', 'de'],
          },
          { name: 'active', type: 'bool' },
          { name: 'sort_order', type: 'number', onlyInt: true },
          { name: 'notes', type: 'text', max: 600 },
        ],
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.role = 'admin'",
      })
      app.save(ctas)
      relatorio.push('ctas: colecao criada')
    } else {
      relatorio.push('ctas: ja existia')
    }
    try {
      app
        .db()
        .newQuery('CREATE UNIQUE INDEX IF NOT EXISTS idx_ctas_key ON ctas (cta_key)')
        .execute()
    } catch (e) {
      relatorio.push('indice ctas: ' + e)
    }

    // ═══════════════════════════════════════════════════════════════
    // 2. CATÁLOGO DE AUTORES
    // ═══════════════════════════════════════════════════════════════
    // O print mostra "Figaro (AI)" e "Daniel Kosttas" — uma LISTA, não texto
    // livre. Entra em catálogo para o autor ser o mesmo em todas as matérias
    // e para a assinatura mudar num lugar só.
    if (!app.hasTable('authors')) {
      const autores = new Collection({
        type: 'base',
        name: 'authors',
        fields: [
          { name: 'author_key', type: 'text', required: true, max: 60 },
          { name: 'display_name', type: 'text', required: true },
          { name: 'bio', type: 'text', max: 600 },
          { name: 'avatar_url', type: 'url' },
          {
            name: 'kind',
            type: 'select',
            maxSelect: 1,
            values: ['humano', 'ia', 'marca'],
          },
          // liga ao usuário do Studio quando o autor é gente de dentro
          {
            name: 'user',
            type: 'relation',
            maxSelect: 1,
            collectionId: '_pb_users_auth_',
            cascadeDelete: false,
          },
          { name: 'active', type: 'bool' },
          { name: 'sort_order', type: 'number', onlyInt: true },
        ],
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.role = 'admin'",
        updateRule: "@request.auth.role = 'admin'",
        deleteRule: "@request.auth.role = 'admin'",
      })
      app.save(autores)
      relatorio.push('authors: colecao criada')
    } else {
      relatorio.push('authors: ja existia')
    }
    try {
      app
        .db()
        .newQuery('CREATE UNIQUE INDEX IF NOT EXISTS idx_authors_key ON authors (author_key)')
        .execute()
    } catch (e) {
      relatorio.push('indice authors: ' + e)
    }

    // semente: os dois autores que o print mostra
    const A = [
      ['figaro-ai', 'Figaro (AI)', 'ia', 1, 'Redação assistida por IA do Figaro Gossip.'],
      ['daniel-kosttas', 'Daniel Kosttas', 'humano', 2, 'Fundador da Figaro XP.'],
      ['figaro', 'Figaro XP', 'marca', 3, 'Assinatura institucional da Figaro XP.'],
    ]
    let nA = 0
    for (let i = 0; i < A.length; i++) {
      const r = A[i]
      let reg = null
      try {
        const achou = app.findRecordsByFilter('authors', "author_key = '" + r[0] + "'", '', 1, 0)
        if (achou.length) reg = achou[0]
      } catch (e) {
        reg = null
      }
      if (!reg) {
        reg = new Record(app.findCollectionByNameOrId('authors'))
        reg.set('author_key', r[0])
        nA++
      }
      reg.set('display_name', r[1])
      reg.set('kind', r[2])
      reg.set('sort_order', r[3])
      reg.set('bio', r[4])
      reg.set('active', true)
      app.save(reg)
    }
    relatorio.push('authors: ' + nA + ' novos')

    // ═══════════════════════════════════════════════════════════════
    // 3. CAMPOS NOVOS EM `assets`
    // ═══════════════════════════════════════════════════════════════
    try {
      const assets = app.findCollectionByNameOrId('assets')

      // Imagem de capa (o print chama "Imagem de capa", com upload)
      if (!assets.fields.getByName('cover_image')) {
        assets.fields.add(
          new FileField({
            name: 'cover_image',
            required: false,
            maxSelect: 1,
            maxSize: 20971520,
            mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
            thumbs: [],
          }),
        )
        relatorio.push('assets.cover_image: criado')
      }

      // Autor como RELAÇÃO com o catálogo; `author` (texto) fica para
      // registros antigos e não é apagado.
      if (!assets.fields.getByName('author_ref')) {
        assets.fields.add(
          new RelationField({
            name: 'author_ref',
            required: false,
            maxSelect: 1,
            collectionId: app.findCollectionByNameOrId('authors').id,
            cascadeDelete: false,
          }),
        )
        relatorio.push('assets.author_ref: criado')
      }

      // "Colocar no HERO da home"
      if (!assets.fields.getByName('is_hero')) {
        assets.fields.add(new BoolField({ name: 'is_hero', required: false }))
        relatorio.push('assets.is_hero: criado')
      }

      // Status: o Core publica em 4 estados e o print mostra "Agendado".
      // Entra em `assets` E em `publications`, porque a publicação de canal
      // também é agendada (o `scheduled_for` já existe lá).
      const campoStatus = assets.fields.getByName('status')
      if (campoStatus && campoStatus.values.indexOf('agendado') < 0) {
        campoStatus.values.push('agendado')
        app.save(assets)
        relatorio.push('assets.status: agendado adicionado')
      } else {
        relatorio.push('assets.status: ja tinha agendado')
      }
    } catch (e) {
      relatorio.push('assets FALHOU: ' + e)
    }

    try {
      const pubs = app.findCollectionByNameOrId('publications')
      const campo = pubs.fields.getByName('status')
      if (campo && campo.values.indexOf('agendado') < 0) {
        campo.values.push('agendado')
        app.save(pubs)
        relatorio.push('publications.status: agendado adicionado')
      } else {
        relatorio.push('publications.status: ja tinha agendado')
      }
    } catch (e) {
      relatorio.push('publications FALHOU: ' + e)
    }

    // ═══════════════════════════════════════════════════════════════
    // 4. CONFERIR RELENDO (não confiar no retorno do save)
    // ═══════════════════════════════════════════════════════════════
    const conf = {}
    try {
      const assets = app.findCollectionByNameOrId('assets')
      conf['assets.cover_image'] = !!assets.fields.getByName('cover_image')
      conf['assets.author_ref'] = !!assets.fields.getByName('author_ref')
      conf['assets.is_hero'] = !!assets.fields.getByName('is_hero')
      conf['assets.status'] = assets.fields.getByName('status').values
    } catch (e) {
      conf.assets = 'ERRO'
    }
    try {
      conf['publications.status'] = app
        .findCollectionByNameOrId('publications')
        .fields.getByName('status').values
    } catch (e) {
      conf['publications.status'] = 'ERRO'
    }
    try {
      conf.ctas = app.findRecordsByFilter('ctas', '', '', 10, 0).length
    } catch (e) {
      conf.ctas = 'ERRO'
    }
    try {
      conf.authors = app.findRecordsByFilter('authors', '', '', 20, 0).length
    } catch (e) {
      conf.authors = 'ERRO'
    }

    const faltando = []
    if (!conf['assets.cover_image']) faltando.push('assets.cover_image')
    if (!conf['assets.author_ref']) faltando.push('assets.author_ref')
    if (!conf['assets.is_hero']) faltando.push('assets.is_hero')
    if (String(conf['assets.status']).indexOf('agendado') < 0)
      faltando.push('assets.status.agendado')
    if (String(conf['publications.status']).indexOf('agendado') < 0) {
      faltando.push('publications.status.agendado')
    }
    if (conf.authors < 3) faltando.push('authors < 3 (tem ' + conf.authors + ')')
    if (faltando.length)
      throw new Error('[0119] ' + faltando.join(', ') + ' | ' + relatorio.join(' | '))

    console.log('[0119] ok | ' + relatorio.join(' | ') + ' | ' + JSON.stringify(conf))
  },
  (app) => {},
)
