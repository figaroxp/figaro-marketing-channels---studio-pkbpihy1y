// 0069_fecha_schema.js
//
// FECHAMENTO DO SCHEMA — pedido do Daniel (06/12/2026):
//   "Se o schema e sistema está pronto para uso, sem Frankensteins, podemos
//    seguir para os conteúdos. Se não, vamos fechar o schema no skip."
//
// Base: auditoria de 06/12 (sonda 0069, só leitura) comparando três eixos —
// tela × banco, banco × preenchimento, relação × destino. O que ela provou
// estar morto é removido aqui. O que está vazio POR AINDA NÃO TER SIDO
// PREENCHIDO fica: apagar seria apagar o campo que o conteúdo vai usar.
//
// ─────────────────────────────────────────────────────────────────────
// REMOVIDO (provado morto: campo existe, ninguém preenche, ninguém usa)
// ─────────────────────────────────────────────────────────────────────
// 1. `experiences.slug` — 0 registros, e o Daniel foi explícito:
//    "Slug não é seu." O slug é gerado pelo Core; um campo paralelo aqui é
//    exatamente o que ele proibiu. Sai agora, antes de alguém preencher.
//
// 2. `assets.meta_description` e `variants.meta_description` — não aparecem
//    em nenhuma tela, não são lidos pelo hook de sync, não são preenchidos
//    por nada. São resto de um desenho anterior ao meta description do Core.
//
// 3. `media.sha256_hash` — declarado `sistema` na tela, portanto ESCONDIDO do
//    formulário, e nenhum código calcula o hash. Campo que a tela esconde e o
//    código não escreve não é sistema: é casca. Quando houver deduplicação de
//    mídia de verdade, volta com o código que o preenche.
//
// 4. `glossary.source_decision` — relação com `decisions` que nenhum dos 42
//    termos usa e nenhuma tela oferece. O glossário já guarda `owner` e
//    `updated_by`; a origem de um termo em uma decisão é rastreabilidade que
//    nunca foi pedida. Se voltar a ser útil, volta com tela para preencher.
//
// ─────────────────────────────────────────────────────────────────────
// MANTIDO DE PROPÓSITO (vazio agora, mas é o campo que o conteúdo usa)
// ─────────────────────────────────────────────────────────────────────
// · `channels.handle`, `channels.url` — canais são WhatsApp hoje; handle e URL
//   fazem sentido quando entrar Instagram.
// · `categories.label_it/fr/es/de`, `glossary.label_*` — a taxonomia é
//   multilíngue e o Daniel aprovou os 711 nós; as traduções vêm depois.
// · `content_pieces.categories`, `content_pieces.target_channels` — é a
//   ligação da peça com a taxonomia e com os canais: o contrato Studio→Core.
// · `offers.title`, `offers.experience`, `offers.used_at` — criados nesta
//   rodada (title, experience) e de ciclo de vida (used_at).
// · `sources.market/categories`, `decisions.categories`, `metrics.*` — vazios
//   porque as coleções estão vazias ou porque o dado ainda não existia.
// · `publications` com `approved_by/reviewed_by/realized_by/scheduled_time/
//   realized_*` vazios — são da rodada de hoje; nenhuma publicação passou por
//   decisão ainda depois de criados.
//
// ─────────────────────────────────────────────────────────────────────
// NÃO É SCHEMA, MAS É O MESMO TIPO DE FURO: `offers` sem autor
// ─────────────────────────────────────────────────────────────────────
// A auditoria mostrou `offers.owner => 0/16`: o hook `autoria_responsavel`
// não inclui `offers` na lista, então quem cria oferta nunca fica gravado.
// O índice `idx_ofertas_responsavel` existe e nunca é usado. A correção do
// hook está no mesmo commit (é arquivo de hook, não migração).

migrate(
  (app) => {
    const problemas = []

    const remover = [
      { colecao: 'experiences', campo: 'slug' },
      { colecao: 'assets', campo: 'meta_description' },
      { colecao: 'variants', campo: 'meta_description' },
      { colecao: 'media', campo: 'sha256_hash' },
      { colecao: 'glossary', campo: 'source_decision' },
    ]

    for (const alvo of remover) {
      let col = null
      try {
        col = app.findCollectionByNameOrId(alvo.colecao)
      } catch (e) {
        problemas.push('colecao ' + alvo.colecao + ' nao existe')
        continue
      }

      if (!col.fields.getByName(alvo.campo)) continue

      // guarda: só removo se NINGUÉM preencheu. Se apareceu valor entre a
      // auditoria e agora, o campo não é morto — paro e aviso.
      let comValor = []
      try {
        comValor = app.findRecordsByFilter(alvo.colecao, alvo.campo + " != ''", '', 5, 0)
      } catch (e) {
        comValor = []
      }
      if (comValor.length) {
        problemas.push(
          alvo.colecao +
            '.' +
            alvo.campo +
            ' tem valor em ' +
            comValor.length +
            ' registro(s) — nao removo',
        )
        continue
      }

      col.fields.removeByName(alvo.campo)
      app.save(col)
    }

    // ───────────────────────────────────────────────────────────────
    // VERIFICAÇÃO
    // ───────────────────────────────────────────────────────────────
    for (const alvo of remover) {
      try {
        const col = app.findCollectionByNameOrId(alvo.colecao)
        if (col.fields.getByName(alvo.campo)) {
          problemas.push(alvo.colecao + '.' + alvo.campo + ' continua existindo')
        }
      } catch (e) {
        problemas.push(alvo.colecao + ' sumiu')
      }
    }

    // read-back: as coleções continuam legíveis e com a mesma contagem
    const esperado = {
      publications: 3,
      offers: 16,
      glossary: 42,
      content_pieces: 7,
      experiences: 0,
      assets: 0,
      variants: 0,
      media: 0,
    }
    for (const nome in esperado) {
      let total = -1
      try {
        total = app.findRecordsByFilter(nome, '', '', 500, 0).length
      } catch (e) {
        problemas.push(nome + ' ilegivel depois da mudanca: ' + e)
        continue
      }
      if (total !== esperado[nome]) {
        problemas.push(nome + ' tem ' + total + ', esperava ' + esperado[nome])
      }
    }

    if (problemas.length) {
      throw new Error('[0069] ' + problemas.join(' | '))
    }
  },
  (app) => {
    // os campos removidos estavam vazios; recriá-los no down recriaria a
    // casca. Nada a fazer.
  },
)
