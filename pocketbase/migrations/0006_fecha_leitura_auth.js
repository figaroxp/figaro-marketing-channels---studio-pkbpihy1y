// Fecha o acesso de leitura das coleções de conteúdo: somente usuários
// autenticados podem listar/ver. Criação, edição e exclusão continuam como
// estavam ("@request.auth.id != ''"). Nada é apagado ou recriado — só regras.
const COLECOES = [
  'canais',
  'decisoes',
  'materiais',
  'ofertas',
  'glossario',
  'fontes',
  'pautas',
  'artigos',
  'prontidao_core',
  'traducoes',
  'auditoria_seo',
  'midias',
]

migrate(
  (app) => {
    for (const nome of COLECOES) {
      const col = app.findCollectionByNameOrId(nome)
      col.listRule = "@request.auth.id != ''"
      col.viewRule = "@request.auth.id != ''"
      app.save(col)
    }
  },
  (app) => {
    // volta ao estado anterior (list/view públicos)
    for (const nome of COLECOES) {
      const col = app.findCollectionByNameOrId(nome)
      col.listRule = ''
      col.viewRule = ''
      app.save(col)
    }
  },
)
