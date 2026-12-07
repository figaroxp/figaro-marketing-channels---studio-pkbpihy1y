// 0086_prova_ponte_artigo.js
//
// Ponto 3 do plano aprovado (07/12/2026): "provar a ponte de artigo com um
// artigo real: cria, aprova, e eu confirmo do outro lado que a linha existe".
//
// POR QUE ESTE TESTE IMPORTA: `assets` tem 0 registros — a ponte de artigo
// nunca foi exercitada nenhuma vez. O que já funcionou (05/12 e agora) é a
// ponte de PUBLICAÇÃO de WhatsApp, que é outro caminho. Dizer "a ponte
// funciona" apoiado nisso é exatamente o erro que eu cometi e o Daniel
// apontou.
//
// Este artigo é de TESTE e é apagado na 0087. Ele exercita o caminho completo
// de verdade — inclusive `body_blocks`, que é o campo que o Core consome e o
// que o hook valida com os 6 tipos.

migrate(
  (app) => {
    const problemas = []

    let assets = null
    try {
      assets = app.findCollectionByNameOrId('assets')
    } catch (e) {
      throw new Error('[0086] assets nao existe: ' + e)
    }

    // uma categoria real da taxonomia, para o category_slug resolver de verdade
    let categoria = null
    try {
      const cats = app.findRecordsByFilter('categories', "level = 'macro'", 'slug', 1, 0)
      if (cats.length > 0) categoria = cats[0]
    } catch (e) {
      problemas.push('nao consegui ler categories: ' + e)
    }

    const r = new Record(assets)
    r.set('title', 'PROVA DA PONTE — apagar')
    r.set('subtitle', 'Registro criado pela 0086 para exercitar a ponte de artigo')
    r.set('proposed_slug', 'prova-ponte-apagar-0086')
    r.set('meta_description', 'Artigo de teste da ponte Studio-Core. Nao publicar.')
    r.set('category', 'TRAVEL')
    r.set('status', 'pronto Core') // é o gatilho: entra na fila
    r.set('author_key', 'figaro-ai')
    r.set('country_code', 'IT')
    r.set('city_slug', 'milano')
    r.set('tags', 'teste, ponte, apagar')
    r.set('skill', 'prova-ponte')
    r.set('prompt_version', 'v1')
    if (categoria) r.set('categories', [categoria.id])

    // blocos válidos no contrato do Core (os 6 tipos; uso 3 deles)
    r.set('body_blocks', [
      { type: 'text', content: '<p>Parágrafo de prova da ponte.</p>' },
      { type: 'heading', level: 2, content: 'Um subtítulo de prova' },
      { type: 'quote', content: '"A ponte existe."', author: 'Teste automatizado' },
    ])

    app.save(r)

    // ───────────────────────────────────────────────────────────────
    // VERIFICAÇÃO IMEDIATA: o hook marcou sync_pending?
    // ───────────────────────────────────────────────────────────────
    let salvo = null
    try {
      salvo = app.findRecordById('assets', r.id)
    } catch (e) {
      throw new Error('[0086] nao reli o artigo criado: ' + e)
    }

    if (!salvo.getBool('sync_pending')) {
      problemas.push(
        'o artigo NAO entrou na fila (sync_pending=false) — o hook de marcacao nao pegou',
      )
    }
    if (!salvo.getString('idempotency_key')) {
      problemas.push('sem idempotency_key — a fila preenche depois, mas conferir')
    }
    if (!salvo.getString('meta_description')) {
      problemas.push('meta_description nao gravou')
    }
    const blocos = salvo.get('body_blocks')
    if (!blocos || blocos.length !== 3) {
      problemas.push('body_blocks nao gravou os 3 blocos: ' + JSON.stringify(blocos).slice(0, 120))
    }
    if (categoria && (!salvo.get('categories') || salvo.get('categories').length !== 1)) {
      problemas.push('categories nao gravou')
    }

    if (problemas.length) {
      throw new Error('[0086] id=' + r.id + ' | ' + problemas.join(' | '))
    }
  },
  (app) => {},
)
