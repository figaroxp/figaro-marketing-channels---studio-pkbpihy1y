// 0014 — Taxonomia de categorias em 4 níveis (aditiva)
//
// a) Nova coleção `categorias`: árvore macrocategoria → categoria →
//    subcategoria → segmento, com rótulos pt/en/it/fr/es/de, slug único,
//    parent (relation → categorias) e ordem.
// b) Campo novo `categorias` (relation → categorias, multi, opcional) nas 7
//    coleções pedidas: decisoes, pautas, artigos, fontes, midias, metricas.
//    (glossario recebe a tradução da árvore por entradas, não por relação.)
// c) Glossário: campos aditivos de rótulo por idioma (rotulo_en/it/fr/es/de).
//    Nenhum registro existente é alterado; nenhum campo é removido ou retipado.

migrate(
  (app) => {
    // ---------- a) coleção categorias ----------
    let categoriasJaExiste = false
    try {
      app.findCollectionByNameOrId('categorias')
      categoriasJaExiste = true
    } catch (_) {
      categoriasJaExiste = false
    }

    if (!categoriasJaExiste) {
      const categorias = new Collection({
        name: 'categorias',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: null,
        fields: [
          { name: 'slug', type: 'text', required: true, min: 2, max: 80 },
          {
            name: 'nivel',
            type: 'select',
            required: true,
            values: ['macrocategoria', 'categoria', 'subcategoria', 'segmento'],
            maxSelect: 1,
          },
          { name: 'rotulo_pt', type: 'text', required: true, max: 120 },
          { name: 'rotulo_en', type: 'text', max: 120 },
          { name: 'rotulo_it', type: 'text', max: 120 },
          { name: 'rotulo_fr', type: 'text', max: 120 },
          { name: 'rotulo_es', type: 'text', max: 120 },
          { name: 'rotulo_de', type: 'text', max: 120 },
          { name: 'ordem', type: 'number', onlyInt: true },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_categorias_slug ON categorias (slug)',
          'CREATE INDEX idx_categorias_nivel ON categorias (nivel)',
        ],
      })
      app.save(categorias)
    }

    // self-relation: agora a coleção existe, dá para resolver o id
    const colCategorias = app.findCollectionByNameOrId('categorias')
    if (!colCategorias.fields.getByName('parent')) {
      colCategorias.fields.add(
        new RelationField({
          name: 'parent',
          collectionId: colCategorias.id,
          maxSelect: 1,
        }),
      )
      app.save(colCategorias)
      // o índice do parent entra depois do campo existir
      colCategorias.addIndex('idx_categorias_parent', false, 'parent', '')
      app.save(colCategorias)
    }

    // ---------- b) campo `categorias` nas 7 coleções ----------
    const alvos = ['decisoes', 'pautas', 'artigos', 'fontes', 'midias', 'metricas']
    for (const nome of alvos) {
      const col = app.findCollectionByNameOrId(nome)
      if (!col.fields.getByName('categorias')) {
        col.fields.add(
          new RelationField({
            name: 'categorias',
            collectionId: colCategorias.id,
            maxSelect: 20,
          }),
        )
        app.save(col)
      }
    }

    // ---------- c) glossário: rótulos por idioma (aditivo) ----------
    const gloss = app.findCollectionByNameOrId('glossario')
    for (const sufixo of ['en', 'it', 'fr', 'es', 'de']) {
      const nomeCampo = 'rotulo_' + sufixo
      if (!gloss.fields.getByName(nomeCampo)) {
        gloss.fields.add(new TextField({ name: nomeCampo, max: 200 }))
      }
    }
    app.save(gloss)
  },
  (app) => {
    // down: remover o campo `categorias` das 7 coleções e os rótulos do glossário;
    // a coleção `categorias` é removida por último (nada a mais é apagado).
    const alvos = ['decisoes', 'pautas', 'artigos', 'fontes', 'midias', 'metricas']
    for (const nome of alvos) {
      try {
        const col = app.findCollectionByNameOrId(nome)
        const campo = col.fields.getByName('categorias')
        if (campo) {
          col.fields.removeByName('categorias')
          app.save(col)
        }
      } catch (_) {}
    }
    try {
      const gloss = app.findCollectionByNameOrId('glossario')
      for (const sufixo of ['en', 'it', 'fr', 'es', 'de']) {
        if (gloss.fields.getByName('rotulo_' + sufixo)) {
          gloss.fields.removeByName('rotulo_' + sufixo)
        }
      }
      app.save(gloss)
    } catch (_) {}
    try {
      const categorias = app.findCollectionByNameOrId('categorias')
      app.delete(categorias)
    } catch (_) {}
  },
)
