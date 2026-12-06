// 0039_repara_formato_relacoes.js
//
// CORREÇÃO CRÍTICA: as 7 peças foram gravadas com SQL cru e as colunas de
// RELAÇÃO receberam o id "solto" ('6yk8mzxvw0me9iz'), quando o SQLite do
// PocketBase guarda relação como JSON array ('["6yk8mzxvw0me9iz"]').
//
// EFEITO: a linha existe, mas qualquer leitura que monte o registro estoura
// "invalid memory address or nil pointer dereference" — e a tela, ao receber
// erro na listagem, mostrava "nenhum registro ainda". Ou seja: os dados
// estavam lá e o sistema dizia que não havia nada.
//
// A troca é feita no próprio SQLite, por literal, sem SELECT e sem Record.
// Idempotente: só altera o que NÃO tem colchete.
//
// Usa REPLACE e length: se a coluna já é '["..."]', não toca.

migrate(
  (app) => {
    const dono = '6yk8mzxvw0me9iz'
    const jsonDono = '["' + dono + '"]'

    // --- owner: id solto -> array JSON ---
    app
      .db()
      .newQuery(
        'UPDATE content_pieces SET owner = ' +
          "'" +
          jsonDono +
          "' " +
          "WHERE owner IS NOT NULL AND owner <> '' AND owner NOT LIKE '[%'",
      )
      .execute()

    // --- categories e target_channels: vazio -> '[]' ---
    // Coluna de relação vazia precisa ser o JSON '[]'; NULL/'' quebra a leitura.
    app
      .db()
      .newQuery(
        "UPDATE content_pieces SET categories = '[]' WHERE categories IS NULL OR categories = ''",
      )
      .execute()
    app
      .db()
      .newQuery(
        "UPDATE content_pieces SET target_channels = '[]' " +
          "WHERE target_channels IS NULL OR target_channels = ''",
      )
      .execute()

    console.log('[0039] formato de relação corrigido (owner JSON, listas vazias como [])')
  },
  (app) => {
    // down: volta o id solto, como estava antes
    app
      .db()
      .newQuery(
        'UPDATE content_pieces SET owner = ' +
          "'" +
          dono +
          "' " +
          "WHERE owner = '" +
          jsonDono.replace(/'/g, "''") +
          "'",
      )
      .execute()
  },
)
