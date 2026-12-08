// 0107_corrige_auditoria_gossip.js
//
// Correções a partir da auditoria do Figaro Gossip (08/12). Ele testou o
// schema em produção e apontou coisas que eu conferi uma por uma — três eram
// erro meu, e ele também errou uma.
//
// ── MEU ERRO 1 (o mais grave): LICENÇA ANTIGA NO VALIDADOR DE BLOCOS ──
// `valida_estrutura.pb.js` aceitava `licensed`, `press_kit` e `courtesy` — os
// três que eu tinha INVENTADO e removi de `media` — e RECUSAVA
// `guest_consent`. Efeito: bloco `image` no corpo do artigo aceitava licença
// que o Core não conhece e barrava o consentimento de guest, que é justamente
// o caso de `media_consents`. Corrigido no hook, não no schema.
//
// ── MEU ERRO 2: VARIANTES SEM VOLTA PARA PRODUÇÃO ──
// `variants` não tinha `revision` nem `review_note`. Reprovar uma tradução não
// tinha onde gravar o motivo. Criados aqui.
//
//   E o `status` de variants é um SEGUNDO vocabulário: machine · revisado ·
//   aprovado · com problema. Não tem `rascunho`. NÃO troco os valores: o
//   estado inicial de uma tradução é `machine` (feita pela máquina, não
//   revisada) — é o equivalente honesto de rascunho, e reprovar volta para
//   `com problema`. Trocar os valores quebraria o que já existe. Se o Daniel
//   quiser padronizar com `publications`, é outra decisão.
//
// ── MEU ERRO 3: briefs SEM LIGAÇÃO COM A TAXONOMIA ──
// `briefs.categories` existe mas é TEXTO LIVRE. A pauta não se liga a nenhum
// dos 711 nós — então a taxonomia que acabamos de validar não é usada no
// começo do fluxo, onde ela mais importa. Aqui vai a relação.
//   `briefs.market` não existe; o campo é `markets` (multi). Não crio duplicata.
//
// ── MEU ERRO 4: core_readiness SEM SABER DE QUAL TRADUÇÃO ──
// A checagem de prontidão não dizia a qual variante/locale se refere.
//
// ── O QUE O GOSSIP ERROU ──
// Ele disse "media é impossível de criar pela API". Eu criei por multipart, com
// `rights_guaranteed=true`, e funciona. O problema real dele é outro: a fonte
// dele é URL (Wikimedia/parceiro) e `image` exige UPLOAD — decisão do Daniel
// ("para fotos sempre upload sem URL"). Não é bug; é decisão de produto que
// tira um caminho dele. Tratado fora do schema.

migrate(
  (app) => {
    const problemas = []

    // ── variants: revision + review_note ───────────────────────────────
    const variants = app.findCollectionByNameOrId('variants')
    if (!variants.fields.getByName('revision')) {
      variants.fields.add(new NumberField({ name: 'revision' }))
    }
    if (!variants.fields.getByName('review_note')) {
      variants.fields.add(new TextField({ name: 'review_note' }))
    }
    app.save(variants)

    // ── briefs: relação com a taxonomia ────────────────────────────────
    const briefs = app.findCollectionByNameOrId('briefs')
    const cats = app.findCollectionByNameOrId('categories')
    if (!briefs.fields.getByName('category_refs')) {
      briefs.fields.add(
        new RelationField({
          name: 'category_refs',
          collectionId: cats.id,
          maxSelect: 20,
          cascadeDelete: false,
        }),
      )
    }
    app.save(briefs)

    // ── core_readiness: variante e locale ──────────────────────────────
    const core = app.findCollectionByNameOrId('core_readiness')
    if (!core.fields.getByName('variant')) {
      core.fields.add(
        new RelationField({
          name: 'variant',
          collectionId: variants.id,
          maxSelect: 1,
          cascadeDelete: false,
        }),
      )
    }
    if (!core.fields.getByName('locale')) {
      core.fields.add(
        new SelectField({
          name: 'locale',
          maxSelect: 1,
          values: ['pt-BR', 'en', 'it', 'es', 'fr', 'de'],
        }),
      )
    }
    app.save(core)

    // ── prova ──────────────────────────────────────────────────────────
    const v2 = app.findCollectionByNameOrId('variants')
    if (!v2.fields.getByName('revision')) problemas.push('variants.revision ausente')
    if (!v2.fields.getByName('review_note')) problemas.push('variants.review_note ausente')

    const b2 = app.findCollectionByNameOrId('briefs')
    const cr = b2.fields.getByName('category_refs')
    if (!cr) problemas.push('briefs.category_refs ausente')
    else if (cr.type() !== 'relation') problemas.push('briefs.category_refs tipo=' + cr.type())

    const c2 = app.findCollectionByNameOrId('core_readiness')
    if (!c2.fields.getByName('variant')) problemas.push('core_readiness.variant ausente')
    if (!c2.fields.getByName('locale')) problemas.push('core_readiness.locale ausente')

    // o status de variants NÃO muda de vocabulário
    const st = v2.fields.getByName('status')
    if (!st) {
      problemas.push('variants.status ausente')
    } else {
      const esperado = ['machine', 'revisado', 'aprovado', 'com problema']
      if (!st.values || st.values.length !== 4) {
        problemas.push('variants.status tem ' + (st.values ? st.values.length : 0) + ' valores')
      }
      for (const v of esperado) {
        if (st.values.indexOf(v) < 0) problemas.push('variants.status sem ' + v)
      }
    }

    // nada mais pode ter mudado
    const esperadas = {
      publications: 3,
      content_pieces: 7,
      offers: 16,
      channels: 4,
      categories: 711,
    }
    for (const nome of Object.keys(esperadas)) {
      let n = -1
      try {
        n = app.findRecordsByFilter(nome, '', '', 1000, 0).length
      } catch (e) {
        problemas.push(nome + ' ilegivel: ' + e)
      }
      if (n !== esperadas[nome])
        problemas.push(nome + ': ' + n + ' (esperava ' + esperadas[nome] + ')')
    }

    if (problemas.length) throw new Error('[0107] ' + problemas.join(' | '))
    console.log(
      '[0107] ok — variants, briefs e core_readiness completos; status de variants mantido',
    )
  },
  (app) => {},
)
