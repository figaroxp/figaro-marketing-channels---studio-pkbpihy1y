// Regra de dono: só o responsavel do registro (ou superusuário) pode editar
// ou excluir nas 7 coleções de autoria. Criação e leitura ficam como estão.
// glossario, decisoes, canais, fontes e ofertas continuam com edição livre.
//
// PRÉ-CONDIÇÃO (0008 já aplicada): nenhuma das 7 coleções pode ter registro
// com responsavel vazio — conferido via db_query antes de salvar as regras.
const COLECOES = [
  'materiais',
  'artigos',
  'pautas',
  'traducoes',
  'midias',
  'auditoria_seo',
  'prontidao_core',
]

const REGRA_DONO = 'responsavel = @request.auth.id'

migrate(
  (app) => {
    for (const nome of COLECOES) {
      const col = app.findCollectionByNameOrId(nome)
      col.updateRule = REGRA_DONO
      col.deleteRule = REGRA_DONO
      app.save(col)
    }
  },
  (app) => {
    // down: volta ao estado anterior (qualquer autenticado edita)
    for (const nome of COLECOES) {
      const col = app.findCollectionByNameOrId(nome)
      col.updateRule = "@request.auth.id != ''"
      col.deleteRule = "@request.auth.id != ''"
      app.save(col)
    }
  },
)
