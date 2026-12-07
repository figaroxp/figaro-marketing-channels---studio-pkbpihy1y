// Configuração declarativa dos módulos do Studio.
//
// 05/12/2026 — CORREÇÃO DE ALINHAMENTO COM O BANCO.
// O frontend oferecia valores em inglês ('approved', 'attract', 'concierge') e
// o banco declara os valores em português ('aprovado', 'Atrair', 'Concierge').
// Resultado: o Select não reconhecia o valor gravado e mostrava vazio; ao
// salvar, o PATCH era recusado com validation_invalid_value. Todo select
// abaixo foi conferido campo a campo contra o banco.
//
// 06/12/2026 — IDIOMA. Regra do Daniel, aplicada aqui e no banco:
//   backend em INGLÊS (nome de coleção, campo e valor de enum);
//   frontend em PORTUGUÊS (tudo o que a pessoa lê).
// Por isso `pillar` guarda 'opportunities' e a tela mostra
// "D — Oportunidades selecionadas" (mapa em AEC_ROTULOS).
//
// 06/12/2026 — FLUXO EDITORIAL (contrato do Figaro Gossip, levantado do
// código de produção do Core). Campos que faltavam para o artigo sair do
// rascunho: `meta_description`, `author_key`, `country_code`/`city_slug`,
// `piece` (de qual peça o artigo nasceu). O `body_blocks` agora anuncia os
// 6 tipos que o Core renderiza — e o hook `valida_estrutura` recusa o resto,
// porque tipo desconhecido NÃO dá erro no Core: o bloco simplesmente
// desaparece na página publicada.
//
// A classificação de ASSUNTO é a taxonomia (`categories`, 4 níveis), a mesma
// do Core, e vale para todos os canais. O Pilar AEC é o PAPEL no funil.
// São eixos ortogonais e nenhum dos dois é "pilar de canal".
export type CampoTipo =
  | 'text'
  | 'textarea'
  | 'numero'
  | 'data'
  | 'url'
  | 'select'
  | 'multi'
  | 'relacao'
  | 'relacao_multi'
  | 'categorias_multi'
  | 'arquivo'
  | 'bool'

export interface Campo {
  nome: string
  rotulo: string
  tipo: CampoTipo
  obrigatorio?: boolean
  opcoes?: string[]
  colecao?: string
  placeholder?: string
  larga?: boolean
  rotuloRelacao?: string
  sistema?: boolean
  /**
   * Só aceita registros ATIVOS da coleção relacionada.
   * Uma experiência esgotada ou expirada fica `inativa` — e conteúdo não se
   * faz para experiência inativa (Daniel, 06/12/2026). O registro antigo que
   * já aponta para ela continua legível; o que fica barrado é apontar de novo.
   */
  bloquearInativos?: boolean
  /**
   * Tradução do VALOR gravado para o que a pessoa lê.
   * O banco guarda o identificador; a tela mostra o rótulo.
   */
  opcoesRotulo?: Record<string, string>
  /** Tipos MIME aceitos, só para `tipo: 'arquivo'`. */
  aceita?: string
}

export interface ModuloConfig {
  colecao: string
  titulo: string
  subtitulo: string
  campoTitulo: string
  ordenar: string
  expandir?: string
  colunas: string[]
  filtros: string[]
  busca: string[]
  campos: Campo[]
}

const PILARES = ['LIVE', 'NIGHTLIFE', 'TOURISM', 'TRAVEL', 'GASTRONOMY', 'BOTTEGA 15']

// Pilar AEC = o PAPEL da peça no funil (método Atrair/Engajar/Converter).
// São 5 e são FIXOS — é enum, não texto livre. Não confundir com a
// taxonomia acima (PILARES, que apesar do nome guarda valores de categoria).
const AEC_VALORES = ['inspiration', 'culture', 'concierge', 'opportunities', 'inside']

// O banco guarda o identificador em inglês; a tela mostra o pilar em
// português. Sem este mapa, o Select abriria vazio (o valor gravado não
// estaria na lista) e o PATCH seria recusado.
const AEC_ROTULOS: Record<string, string> = {
  inspiration: 'A — Inspiração',
  culture: 'B — Cultura e entretenimento',
  concierge: 'C — Concierge explica',
  opportunities: 'D — Oportunidades selecionadas',
  inside: 'E — Figaro XP por dentro',
}
const LENTES = ['passado', 'presente', 'futuro']
const PLATAFORMAS = [
  'WhatsApp',
  'Instagram',
  'Facebook',
  'X',
  'TikTok',
  'LinkedIn',
  'Newsletter',
  'DEM',
  'Blog/Site',
]
const LINHAS = ['Figaro XP', 'MEDNESP 2027', 'Gossip', 'Bottega 15']
const LOCAIS = ['pt-BR', 'en', 'it', 'es', 'fr', 'de']
const MERCADOS = ['BR', 'IT', 'ES', 'FR', 'DE', 'Global']

export const CATEGORIAS_LISTA = PILARES
export const LOCAIS_LISTA = LOCAIS
export const LENTES_LISTA = LENTES
export const MERCADOS_LISTA = MERCADOS

const STATUS_PUBLICACAO = ['rascunho', 'aprovado', 'publicado', 'descartado']

// Licença de mídia — ESPELHO do modal "Direitos da imagem" do Core.
//
// Fonte: as 7 opções do modal, enviadas pelo Daniel em 07/12. O banco é
// backend, então o VALOR é o identificador em inglês; o RÓTULO é exatamente
// o texto que a pessoa lê no Core. Função igual → mesma pergunta, mesmo nome.
//
// CC-BY-NC e CC-BY-ND (não-comercial e sem-derivados) NÃO entram: a Figaro
// comercializa experiências, então essas licenças não servem (Lei 9.610/98).
const LICENCAS_MIDIA = [
  'figaro_commercial',
  'licensed',
  'press_kit',
  'courtesy',
  'CC_BY',
  'CC_BY_SA',
  'CC0',
]
const LICENCAS_ROTULO: Record<string, string> = {
  figaro_commercial: 'Própria (Figaro) — foto ou arte criada pela Figaro',
  licensed: 'Licenciada / comprada — banco de imagens, agência ou compra direta',
  press_kit: 'Cortesia / press kit — cedida pela marca oficial em divulgação',
  courtesy: 'Cortesia do autor — autor/artista autorizou por escrito',
  CC_BY: 'Creative Commons — CC BY (crédito + link)',
  CC_BY_SA: 'Creative Commons — CC BY-SA (crédito + link, derivados mesma licença)',
  CC0: 'Domínio público (CC0) — sem restrições, crédito recomendado',
}

export const MODULOS: Record<string, ModuloConfig> = {
  channels: {
    colecao: 'channels',
    titulo: 'Canais',
    subtitulo: 'Canais por plataforma, linha editorial e idioma.',
    campoTitulo: 'title',
    ordenar: 'code',
    colunas: ['code', 'title', 'platform', 'editorial_line', 'locale', 'has_audience'],
    filtros: ['platform', 'editorial_line', 'channel_type'],
    busca: ['title', 'notes'],
    campos: [
      {
        nome: 'code',
        rotulo: 'Canal',
        tipo: 'select',
        opcoes: ['PT', 'EN', 'IT', 'MEDNESP', 'Outro', 'DE', 'FR', 'Gossip', 'Newsletter'],
      },
      { nome: 'title', rotulo: 'Título do canal', tipo: 'text', obrigatorio: true },
      {
        nome: 'platform',
        rotulo: 'Plataforma',
        tipo: 'select',
        obrigatorio: true,
        opcoes: PLATAFORMAS,
      },
      {
        nome: 'editorial_line',
        rotulo: 'Linha editorial',
        tipo: 'select',
        obrigatorio: true,
        opcoes: LINHAS,
      },
      { nome: 'locale', rotulo: 'Idioma', tipo: 'select', obrigatorio: true, opcoes: LOCAIS },
      {
        nome: 'channel_type',
        rotulo: 'Tipo',
        tipo: 'select',
        opcoes: ['geral', 'evento', 'nicho'],
      },
      { nome: 'handle', rotulo: 'Handle', tipo: 'text' },
      { nome: 'url', rotulo: 'URL', tipo: 'url', larga: true },
      { nome: 'has_audience', rotulo: 'Tem audiência (guests)', tipo: 'bool' },
      { nome: 'notes', rotulo: 'Observações', tipo: 'textarea', larga: true },
    ],
  },

  pieces: {
    colecao: 'content_pieces',
    titulo: 'Peças',
    subtitulo: 'A ideia do conteúdo — uma por assunto, sem canal. A execução por canal vem depois.',
    campoTitulo: 'title',
    ordenar: '-created',
    expandir: 'categories,target_channels,owner,brief',
    colunas: ['group_key', 'title', 'campaign', 'pillar', 'categories', 'status'],
    filtros: ['campaign', 'status'],
    busca: ['title', 'summary', 'group_key', 'audience'],
    campos: [
      { nome: 'title', rotulo: 'Título', tipo: 'text', obrigatorio: true, larga: true },
      {
        nome: 'group_key',
        rotulo: 'Chave do grupo',
        tipo: 'text',
        placeholder: 'BF26-D1',
        larga: true,
      },
      { nome: 'summary', rotulo: 'Resumo', tipo: 'textarea', larga: true },
      {
        nome: 'campaign',
        rotulo: 'Campanha',
        tipo: 'text',
        placeholder: 'BF26 · MEDNESP',
      },
      {
        nome: 'pillar',
        rotulo: 'Pilar AEC',
        tipo: 'select',
        opcoes: AEC_VALORES,
        opcoesRotulo: AEC_ROTULOS,
      },
      { nome: 'audience', rotulo: 'Público', tipo: 'text', larga: true },
      {
        nome: 'categories',
        rotulo: 'Categoria',
        tipo: 'categorias_multi',
      },
      {
        nome: 'target_channels',
        rotulo: 'Canais previstos',
        tipo: 'relacao_multi',
        colecao: 'channels',
        rotuloRelacao: 'code',
      },
      // De qual pauta a peça nasceu. A peça é multicanal (vira post em PT,
      // EN, IT) e a pauta é a decisão editorial — ciclos de vida diferentes,
      // por isso são duas coleções ligadas, não uma fundida na outra.
      {
        nome: 'brief',
        rotulo: 'Pauta de origem',
        tipo: 'relacao',
        colecao: 'briefs',
        rotuloRelacao: 'topic',
      },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        obrigatorio: true,
        opcoes: ['ativa', 'arquivada'],
      },
      { nome: 'notes', rotulo: 'Observações', tipo: 'textarea', larga: true },
    ],
  },

  publications: {
    colecao: 'publications',
    titulo: 'Materiais',
    subtitulo: 'Peças prontas para publicar, por canal, pilar e oferta.',
    campoTitulo: 'title',
    ordenar: '-scheduled_for',
    expandir: 'channel,variant,approved_by,reviewed_by,realized_by',
    colunas: [
      'tracking_code',
      'title',
      'status',
      'pillar',
      'channel',
      'scheduled_for',
      'realized_at',
    ],
    filtros: ['status', 'validation', 'channel', 'locale'],
    busca: ['title', 'body', 'tracking_code'],
    campos: [
      { nome: 'title', rotulo: 'Título', tipo: 'text', obrigatorio: true, larga: true },
      {
        nome: 'tracking_code',
        rotulo: 'Código de rastreio',
        tipo: 'text',
        placeholder: 'BF26-PT-D4',
      },
      {
        nome: 'channel',
        rotulo: 'Canal',
        tipo: 'relacao',
        colecao: 'channels',
        rotuloRelacao: 'code',
      },
      // Publicar a versão IT de um artigo exige apontar PARA a variante: sem
      // isso a publicação pendura no artigo e não se sabe em que idioma saiu.
      {
        nome: 'variant',
        rotulo: 'Variante (idioma)',
        tipo: 'relacao',
        colecao: 'variants',
        rotuloRelacao: 'locale',
      },
      { nome: 'locale', rotulo: 'Idioma publicado', tipo: 'select', opcoes: LOCAIS },
      { nome: 'scheduled_for', rotulo: 'Data prevista', tipo: 'data' },
      {
        nome: 'scheduled_time',
        rotulo: 'Hora sugerida',
        tipo: 'text',
        placeholder: '18:00',
      },
      { nome: 'body', rotulo: 'Texto', tipo: 'textarea', larga: true },
      {
        nome: 'pillar',
        rotulo: 'Pilar AEC',
        tipo: 'select',
        opcoes: AEC_VALORES,
        opcoesRotulo: AEC_ROTULOS,
      },
      {
        nome: 'aec_goal',
        rotulo: 'Objetivo AEC',
        tipo: 'select',
        opcoes: ['Atrair', 'Engajar', 'Converter'],
      },
      {
        nome: 'funnel_stage',
        rotulo: 'Estágio do funil',
        tipo: 'select',
        opcoes: ['Topo', 'Meio', 'Fundo', 'Fechamento'],
      },
      {
        nome: 'click_destination',
        rotulo: 'Destino do clique',
        tipo: 'select',
        opcoes: ['Concierge', 'Platform', 'Afiliado', 'Nenhum'],
      },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        obrigatorio: true,
        opcoes: STATUS_PUBLICACAO,
      },
      {
        nome: 'validation',
        rotulo: 'Validação',
        tipo: 'select',
        opcoes: ['confirmado', 'em análise', 'pendente'],
      },
      { nome: 'source', rotulo: 'Fonte', tipo: 'textarea', larga: true },
      { nome: 'notes', rotulo: 'Observações', tipo: 'textarea', larga: true },
      { nome: 'asset', rotulo: 'Artigo vinculado', tipo: 'relacao', colecao: 'assets' },
      { nome: 'category_slugs', rotulo: 'Categorias (texto)', tipo: 'text', larga: true },
      // ── Decisão ────────────────────────────────────────────────────
      // `review_note` é o canal do "não aprovado": o motivo fica no
      // registro e é o que quem produziu lê ao reabrir (0065).
      {
        nome: 'review_note',
        rotulo: 'Motivo / observação da decisão',
        tipo: 'textarea',
        larga: true,
      },
      { nome: 'revision', rotulo: 'Revisões', tipo: 'numero', sistema: true },
      {
        nome: 'approved_by',
        rotulo: 'Aprovado por',
        tipo: 'relacao',
        colecao: 'users',
        rotuloRelacao: 'name',
        sistema: true,
      },
      { nome: 'approved_at', rotulo: 'Aprovado em', tipo: 'data', sistema: true },
      {
        nome: 'reviewed_by',
        rotulo: 'Decidido por',
        tipo: 'relacao',
        colecao: 'users',
        rotuloRelacao: 'name',
        sistema: true,
      },
      { nome: 'reviewed_at', rotulo: 'Decidido em', tipo: 'data', sistema: true },
      // ── Realizado ──────────────────────────────────────────────────
      // `realized_at` não é `published_at`: o segundo é quando o status
      // virou `publicado`; o primeiro é quando a pessoa CONFIRMA que colou
      // e agendou no canal. É essa diferença que mede o ritmo real.
      { nome: 'realized_at', rotulo: 'Realizado em', tipo: 'data' },
      { nome: 'realized_note', rotulo: 'Observação do realizado', tipo: 'textarea', larga: true },
      {
        nome: 'realized_by',
        rotulo: 'Realizado por',
        tipo: 'relacao',
        colecao: 'users',
        rotuloRelacao: 'name',
        sistema: true,
      },
      { nome: 'published_at', rotulo: 'Publicado em', tipo: 'data', sistema: true },
      // Para onde a peça aponta depois de publicada no site.
      { nome: 'core_article_id', rotulo: 'ID no Core', tipo: 'text', sistema: true },
      { nome: 'core_url', rotulo: 'URL no Core', tipo: 'url', larga: true, sistema: true },
      { nome: 'views', rotulo: 'Visualizações', tipo: 'numero' },
      { nome: 'reactions', rotulo: 'Reações', tipo: 'numero' },
      { nome: 'clicks', rotulo: 'Cliques', tipo: 'numero' },
      { nome: 'conversations', rotulo: 'Conversas geradas', tipo: 'numero' },
      { nome: 'sync_pending', rotulo: 'Pendente de sync', tipo: 'bool', sistema: true },
    ],
  },

  experiences: {
    colecao: 'experiences',
    titulo: 'Experiências',
    subtitulo:
      'O que o guest vive: espetáculo, hotel, tour, restaurante. Uma experiência pode existir sem nenhuma oferta.',
    campoTitulo: 'title',
    ordenar: '-created',
    expandir: 'categories,owner',
    colunas: ['title', 'source', 'status', 'partner'],
    filtros: ['source', 'status'],
    busca: ['title', 'summary', 'partner'],
    campos: [
      { nome: 'title', rotulo: 'Título', tipo: 'text', obrigatorio: true, larga: true },
      { nome: 'summary', rotulo: 'Resumo', tipo: 'textarea', larga: true },
      { nome: 'partner', rotulo: 'Partner', tipo: 'text' },
      {
        nome: 'source',
        rotulo: 'Origem',
        tipo: 'select',
        opcoes: ['core', 'partner_api', 'affiliate'],
        opcoesRotulo: {
          core: 'Core (catálogo próprio)',
          partner_api: 'API de partner',
          affiliate: 'Afiliado',
        },
      },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        opcoes: ['ativa', 'inativa'],
        opcoesRotulo: {
          ativa: 'Ativa',
          inativa: 'Inativa (esgotada ou expirada)',
        },
      },
      { nome: 'categories', rotulo: 'Categoria', tipo: 'categorias_multi' },
      { nome: 'notes', rotulo: 'Observações', tipo: 'textarea', larga: true },
    ],
  },

  offers: {
    colecao: 'offers',
    titulo: 'Ofertas',
    subtitulo: 'A condição comercial de um recorte da experiência: seção, quarto, data, tarifa.',
    campoTitulo: 'title',
    ordenar: '-book_by',
    expandir: 'experience',
    colunas: ['title', 'experience', 'partner', 'discount_label', 'book_by', 'status'],
    filtros: ['benefit_type', 'status', 'source_kind'],
    busca: ['title', 'partner', 'product'],
    campos: [
      // Sem `obrigatorio`: as 16 ofertas existentes não têm título e o banco
      // também não exige. Vira obrigatório quando a base estiver preenchida.
      { nome: 'title', rotulo: 'Título', tipo: 'text', larga: true },
      {
        nome: 'experience',
        rotulo: 'Experiência',
        tipo: 'relacao',
        colecao: 'experiences',
        rotuloRelacao: 'title',
        bloquearInativos: true,
      },
      { nome: 'partner', rotulo: 'Partner', tipo: 'text', obrigatorio: true },
      { nome: 'product', rotulo: 'Produto', tipo: 'text', obrigatorio: true, larga: true },
      { nome: 'discount_label', rotulo: 'Desconto', tipo: 'text', placeholder: 'até 68%' },
      {
        nome: 'benefit_type',
        rotulo: 'Tipo de benefício',
        tipo: 'select',
        obrigatorio: true,
        opcoes: ['Desconto ao guest', 'Comissão B2B', 'Cortesia', 'Sorteio/Incentivo'],
      },
      { nome: 'category_slug', rotulo: 'Categoria', tipo: 'text' },
      { nome: 'book_by', rotulo: 'Reservar até', tipo: 'data' },
      { nome: 'travel_until', rotulo: 'Viajar até', tipo: 'data' },
      { nome: 'restrictions', rotulo: 'Restrições', tipo: 'textarea', larga: true },
      {
        nome: 'source_kind',
        rotulo: 'Origem',
        tipo: 'select',
        opcoes: ['E-mail', 'Portal de afiliado', 'Web', 'Direto do partner'],
      },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        opcoes: ['novo', 'usado', 'expirado', 'descartado'],
      },
      { nome: 'used_at', rotulo: 'Usado em', tipo: 'data' },
    ],
  },

  metrics: {
    colecao: 'metrics',
    titulo: 'Métricas',
    subtitulo: 'Série histórica por publicação — cada coleta é uma linha.',
    campoTitulo: 'notes',
    ordenar: '-captured_at',
    expandir: 'publication',
    colunas: ['captured_at', 'publication', 'views', 'reactions', 'clicks', 'conversations'],
    filtros: [],
    busca: ['notes'],
    campos: [
      {
        nome: 'publication',
        rotulo: 'Publicação',
        tipo: 'relacao',
        colecao: 'publications',
        rotuloRelacao: 'tracking_code',
        obrigatorio: true,
      },
      { nome: 'captured_at', rotulo: 'Coletado em', tipo: 'data', obrigatorio: true },
      { nome: 'views', rotulo: 'Visualizações', tipo: 'numero' },
      { nome: 'reactions', rotulo: 'Reações', tipo: 'numero' },
      { nome: 'clicks', rotulo: 'Cliques', tipo: 'numero' },
      { nome: 'conversations', rotulo: 'Conversas', tipo: 'numero' },
      { nome: 'categories', rotulo: 'Categorias', tipo: 'categorias_multi' },
      { nome: 'notes', rotulo: 'Observações', tipo: 'textarea', larga: true },
    ],
  },

  briefs: {
    colecao: 'briefs',
    titulo: 'Pautas',
    subtitulo: 'A decisão editorial: o que entra, para qual mercado e até quando.',
    campoTitulo: 'topic',
    ordenar: '-created',
    expandir: 'sources,channels,categories',
    colunas: ['topic', 'category', 'lens', 'markets', 'status', 'due_at'],
    filtros: ['status', 'category', 'priority'],
    busca: ['topic', 'angle', 'character', 'keywords'],
    campos: [
      { nome: 'topic', rotulo: 'Tema', tipo: 'text', obrigatorio: true, larga: true },
      { nome: 'angle', rotulo: 'Ângulo', tipo: 'textarea', larga: true },
      { nome: 'category', rotulo: 'Categoria', tipo: 'select', opcoes: PILARES },
      { nome: 'categories', rotulo: 'Categorias (taxonomia)', tipo: 'categorias_multi' },
      {
        nome: 'pillar',
        rotulo: 'Pilar AEC',
        tipo: 'select',
        opcoes: AEC_VALORES,
        opcoesRotulo: AEC_ROTULOS,
      },
      { nome: 'lens', rotulo: 'Lente', tipo: 'select', opcoes: LENTES },
      { nome: 'markets', rotulo: 'Mercados', tipo: 'multi', opcoes: MERCADOS },
      { nome: 'locale', rotulo: 'Idioma-alvo', tipo: 'select', opcoes: LOCAIS },
      { nome: 'character', rotulo: 'Personagem', tipo: 'text' },
      { nome: 'expansion', rotulo: 'Expansão', tipo: 'textarea', larga: true },
      { nome: 'keywords', rotulo: 'Palavras-chave', tipo: 'text', larga: true },
      // A janela é do EVENTO (quando acontece); o prazo é da redação.
      { nome: 'window_start', rotulo: 'Evento começa', tipo: 'data' },
      { nome: 'window_end', rotulo: 'Evento termina', tipo: 'data' },
      { nome: 'due_at', rotulo: 'Pauta pronta até', tipo: 'data' },
      {
        nome: 'priority',
        rotulo: 'Prioridade',
        tipo: 'select',
        opcoes: ['alta', 'média', 'baixa'],
      },
      { nome: 'sources', rotulo: 'Fontes', tipo: 'relacao_multi', colecao: 'sources' },
      {
        nome: 'channels',
        rotulo: 'Canais',
        tipo: 'relacao_multi',
        colecao: 'channels',
        rotuloRelacao: 'code',
      },
      { nome: 'criteria_score', rotulo: 'Critérios OK', tipo: 'numero' },
      {
        nome: 'signal_source',
        rotulo: 'Origem do sinal',
        tipo: 'select',
        opcoes: ['figaro_trend', 'engajamento', 'fonte', 'manual'],
      },
      { nome: 'signal_detail', rotulo: 'Detalhe do sinal', tipo: 'textarea', larga: true },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        obrigatorio: true,
        opcoes: ['sugerida', 'aprovada', 'em teste', 'aprovada Core', 'descartada'],
      },
      { nome: 'week', rotulo: 'Semana', tipo: 'data' },
      { nome: 'discard_reason', rotulo: 'Motivo do descarte', tipo: 'textarea', larga: true },
    ],
  },

  assets: {
    colecao: 'assets',
    titulo: 'Artigos',
    subtitulo: 'Peça canônica que alimenta publicações e traduções.',
    campoTitulo: 'title',
    ordenar: '-created',
    expandir: 'channels,categories,piece,brief',
    colunas: ['title', 'format', 'category', 'status', 'core_status'],
    filtros: ['status', 'format', 'category'],
    busca: ['title', 'body', 'proposed_slug'],
    campos: [
      { nome: 'title', rotulo: 'Título', tipo: 'text', obrigatorio: true, larga: true },
      { nome: 'subtitle', rotulo: 'Subtítulo', tipo: 'text', larga: true },
      // Obrigatório no Core (≤160) — é o que falta para o artigo sair de
      // rascunho. O campo tem max=160 no banco.
      {
        nome: 'meta_description',
        rotulo: 'Meta description',
        tipo: 'text',
        placeholder: 'até 160 caracteres',
        larga: true,
      },
      {
        nome: 'format',
        rotulo: 'Formato',
        tipo: 'select',
        opcoes: ['news', 'guide', 'interview', 'list', 'opinion', 'review'],
      },
      { nome: 'category', rotulo: 'Categoria', tipo: 'select', obrigatorio: true, opcoes: PILARES },
      { nome: 'subcategory', rotulo: 'Subcategoria', tipo: 'text' },
      { nome: 'categories', rotulo: 'Categorias (taxonomia)', tipo: 'categorias_multi' },
      {
        nome: 'channels',
        rotulo: 'Canais',
        tipo: 'relacao_multi',
        colecao: 'channels',
        rotuloRelacao: 'code',
      },
      { nome: 'author', rotulo: 'Autor', tipo: 'text' },
      // O Core usa author_id (FK de gossip.members, com is_ai). Um valor
      // fechado evita adivinhar o membro na hora de publicar.
      {
        nome: 'author_key',
        rotulo: 'Autor no Core',
        tipo: 'select',
        opcoes: ['figaro', 'figaro-ai'],
        opcoesRotulo: { figaro: 'Figaro (humano)', 'figaro-ai': 'Figaro AI' },
      },
      { nome: 'lens', rotulo: 'Lente', tipo: 'select', opcoes: LENTES },
      { nome: 'country', rotulo: 'País', tipo: 'text' },
      { nome: 'country_code', rotulo: 'País (ISO-2)', tipo: 'text', placeholder: 'IT' },
      { nome: 'city', rotulo: 'Cidade', tipo: 'text' },
      { nome: 'city_slug', rotulo: 'Cidade (slug do Core)', tipo: 'text', placeholder: 'milano' },
      { nome: 'tags', rotulo: 'Tags', tipo: 'text', larga: true },
      {
        nome: 'proposed_slug',
        rotulo: 'Slug proposto',
        tipo: 'text',
        obrigatorio: true,
        larga: true,
      },
      { nome: 'core_slug', rotulo: 'Slug no Core', tipo: 'text' },
      // `body` é texto corrido de leitura humana; `body_blocks` é a verdade
      // que vai ao Core. Os dois existem porque o editor precisa dos dois,
      // mas o hook valida os blocos e é deles que sai a página publicada.
      { nome: 'body', rotulo: 'Corpo (texto corrido)', tipo: 'textarea', larga: true },
      {
        nome: 'body_blocks',
        rotulo: 'Blocos (JSON) — text · heading · image · quote · cta · video',
        tipo: 'textarea',
        placeholder:
          '[{"type":"text","content":"<p>Parágrafo</p>"},{"type":"heading","level":2,"content":"Seção"}]',
        larga: true,
      },
      { nome: 'reading_time', rotulo: 'Tempo de leitura', tipo: 'numero' },
      { nome: 'evergreen', rotulo: 'Evergreen', tipo: 'bool' },
      { nome: 'sponsored', rotulo: 'Patrocinado', tipo: 'bool' },
      { nome: 'has_cta', rotulo: 'Tem CTA', tipo: 'bool' },
      { nome: 'cta_type', rotulo: 'Tipo de CTA', tipo: 'text' },
      { nome: 'cta_key', rotulo: 'Chave do CTA', tipo: 'text' },
      { nome: 'cta_url', rotulo: 'URL do CTA', tipo: 'url', larga: true },
      // De qual peça o artigo nasceu: é a ligação que diz a origem.
      {
        nome: 'piece',
        rotulo: 'Peça de origem',
        tipo: 'relacao',
        colecao: 'content_pieces',
        rotuloRelacao: 'title',
      },
      {
        nome: 'brief',
        rotulo: 'Pauta',
        tipo: 'relacao',
        colecao: 'briefs',
        rotuloRelacao: 'topic',
      },
      // ── Linhagem de IA ─────────────────────────────────────────
      // O Core guarda "qual skill e qual versão de prompt geraram o
      // conteúdo" — é a auditoria de "o que foi escrito por IA e com qual
      // regra". O Worker já envia os dois; sem estes campos na tela eles
      // viajavam vazios.
      {
        nome: 'skill',
        rotulo: 'Skill que gerou (IA)',
        tipo: 'text',
        placeholder: 'ex.: carrossel-instagram',
        larga: true,
      },
      {
        nome: 'prompt_version',
        rotulo: 'Versão do prompt',
        tipo: 'text',
        placeholder: 'ex.: v3',
      },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        obrigatorio: true,
        opcoes: ['pauta', 'rascunho', 'em teste', 'pronto Core', 'publicado', 'arquivado'],
      },
      {
        nome: 'core_status',
        rotulo: 'Status no Core',
        tipo: 'select',
        opcoes: ['draft', 'scheduled', 'published', 'archived'],
      },
      { nome: 'core_article_id', rotulo: 'ID no Core', tipo: 'text' },
      { nome: 'published_at', rotulo: 'Publicado em', tipo: 'data' },
      { nome: 'url', rotulo: 'URL', tipo: 'url', larga: true },
      { nome: 'notes', rotulo: 'Observações', tipo: 'textarea', larga: true },
      { nome: 'sync_pending', rotulo: 'Pendente de sync', tipo: 'bool', sistema: true },
    ],
  },

  variants: {
    colecao: 'variants',
    titulo: 'Traduções',
    subtitulo: 'Variantes por idioma de cada artigo.',
    campoTitulo: 'title',
    ordenar: '-created',
    expandir: 'asset,reviewed_by',
    colunas: ['title', 'locale', 'asset', 'translation_tool', 'status'],
    filtros: ['locale', 'status', 'translation_tool'],
    busca: ['title', 'body'],
    campos: [
      {
        nome: 'asset',
        rotulo: 'Artigo',
        tipo: 'relacao',
        colecao: 'assets',
        rotuloRelacao: 'title',
        obrigatorio: true,
      },
      { nome: 'locale', rotulo: 'Idioma', tipo: 'select', obrigatorio: true, opcoes: LOCAIS },
      { nome: 'title', rotulo: 'Título', tipo: 'text', larga: true },
      { nome: 'subtitle', rotulo: 'Subtítulo', tipo: 'text', larga: true },
      // SEO é por idioma: a meta do artigo original não serve traduzida.
      {
        nome: 'meta_description',
        rotulo: 'Meta description',
        tipo: 'text',
        placeholder: 'até 160 caracteres',
        larga: true,
      },
      // O Core hoje tem UM slug para todos os idiomas (lacuna conhecida).
      // Guardar o proposto por idioma aqui evita backfill quando ele passar a
      // aceitar slug por locale.
      { nome: 'proposed_slug', rotulo: 'Slug proposto (idioma)', tipo: 'text' },
      { nome: 'localized_slug', rotulo: 'Slug publicado', tipo: 'text' },
      { nome: 'body', rotulo: 'Corpo', tipo: 'textarea', larga: true },
      { nome: 'body_blocks', rotulo: 'Blocos', tipo: 'textarea', larga: true },
      { nome: 'tags', rotulo: 'Tags', tipo: 'text', larga: true },
      { nome: 'reading_time', rotulo: 'Tempo de leitura', tipo: 'numero' },
      {
        nome: 'translation_source',
        rotulo: 'Origem da tradução',
        tipo: 'select',
        opcoes: ['deepl', 'humano', 'deepl+revisão'],
      },
      {
        nome: 'translation_tool',
        rotulo: 'Ferramenta',
        tipo: 'select',
        opcoes: ['deepl', 'humano', 'deepl+revisao'],
      },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        obrigatorio: true,
        opcoes: ['machine', 'revisado', 'aprovado', 'com problema'],
      },
      { nome: 'adjustments', rotulo: 'Ajustes', tipo: 'textarea', larga: true },
      {
        nome: 'reviewed_by',
        rotulo: 'Revisado por',
        tipo: 'relacao',
        colecao: 'users',
        rotuloRelacao: 'name',
      },
      { nome: 'reviewed_at', rotulo: 'Revisado em', tipo: 'data' },
      { nome: 'published_at', rotulo: 'Publicado em', tipo: 'data' },
    ],
  },

  media: {
    colecao: 'media',
    titulo: 'Mídias',
    subtitulo: 'Imagens com licença, crédito e direitos registrados.',
    campoTitulo: 'caption',
    ordenar: '-created',
    expandir: 'asset,channel',
    colunas: ['caption', 'slot', 'license_type', 'asset', 'created'],
    filtros: ['slot', 'license_type', 'kind'],
    busca: ['caption', 'alt', 'credit', 'photographer'],
    campos: [
      {
        nome: 'asset',
        rotulo: 'Artigo',
        tipo: 'relacao',
        colecao: 'assets',
        rotuloRelacao: 'title',
      },
      {
        nome: 'publication',
        rotulo: 'Publicação',
        tipo: 'relacao',
        colecao: 'publications',
        rotuloRelacao: 'tracking_code',
      },
      {
        nome: 'channel',
        rotulo: 'Canal',
        tipo: 'relacao',
        colecao: 'channels',
        rotuloRelacao: 'code',
      },
      // ── arquivo e tipo (o Core separa foto de vídeo) ──────────────
      {
        nome: 'kind',
        rotulo: 'Tipo de mídia',
        tipo: 'select',
        opcoes: ['photo', 'video'],
        opcoesRotulo: { photo: 'Foto (upload)', video: 'Vídeo (upload ou link)' },
        obrigatorio: true,
      },
      // Foto: SEMPRE upload. Vídeo: upload OU link. O hook recusa o resto —
      // é a regra "para fotos sempre upload sem URL".
      {
        nome: 'file',
        rotulo: 'Arquivo (foto obrigatória; vídeo opcional se houver link)',
        tipo: 'arquivo',
        aceita:
          'image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic,image/tiff,video/mp4,video/quicktime,video/webm,video/x-msvideo,video/x-matroska,video/mpeg,video/x-ms-wmv,video/x-flv,video/3gpp',
        larga: true,
      },
      { nome: 'video_url', rotulo: 'Link do vídeo (só vídeo)', tipo: 'url', larga: true },
      {
        nome: 'format',
        rotulo: 'Formato',
        tipo: 'select',
        opcoes: [
          'JPG',
          'PNG',
          'WebP',
          'GIF',
          'AVIF',
          'HEIC',
          'TIFF',
          'BMP',
          'MP4',
          'MOV',
          'WebM',
          'AVI',
          'MKV',
          'MPEG',
          'WMV',
          'FLV',
          '3GP',
        ],
      },
      { nome: 'width', rotulo: 'Largura (px)', tipo: 'numero' },
      { nome: 'height', rotulo: 'Altura (px)', tipo: 'numero' },
      { nome: 'alt', rotulo: 'Texto alternativo', tipo: 'text', larga: true },
      { nome: 'caption', rotulo: 'Legenda', tipo: 'textarea', larga: true },

      // ── DIREITOS DA IMAGEM — espelho do modal do Core ───────────────
      {
        nome: 'license_type',
        rotulo: 'Origem / licença',
        tipo: 'select',
        opcoes: LICENCAS_MIDIA,
        opcoesRotulo: LICENCAS_ROTULO,
        obrigatorio: true,
      },
      // CC BY e CC BY-SA exigem autor E link. CC0 não exige (crédito é
      // recomendado). O hook valida — sem isso o crédito sai errado no site.
      { nome: 'photographer', rotulo: 'Autor / fotógrafo', tipo: 'text' },
      { nome: 'license_ref', rotulo: 'Link da licença', tipo: 'url', larga: true },
      {
        nome: 'credit',
        rotulo: 'Crédito (opcional)',
        tipo: 'text',
        larga: true,
        placeholder: 'Ex.: Foto: Ana Costa / Divulgação',
      },
      {
        nome: 'source_url',
        rotulo: 'URL da fonte (opcional)',
        tipo: 'url',
        larga: true,
        placeholder: 'https://...',
      },
      {
        nome: 'rights_guaranteed',
        rotulo:
          'Confirmo que possuo autorização escrita ou licença para uso comercial desta mídia pela Figaro XP',
        tipo: 'bool',
      },
      {
        nome: 'ai_generated',
        rotulo: 'Esta imagem foi gerada ou editada por inteligência artificial',
        tipo: 'bool',
      },
      { nome: 'ai_tool', rotulo: 'Ferramenta de IA (obrigatória se IA)', tipo: 'text' },

      // ── onde a mídia entra ───────────────────────────────────────────
      {
        nome: 'slot',
        rotulo: 'Posição no artigo',
        tipo: 'select',
        opcoes: ['capa', 'corpo', 'cta', 'avatar'],
        opcoesRotulo: {
          capa: 'Capa',
          corpo: 'Corpo do texto',
          cta: 'Bloco de CTA',
          avatar: 'Avatar',
        },
      },
      { nome: 'sort_order', rotulo: 'Ordem no texto', tipo: 'numero' },
      { nome: 'sha256', rotulo: 'Hash SHA-256 (auditoria)', tipo: 'text' },
      {
        nome: 'surface',
        rotulo: 'Superfície de exibição',
        tipo: 'relacao',
        colecao: 'image_surface_specs',
        rotuloRelacao: 'code',
      },
      { nome: 'categories', rotulo: 'Categorias', tipo: 'categorias_multi' },
    ],
  },

  seo_audits: {
    colecao: 'seo_audits',
    titulo: 'Auditoria SEO',
    subtitulo: 'Checagens de SEO por artigo e idioma — cada rodada é uma linha.',
    campoTitulo: 'asset',
    ordenar: '-run_at',
    expandir: 'asset,variant',
    colunas: ['run_at', 'asset', 'locale', 'score', 'status'],
    filtros: ['locale', 'status'],
    busca: ['suggestions'],
    campos: [
      {
        nome: 'asset',
        rotulo: 'Artigo',
        tipo: 'relacao',
        colecao: 'assets',
        rotuloRelacao: 'title',
        obrigatorio: true,
      },
      {
        nome: 'variant',
        rotulo: 'Variante',
        tipo: 'relacao',
        colecao: 'variants',
        rotuloRelacao: 'locale',
      },
      { nome: 'locale', rotulo: 'Idioma', tipo: 'select', obrigatorio: true, opcoes: LOCAIS },
      { nome: 'run_at', rotulo: 'Rodada', tipo: 'data', obrigatorio: true },
      { nome: 'published', rotulo: 'Publicado', tipo: 'bool' },
      { nome: 'title_ok', rotulo: 'Título próprio', tipo: 'bool' },
      { nome: 'vocabulary_ok', rotulo: 'Vocabulário', tipo: 'bool' },
      { nome: 'fixed_strings_ok', rotulo: 'Strings fixas', tipo: 'bool' },
      { nome: 'tags_ok', rotulo: 'Tags', tipo: 'bool' },
      { nome: 'cta_ok', rotulo: 'CTA', tipo: 'bool' },
      { nome: 'hreflang_ok', rotulo: 'Hreflang', tipo: 'bool' },
      { nome: 'locale_slug_ok', rotulo: 'Slug do idioma', tipo: 'bool' },
      { nome: 'meta_length_ok', rotulo: 'Tamanho da meta', tipo: 'bool' },
      { nome: 'lang_attr_ok', rotulo: 'Atributo lang', tipo: 'bool' },
      { nome: 'score', rotulo: 'Score', tipo: 'numero' },
      { nome: 'issues', rotulo: 'Problemas (JSON)', tipo: 'textarea', larga: true },
      { nome: 'suggestions', rotulo: 'Sugestões', tipo: 'textarea', larga: true },
      { nome: 'status', rotulo: 'Status', tipo: 'select', opcoes: ['ok', 'corrigir', 'corrigido'] },
    ],
  },

  core_readiness: {
    colecao: 'core_readiness',
    titulo: 'Prontidão Core',
    subtitulo: 'Checklist para o artigo ir ao Core Engine.',
    campoTitulo: 'asset',
    ordenar: '-executed_at',
    expandir: 'asset',
    colunas: ['asset', 'status', 'score', 'executed_at'],
    filtros: ['status'],
    busca: ['blockers'],
    campos: [
      {
        nome: 'asset',
        rotulo: 'Artigo',
        tipo: 'relacao',
        colecao: 'assets',
        rotuloRelacao: 'title',
        obrigatorio: true,
      },
      { nome: 'title_ok', rotulo: 'Título', tipo: 'bool' },
      { nome: 'subtitle_ok', rotulo: 'Subtítulo', tipo: 'bool' },
      { nome: 'meta_ok', rotulo: 'Meta description', tipo: 'bool' },
      { nome: 'category_ok', rotulo: 'Categoria', tipo: 'bool' },
      { nome: 'author_ok', rotulo: 'Autor', tipo: 'bool' },
      { nome: 'image_rights_ok', rotulo: 'Direitos de imagem', tipo: 'bool' },
      { nome: 'en_slug_ok', rotulo: 'Slug em inglês', tipo: 'bool' },
      { nome: 'unique_slug_ok', rotulo: 'Slug único', tipo: 'bool' },
      { nome: 'country_city_ok', rotulo: 'País e cidade', tipo: 'bool' },
      { nome: 'format_ok', rotulo: 'Formato', tipo: 'bool' },
      { nome: 'normalized_tags_ok', rotulo: 'Tags normalizadas', tipo: 'bool' },
      // O primeiro que barra de verdade: bloco inválido não dá erro no Core,
      // o bloco some da página.
      { nome: 'valid_blocks_ok', rotulo: 'Blocos válidos', tipo: 'bool' },
      { nome: 'score', rotulo: 'Score', tipo: 'numero' },
      { nome: 'status', rotulo: 'Status', tipo: 'select', opcoes: ['pronto', 'pendente'] },
      { nome: 'blockers', rotulo: 'Bloqueios', tipo: 'textarea', larga: true },
      { nome: 'executed_at', rotulo: 'Executado em', tipo: 'data' },
    ],
  },

  glossary: {
    colecao: 'glossary',
    titulo: 'Glossário',
    subtitulo: 'Vocabulário canônico, termos proibidos e títulos oficiais.',
    campoTitulo: 'term',
    ordenar: 'term',
    colunas: ['term', 'kind', 'canonical_term', 'locale'],
    filtros: ['kind', 'locale'],
    busca: ['term', 'definition'],
    campos: [
      { nome: 'term', rotulo: 'Termo', tipo: 'text', obrigatorio: true },
      {
        nome: 'kind',
        rotulo: 'Tipo',
        tipo: 'select',
        obrigatorio: true,
        opcoes: ['não-traduzir', 'canônico', 'proibido', 'título oficial', 'pilar'],
      },
      { nome: 'canonical_term', rotulo: 'Equivalente canônico', tipo: 'text' },
      { nome: 'locale', rotulo: 'Idioma', tipo: 'select', opcoes: LOCAIS },
      { nome: 'definition', rotulo: 'Definição', tipo: 'textarea', larga: true },
      { nome: 'rule', rotulo: 'Regra de uso', tipo: 'textarea', larga: true },
      { nome: 'label_en', rotulo: 'Rótulo EN', tipo: 'text' },
      { nome: 'label_it', rotulo: 'Rótulo IT', tipo: 'text' },
      { nome: 'label_fr', rotulo: 'Rótulo FR', tipo: 'text' },
      { nome: 'label_es', rotulo: 'Rótulo ES', tipo: 'text' },
      { nome: 'label_de', rotulo: 'Rótulo DE', tipo: 'text' },
    ],
  },

  categories: {
    colecao: 'categories',
    titulo: 'Taxonomia',
    subtitulo: 'Árvore de categorias do documento (jul/2026).',
    campoTitulo: 'label_pt',
    ordenar: 'sort_order',
    expandir: 'parent',
    colunas: ['label_pt', 'slug', 'level', 'parent', 'sort_order'],
    filtros: ['level'],
    busca: ['label_pt', 'label_en', 'slug'],
    campos: [
      { nome: 'slug', rotulo: 'Slug', tipo: 'text', obrigatorio: true, larga: true },
      {
        nome: 'level',
        rotulo: 'Nível',
        tipo: 'select',
        obrigatorio: true,
        opcoes: ['macro', 'category', 'subcategory', 'segment'],
      },
      {
        nome: 'parent',
        rotulo: 'Pai',
        tipo: 'relacao',
        colecao: 'categories',
        rotuloRelacao: 'label_pt',
      },
      { nome: 'label_pt', rotulo: 'Rótulo PT', tipo: 'text', obrigatorio: true },
      { nome: 'label_en', rotulo: 'Rótulo EN', tipo: 'text' },
      { nome: 'label_it', rotulo: 'Rótulo IT', tipo: 'text' },
      { nome: 'label_fr', rotulo: 'Rótulo FR', tipo: 'text' },
      { nome: 'label_es', rotulo: 'Rótulo ES', tipo: 'text' },
      { nome: 'label_de', rotulo: 'Rótulo DE', tipo: 'text' },
      { nome: 'sort_order', rotulo: 'Ordem', tipo: 'numero' },
    ],
  },

  sources: {
    colecao: 'sources',
    titulo: 'Fontes',
    subtitulo: 'Fontes de pauta com confiabilidade registrada.',
    campoTitulo: 'title',
    ordenar: 'title',
    expandir: 'categories',
    colunas: ['title', 'source_type', 'reliability', 'last_checked_at', 'status'],
    filtros: ['source_type', 'reliability', 'status'],
    busca: ['title', 'notes'],
    campos: [
      { nome: 'title', rotulo: 'Título', tipo: 'text', obrigatorio: true, larga: true },
      { nome: 'url', rotulo: 'URL', tipo: 'url', obrigatorio: true, larga: true },
      {
        nome: 'source_type',
        rotulo: 'Tipo',
        tipo: 'select',
        opcoes: ['venue', 'festival', 'teatro', 'agenda', 'veículo', 'API', 'oficial'],
      },
      { nome: 'market', rotulo: 'Mercado', tipo: 'multi', opcoes: MERCADOS },
      { nome: 'category', rotulo: 'Categoria', tipo: 'select', opcoes: PILARES },
      { nome: 'categories', rotulo: 'Categorias (taxonomia)', tipo: 'categorias_multi' },
      {
        nome: 'reliability',
        rotulo: 'Confiabilidade',
        tipo: 'select',
        opcoes: ['alta', 'média', 'a confirmar'],
      },
      { nome: 'last_checked_at', rotulo: 'Última verificação', tipo: 'data' },
      { nome: 'status', rotulo: 'Status', tipo: 'select', opcoes: ['ativa', 'instável', 'morta'] },
      { nome: 'notes', rotulo: 'Observações', tipo: 'textarea', larga: true },
    ],
  },

  decisions: {
    colecao: 'decisions',
    titulo: 'Decisões',
    subtitulo: 'Registro das decisões que orientam o conteúdo e a operação.',
    campoTitulo: 'title',
    ordenar: '-decided_at',
    expandir: 'categories',
    colunas: ['decided_at', 'topic', 'title', 'categories', 'status'],
    filtros: ['topic', 'status'],
    busca: ['title', 'decision', 'rationale'],
    campos: [
      { nome: 'title', rotulo: 'Título', tipo: 'text', obrigatorio: true },
      { nome: 'decided_at', rotulo: 'Data', tipo: 'data', obrigatorio: true },
      {
        nome: 'topic',
        rotulo: 'Tema',
        tipo: 'select',
        obrigatorio: true,
        opcoes: [
          'Estratégia',
          'Pauta',
          'Horário',
          'Idioma',
          'Oferta',
          'Tom de voz',
          'Segmentação',
          'Operação',
          'Ferramenta',
          'Conteúdo',
          'Tradução',
          'SEO',
        ],
      },
      { nome: 'decision', rotulo: 'Decisão', tipo: 'textarea', obrigatorio: true, larga: true },
      { nome: 'rationale', rotulo: 'Motivo', tipo: 'textarea', larga: true },
      { nome: 'alternatives', rotulo: 'Alternativas descartadas', tipo: 'textarea', larga: true },
      { nome: 'categories', rotulo: 'Categorias (taxonomia)', tipo: 'categorias_multi' },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        opcoes: ['ativa', 'revisar', 'substituída'],
      },
    ],
  },
}
