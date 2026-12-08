// 0116_regras_links_e_ligacao_de_formato.js
//
// O que esta migração faz, e por quê:
//
// 1. CORREÇÃO MINHA na 0115: `link_targets` nasceu com createRule = admin.
//    Isso torna o catálogo de links inútil para quem produz: o Figaro Gossip
//    é `membro` e receberia 403 ao cadastrar um link de afiliado novo. A ideia
//    do catálogo é justamente poupar o Daniel de ser o único a cadastrar.
//    Regra nova: qualquer pessoa logada cria e edita; só admin apaga.
//
// 2. LIGAÇÃO: catálogo não serve de nada se a peça não apontar para ele.
//    `post_format` (relação com `post_formats`) entra em publications,
//    content_pieces e assets; `link_target` (relação com `link_targets`) em
//    publications, briefs e content_pieces.
//
// 3. CATEGORIA (decisão do Daniel, 08/12): não é obrigatória, mas se existir
//    é recomendada; e pode ser mais de uma, porque crossmarket é desejável.
//    `assets.category` (as 6 letras editoriais) deixa de ser obrigatório. O
//    eixo que vale é a taxonomia em `categories` (relation multi, já 20).
//
// 4. NADA de slug inventado: o slug é preenchido, não criado. O campo segue
//    OBRIGATÓRIO em `assets.proposed_slug` — o fallback `a.id` do hook de
//    sync saiu por edição de arquivo, não aqui.

migrate(
  (app) => {
    const relatorio = []

    // ── 1. regras do catálogo de links ─────────────────────────────
    try {
      const links = app.findCollectionByNameOrId('link_targets')
      links.createRule = "@request.auth.id != ''"
      links.updateRule = "owner = @request.auth.id || @request.auth.role = 'admin'"
      app.save(links)
      relatorio.push('link_targets: regra liberada para membro')
    } catch (e) {
      // Owner não existia na 0115? Se `owner` não estiver no schema, o filtro
      // acima derruba a edição — cai no caminho simples, sem owner.
      try {
        const links = app.findCollectionByNameOrId('link_targets')
        links.createRule = "@request.auth.id != ''"
        links.updateRule = "@request.auth.id != ''"
        app.save(links)
        relatorio.push('link_targets: regra liberada (sem owner)')
      } catch (e2) {
        relatorio.push('link_targets: FALHOU ' + e2)
      }
    }

    // ── 2a. post_format nas três coleções de conteúdo ──────────────
    const alvos = ['publications', 'content_pieces', 'assets']
    for (const nome of alvos) {
      try {
        const col = app.findCollectionByNameOrId(nome)
        if (!col.fields.getByName('post_format')) {
          col.fields.add(
            new RelationField({
              name: 'post_format',
              required: false,
              maxSelect: 1,
              collectionId: app.findCollectionByNameOrId('post_formats').id,
              cascadeDelete: false,
            }),
          )
          app.save(col)
          relatorio.push(nome + ': post_format criado')
        } else {
          relatorio.push(nome + ': post_format já existia')
        }
      } catch (e) {
        relatorio.push(nome + ' post_format FALHOU: ' + e)
      }
    }

    // ── 2b. link_target nas coleções que apontam para um link ──────
    const comLink = ['publications', 'briefs', 'content_pieces']
    for (const nome of comLink) {
      try {
        const col = app.findCollectionByNameOrId(nome)
        if (!col.fields.getByName('link_target')) {
          col.fields.add(
            new RelationField({
              name: 'link_target',
              required: false,
              maxSelect: 1,
              collectionId: app.findCollectionByNameOrId('link_targets').id,
              cascadeDelete: false,
            }),
          )
          app.save(col)
          relatorio.push(nome + ': link_target criado')
        } else {
          relatorio.push(nome + ': link_target já existia')
        }
      } catch (e) {
        relatorio.push(nome + ' link_target FALHOU: ' + e)
      }
    }

    // ── 3. categoria deixa de ser obrigatória em assets ────────────
    try {
      const assets = app.findCollectionByNameOrId('assets')
      const campo = assets.fields.getByName('category')
      if (campo && campo.required) {
        campo.required = false
        app.save(assets)
        relatorio.push('assets.category: deixou de ser obrigatório')
      } else {
        relatorio.push('assets.category: já era opcional')
      }
    } catch (e) {
      relatorio.push('assets.category FALHOU: ' + e)
    }

    // ── 4. confere relendo, não confiando no retorno ───────────────
    const confirmacao = {}
    for (const nome of ['publications', 'content_pieces', 'assets', 'briefs']) {
      try {
        const col = app.findCollectionByNameOrId(nome)
        confirmacao[nome + '.post_format'] = !!col.fields.getByName('post_format')
        confirmacao[nome + '.link_target'] = !!col.fields.getByName('link_target')
      } catch (e) {
        confirmacao[nome] = 'ERRO'
      }
    }
    try {
      const assets = app.findCollectionByNameOrId('assets')
      confirmacao['assets.category_required'] = assets.fields.getByName('category').required
    } catch (e) {
      confirmacao['assets.category_required'] = 'ERRO'
    }

    const faltando = []
    for (const nome of alvos) {
      if (!confirmacao[nome + '.post_format']) faltando.push(nome + '.post_format')
    }
    for (const nome of comLink) {
      if (!confirmacao[nome + '.link_target']) faltando.push(nome + '.link_target')
    }
    if (confirmacao['assets.category_required'] !== false) {
      faltando.push('assets.category ainda obrigatório')
    }
    if (faltando.length) {
      throw new Error('[0116] ' + faltando.join(', ') + ' | ' + relatorio.join(' | '))
    }

    console.log('[0116] ok | ' + relatorio.join(' | ') + ' | ' + JSON.stringify(confirmacao))
  },
  (app) => {},
)
