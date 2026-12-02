// Configuração declarativa dos módulos do Studio: cada coleção com seus
// campos (para o formulário), colunas da lista, filtros e busca.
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
  | 'bool'

export interface Campo {
  nome: string
  rotulo: string
  tipo: CampoTipo
  obrigatorio?: boolean
  opcoes?: string[]
  /** coleção apontada por campos tipo 'relacao' */
  colecao?: string
  placeholder?: string
  /** textarea larga (ocupa a linha inteira) */
  larga?: boolean
  /** exibido no lugar do id na coluna/formulário de relação (ex: canais → nome) */
  rotuloRelacao?: string
  /** campo de sistema: aparece na lista, não entra no formulário (ex: sync_pending) */
  sistema?: boolean
}

export interface ModuloConfig {
  colecao: string
  titulo: string
  subtitulo: string
  /** nome do campo usado como título do registro em títulos de coluna/formulário */
  campoTitulo: string
  ordenar: string
  expandir?: string
  colunas: string[]
  /** selects usados como filtros da lista */
  filtros: string[]
  /** campos de texto percorridos pela busca */
  busca: string[]
  campos: Campo[]
}

const CATEGORIAS = ['LIVE', 'NIGHTLIFE', 'TOURISM', 'TRAVEL', 'GASTRONOMY', 'BOTTEGA 15']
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

export const CATEGORIAS_LISTA = CATEGORIAS
export const LOCAIS_LISTA = LOCAIS
export const LENTES_LISTA = LENTES
export const MERCADOS_LISTA = MERCADOS

export const MODULOS: Record<string, ModuloConfig> = {
  canais: {
    colecao: 'canais',
    titulo: 'Canais',
    subtitulo:
      'Canais de comunicação da Central de Marketing, com plataforma, linha editorial e idioma.',
    campoTitulo: 'titulo',
    ordenar: 'nome',
    colunas: ['nome', 'titulo', 'plataforma', 'linha_editorial', 'idioma', 'tipo'],
    filtros: ['plataforma', 'linha_editorial', 'tipo'],
    busca: ['titulo', 'observacoes'],
    campos: [
      {
        nome: 'nome',
        rotulo: 'Canal',
        tipo: 'select',
        opcoes: ['PT', 'EN', 'IT', 'MEDNESP', 'Outro', 'DE', 'FR', 'Gossip', 'Newsletter'],
      },
      { nome: 'titulo', rotulo: 'Título do canal', tipo: 'text', obrigatorio: true },
      {
        nome: 'plataforma',
        rotulo: 'Plataforma',
        tipo: 'select',
        obrigatorio: true,
        opcoes: PLATAFORMAS,
      },
      {
        nome: 'linha_editorial',
        rotulo: 'Linha editorial',
        tipo: 'select',
        obrigatorio: true,
        opcoes: LINHAS,
      },
      {
        nome: 'idioma',
        rotulo: 'Idioma',
        tipo: 'select',
        obrigatorio: true,
        opcoes: ['pt-BR', 'en', 'it', 'es', 'fr', 'de'],
      },
      { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: ['geral', 'evento', 'nicho'] },
      { nome: 'handle', rotulo: 'Handle', tipo: 'text' },
      { nome: 'url', rotulo: 'URL', tipo: 'url', larga: true },
      { nome: 'tem_audiencia', rotulo: 'Tem audiência (guests)', tipo: 'bool' },
      { nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', larga: true },
    ],
  },
  decisoes: {
    colecao: 'decisoes',
    titulo: 'Decisões',
    subtitulo: 'Registro das decisões que orientam o conteúdo e a operação.',
    campoTitulo: 'titulo',
    ordenar: '-data',
    expandir: 'categorias',
    colunas: ['data', 'tema', 'titulo', 'categorias', 'status'],
    filtros: ['tema', 'status'],
    busca: ['titulo', 'decisao', 'motivo'],
    campos: [
      { nome: 'titulo', rotulo: 'Título', tipo: 'text', obrigatorio: true },
      { nome: 'data', rotulo: 'Data', tipo: 'data', obrigatorio: true },
      {
        nome: 'tema',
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
      { nome: 'decisao', rotulo: 'Decisão', tipo: 'textarea', obrigatorio: true, larga: true },
      { nome: 'motivo', rotulo: 'Motivo', tipo: 'textarea', larga: true },
      { nome: 'alternativas', rotulo: 'Alternativas descartadas', tipo: 'textarea', larga: true },
      { nome: 'categorias', rotulo: 'Categorias', tipo: 'categorias_multi' },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        opcoes: ['ativa', 'revisar', 'substituída'],
      },
    ],
  },
  pautas: {
    colecao: 'pautas',
    titulo: 'Pautas',
    subtitulo: 'Pautas de conteúdo, do sinal à aprovação no Core.',
    campoTitulo: 'tema',
    ordenar: '-created',
    expandir: 'fontes,canais,categorias',
    colunas: ['tema', 'categoria', 'categorias', 'lente', 'status', 'semana', 'criterios_ok'],
    filtros: ['status', 'categoria'],
    busca: ['tema', 'angulo', 'personagem', 'sinal_detalhe'],
    campos: [
      { nome: 'tema', rotulo: 'Tema', tipo: 'text', obrigatorio: true },
      { nome: 'angulo', rotulo: 'Ângulo', tipo: 'textarea', larga: true },
      { nome: 'categoria', rotulo: 'Categoria', tipo: 'select', opcoes: CATEGORIAS },
      { nome: 'categorias', rotulo: 'Categorias (taxonomia)', tipo: 'categorias_multi' },
      { nome: 'lente', rotulo: 'Lente', tipo: 'select', opcoes: LENTES },
      { nome: 'mercados', rotulo: 'Mercados', tipo: 'multi', opcoes: MERCADOS },
      { nome: 'personagem', rotulo: 'Personagem', tipo: 'text' },
      { nome: 'expansao', rotulo: 'Expansão', tipo: 'textarea', larga: true },
      { nome: 'fontes', rotulo: 'Fontes', tipo: 'relacao', colecao: 'fontes' },
      { nome: 'criterios_ok', rotulo: 'Critérios OK (0 a 5)', tipo: 'numero' },
      {
        nome: 'canais',
        rotulo: 'Canais',
        tipo: 'relacao_multi',
        colecao: 'canais',
        rotuloRelacao: 'nome',
      },
      {
        nome: 'sinal_origem',
        rotulo: 'Sinal de origem',
        tipo: 'select',
        opcoes: ['figaro_trend', 'engajamento', 'fonte', 'manual'],
      },
      { nome: 'sinal_detalhe', rotulo: 'Detalhe do sinal', tipo: 'text' },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        obrigatorio: true,
        opcoes: ['sugerida', 'aprovada', 'em teste', 'aprovada Core', 'descartada'],
      },
      { nome: 'semana', rotulo: 'Semana', tipo: 'data' },
      { nome: 'motivo_descarte', rotulo: 'Motivo do descarte', tipo: 'textarea', larga: true },
    ],
  },
  artigos: {
    colecao: 'artigos',
    titulo: 'Artigos',
    subtitulo: 'Artigos do pipeline, da pauta à publicação no Core.',
    campoTitulo: 'titulo',
    ordenar: '-created',
    expandir: 'pauta,canais,categorias',
    colunas: [
      'titulo',
      'canais',
      'categoria',
      'categorias',
      'formato',
      'status',
      'core_status',
      'publicado_em',
    ],
    filtros: ['status', 'categoria', 'core_status'],
    busca: ['titulo', 'tags', 'slug_proposto', 'autor'],
    campos: [
      { nome: 'titulo', rotulo: 'Título', tipo: 'text', obrigatorio: true },
      { nome: 'subtitulo', rotulo: 'Subtítulo', tipo: 'text' },
      { nome: 'meta_description', rotulo: 'Meta description', tipo: 'textarea', larga: true },
      {
        nome: 'formato',
        rotulo: 'Formato',
        tipo: 'select',
        opcoes: ['news', 'guide', 'interview', 'list', 'opinion', 'review'],
      },
      {
        nome: 'categoria',
        rotulo: 'Categoria',
        tipo: 'select',
        obrigatorio: true,
        opcoes: CATEGORIAS,
      },
      { nome: 'subcategoria', rotulo: 'Subcategoria', tipo: 'text' },
      { nome: 'categorias', rotulo: 'Categorias (taxonomia)', tipo: 'categorias_multi' },
      { nome: 'autor', rotulo: 'Autor', tipo: 'text' },
      { nome: 'lente', rotulo: 'Lente', tipo: 'select', opcoes: LENTES },
      { nome: 'pais', rotulo: 'País', tipo: 'text' },
      { nome: 'cidade', rotulo: 'Cidade', tipo: 'text' },
      { nome: 'tags', rotulo: 'Tags (separadas por vírgula)', tipo: 'text', larga: true },
      { nome: 'slug_proposto', rotulo: 'Slug proposto', tipo: 'text', obrigatorio: true },
      { nome: 'slug_core', rotulo: 'Slug no Core', tipo: 'text' },
      { nome: 'corpo', rotulo: 'Corpo', tipo: 'textarea', larga: true },
      {
        nome: 'corpo_blocos',
        rotulo: 'Corpo em blocos (JSON: text / heading / quote / image / cta / video)',
        tipo: 'textarea',
        larga: true,
        placeholder: '[{"type": "text", "text": "…"}]',
      },
      {
        nome: 'canais',
        rotulo: 'Canais',
        tipo: 'relacao_multi',
        colecao: 'canais',
        rotuloRelacao: 'nome',
      },
      { nome: 'cta_tipo', rotulo: 'Tipo do CTA', tipo: 'text' },
      {
        nome: 'cta_chave',
        rotulo: 'Chave do canal oficial do CTA (ex: concierge_contextual)',
        tipo: 'text',
      },
      { nome: 'cta_destino', rotulo: 'Destino do CTA', tipo: 'url', larga: true },
      { nome: 'tempo_leitura', rotulo: 'Tempo de leitura (min)', tipo: 'numero' },
      { nome: 'evergreen', rotulo: 'Evergreen', tipo: 'bool' },
      { nome: 'patrocinado', rotulo: 'Patrocinado', tipo: 'bool' },
      { nome: 'has_cta', rotulo: 'Tem CTA', tipo: 'bool' },
      { nome: 'core_article_id', rotulo: 'ID do artigo no Core', tipo: 'text' },
      {
        nome: 'core_status',
        rotulo: 'Status no Core',
        tipo: 'select',
        opcoes: ['draft', 'scheduled', 'published', 'archived'],
      },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        obrigatorio: true,
        opcoes: ['pauta', 'rascunho', 'em teste', 'pronto Core', 'publicado', 'arquivado'],
      },
      { nome: 'pauta', rotulo: 'Pauta de origem', tipo: 'relacao', colecao: 'pautas' },
      { nome: 'publicado_em', rotulo: 'Publicado em', tipo: 'data' },
      { nome: 'url', rotulo: 'URL', tipo: 'url' },
      { nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', larga: true },
    ],
  },
  traducoes: {
    colecao: 'traducoes',
    titulo: 'Traduções',
    subtitulo: 'Versões localizadas dos artigos por idioma.',
    campoTitulo: 'titulo',
    ordenar: '-created',
    expandir: 'artigo',
    colunas: ['artigo', 'locale', 'origem', 'status', 'revisado_em'],
    filtros: ['locale', 'status'],
    busca: ['titulo', 'slug_localizado', 'ajustes'],
    campos: [
      { nome: 'artigo', rotulo: 'Artigo', tipo: 'relacao', colecao: 'artigos', obrigatorio: true },
      { nome: 'locale', rotulo: 'Idioma', tipo: 'select', obrigatorio: true, opcoes: LOCAIS },
      { nome: 'titulo', rotulo: 'Título', tipo: 'text' },
      { nome: 'subtitulo', rotulo: 'Subtítulo', tipo: 'text' },
      { nome: 'meta_description', rotulo: 'Meta description', tipo: 'textarea', larga: true },
      { nome: 'corpo', rotulo: 'Corpo', tipo: 'textarea', larga: true },
      {
        nome: 'corpo_blocos',
        rotulo: 'Corpo em blocos (JSON: text / heading / quote / image / cta / video)',
        tipo: 'textarea',
        larga: true,
        placeholder: '[{"type": "text", "text": "…"}]',
      },
      { nome: 'slug_localizado', rotulo: 'Slug localizado', tipo: 'text' },
      {
        nome: 'origem',
        rotulo: 'Origem',
        tipo: 'select',
        opcoes: ['deepl', 'humano', 'deepl+revisão'],
      },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        obrigatorio: true,
        opcoes: ['machine', 'revisado', 'aprovado', 'com problema'],
      },
      { nome: 'ajustes', rotulo: 'Ajustes', tipo: 'textarea', larga: true },
      { nome: 'revisado_em', rotulo: 'Revisado em', tipo: 'data' },
      { nome: 'publicado_em', rotulo: 'Publicado em', tipo: 'data' },
    ],
  },
  'auditoria-seo': {
    colecao: 'auditoria_seo',
    titulo: 'Auditoria SEO',
    subtitulo: 'Rodadas de auditoria de SEO por artigo e idioma.',
    campoTitulo: 'artigo',
    ordenar: '-created',
    expandir: 'artigo',
    colunas: ['artigo', 'locale', 'rodada', 'score', 'status'],
    filtros: ['locale', 'status'],
    busca: ['sugestoes'],
    campos: [
      { nome: 'artigo', rotulo: 'Artigo', tipo: 'relacao', colecao: 'artigos', obrigatorio: true },
      { nome: 'locale', rotulo: 'Idioma', tipo: 'select', obrigatorio: true, opcoes: LOCAIS },
      { nome: 'rodada', rotulo: 'Rodada', tipo: 'data', obrigatorio: true },
      { nome: 'publicado', rotulo: 'Publicado', tipo: 'bool' },
      { nome: 'titulo_proprio', rotulo: 'Título próprio', tipo: 'bool' },
      { nome: 'vocabulario_ok', rotulo: 'Vocabulário OK', tipo: 'bool' },
      { nome: 'strings_fixas_ok', rotulo: 'Strings fixas OK', tipo: 'bool' },
      { nome: 'tags_ok', rotulo: 'Tags OK', tipo: 'bool' },
      { nome: 'cta_ok', rotulo: 'CTA OK', tipo: 'bool' },
      { nome: 'hreflang_ok', rotulo: 'Hreflang OK', tipo: 'bool' },
      { nome: 'slug_idioma_ok', rotulo: 'Slug do idioma OK', tipo: 'bool' },
      { nome: 'meta_len_ok', rotulo: 'Tamanho da meta OK', tipo: 'bool' },
      { nome: 'lang_attr_ok', rotulo: 'Atributo lang OK', tipo: 'bool' },
      { nome: 'score', rotulo: 'Score (0 a 100)', tipo: 'numero' },
      { nome: 'sugestoes', rotulo: 'Sugestões', tipo: 'textarea', larga: true },
      { nome: 'status', rotulo: 'Status', tipo: 'select', opcoes: ['ok', 'corrigir', 'corrigido'] },
    ],
  },
  midias: {
    colecao: 'midias',
    titulo: 'Mídias',
    subtitulo: 'Imagens e licenças dos artigos.',
    campoTitulo: 'url',
    ordenar: '-created',
    expandir: 'artigo,canal,material,categorias',
    colunas: ['artigo', 'canal', 'material', 'tipo', 'licenca', 'categorias', 'url', 'ia_gerada'],
    filtros: ['tipo', 'licenca'],
    busca: ['alt', 'legenda', 'credito'],
    campos: [
      { nome: 'artigo', rotulo: 'Artigo', tipo: 'relacao', colecao: 'artigos' },
      { nome: 'canal', rotulo: 'Canal', tipo: 'relacao', colecao: 'canais', rotuloRelacao: 'nome' },
      { nome: 'material', rotulo: 'Material', tipo: 'relacao', colecao: 'materiais' },
      // rotuloRelacao ausente: materiais usa 'titulo' (default)
      { nome: 'url', rotulo: 'URL da imagem', tipo: 'url', obrigatorio: true, larga: true },
      { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: ['capa', 'corpo', 'cta', 'avatar'] },
      {
        nome: 'licenca',
        rotulo: 'Licença',
        tipo: 'select',
        opcoes: [
          'própria Figaro',
          'licenciada',
          'cortesia press kit',
          'cortesia do autor',
          'CC BY',
          'CC BY-SA',
          'CC0',
        ],
      },
      { nome: 'credito', rotulo: 'Crédito', tipo: 'text' },
      { nome: 'licenca_url', rotulo: 'URL da licença', tipo: 'url', larga: true },
      { nome: 'ia_gerada', rotulo: 'Gerada por IA', tipo: 'bool' },
      { nome: 'categorias', rotulo: 'Categorias', tipo: 'categorias_multi' },
      { nome: 'hash_sha256', rotulo: 'Hash SHA-256', tipo: 'text' },
      { nome: 'ferramenta_ia', rotulo: 'Ferramenta de IA', tipo: 'text' },
      { nome: 'alt', rotulo: 'Texto alternativo', tipo: 'text', larga: true },
      { nome: 'legenda', rotulo: 'Legenda', tipo: 'text', larga: true },
    ],
  },
  materiais: {
    colecao: 'materiais',
    titulo: 'Materiais',
    subtitulo: 'Materiais de canal (WhatsApp e afins), do rascunho à publicação e aos números.',
    campoTitulo: 'titulo',
    ordenar: '-created',
    expandir: 'canal,artigo',
    colunas: [
      'titulo',
      'canal',
      'pilar',
      'status',
      'sync_pending',
      'data_prevista',
      'visualizacoes',
    ],
    filtros: ['status', 'estagio_funil'],
    busca: ['titulo', 'codigo_rastreio', 'texto', 'observacoes'],
    campos: [
      { nome: 'titulo', rotulo: 'Título', tipo: 'text', obrigatorio: true },
      { nome: 'canal', rotulo: 'Canal', tipo: 'relacao', colecao: 'canais', rotuloRelacao: 'nome' },
      {
        nome: 'pilar',
        rotulo: 'Pilar',
        tipo: 'text',
        placeholder: 'Ex: D — Oportunidades selecionadas',
      },
      { nome: 'data_prevista', rotulo: 'Data prevista', tipo: 'data' },
      {
        nome: 'objetivo_aec',
        rotulo: 'Objetivo (AEC)',
        tipo: 'select',
        opcoes: ['Atrair', 'Engajar', 'Converter'],
      },
      {
        nome: 'estagio_funil',
        rotulo: 'Estágio do funil',
        tipo: 'select',
        opcoes: ['Topo', 'Meio', 'Fundo', 'Fechamento'],
      },
      { nome: 'categorias', rotulo: 'Categorias', tipo: 'text', larga: true },
      {
        nome: 'destino_clique',
        rotulo: 'Destino do clique',
        tipo: 'select',
        opcoes: ['Concierge', 'Platform', 'Afiliado', 'Nenhum'],
      },
      { nome: 'codigo_rastreio', rotulo: 'Código de rastreio', tipo: 'text' },
      { nome: 'texto', rotulo: 'Texto', tipo: 'textarea', larga: true },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        obrigatorio: true,
        opcoes: ['rascunho', 'aprovado', 'publicado', 'descartado'],
      },
      {
        nome: 'validacao',
        rotulo: 'Validação',
        tipo: 'select',
        opcoes: ['confirmado', 'em análise', 'pendente'],
      },
      { nome: 'fonte', rotulo: 'Fonte', tipo: 'textarea', larga: true },
      { nome: 'publicado_em', rotulo: 'Publicado em', tipo: 'data' },
      { nome: 'visualizacoes', rotulo: 'Visualizações', tipo: 'numero' },
      { nome: 'reacoes', rotulo: 'Reações', tipo: 'numero' },
      { nome: 'cliques', rotulo: 'Cliques', tipo: 'numero' },
      { nome: 'conversas_geradas', rotulo: 'Conversas geradas', tipo: 'numero' },
      {
        nome: 'sync_pending',
        rotulo: 'Sync',
        tipo: 'bool',
        // campo de sistema: não entra no formulário de criar/editar
        sistema: true,
      },
      { nome: 'aprovado_por', rotulo: 'Aprovado por', tipo: 'text' },
      { nome: 'aprovado_em', rotulo: 'Aprovado em', tipo: 'data' },
      {
        nome: 'pilar_gossip',
        rotulo: 'Pilar editorial (Gossip)',
        tipo: 'select',
        opcoes: CATEGORIAS,
      },
      { nome: 'artigo', rotulo: 'Artigo', tipo: 'relacao', colecao: 'artigos' },
      { nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', larga: true },
    ],
  },
  metricas: {
    colecao: 'metricas',
    titulo: 'Métricas',
    subtitulo: 'Números por material e dia: visualizações, reações, cliques e conversas.',
    campoTitulo: 'material',
    ordenar: '-data',
    expandir: 'material,responsavel,categorias',
    colunas: ['material', 'data', 'categorias', 'visualizacoes', 'cliques', 'conversas_geradas'],
    filtros: [],
    busca: ['observacoes'],
    campos: [
      {
        nome: 'material',
        rotulo: 'Material',
        tipo: 'relacao',
        colecao: 'materiais',
        obrigatorio: true,
      },
      { nome: 'data', rotulo: 'Data', tipo: 'data', obrigatorio: true },
      { nome: 'visualizacoes', rotulo: 'Visualizações', tipo: 'numero' },
      { nome: 'reacoes', rotulo: 'Reações', tipo: 'numero' },
      { nome: 'cliques', rotulo: 'Cliques', tipo: 'numero' },
      { nome: 'conversas_geradas', rotulo: 'Conversas geradas', tipo: 'numero' },
      { nome: 'categorias', rotulo: 'Categorias', tipo: 'categorias_multi' },
      { nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', larga: true },
    ],
  },
  glossario: {
    colecao: 'glossario',
    titulo: 'Glossário',
    subtitulo: 'Termos e regras de tradução usados pelo Studio e pelo Core.',
    campoTitulo: 'termo',
    ordenar: 'termo',
    expandir: 'origem_decisao',
    colunas: [
      'termo',
      'tipo',
      'idioma',
      'equivalente',
      'rotulo_it',
      'rotulo_fr',
      'rotulo_es',
      'rotulo_de',
    ],
    filtros: ['tipo', 'idioma'],
    busca: ['termo', 'equivalente', 'definicao', 'regra'],
    campos: [
      { nome: 'termo', rotulo: 'Termo (pt-BR)', tipo: 'text', obrigatorio: true },
      {
        nome: 'tipo',
        rotulo: 'Tipo',
        tipo: 'select',
        obrigatorio: true,
        opcoes: ['não-traduzir', 'canônico', 'proibido', 'título oficial', 'pilar'],
      },
      { nome: 'equivalente', rotulo: 'Equivalente (EN)', tipo: 'text' },
      { nome: 'idioma', rotulo: 'Idioma', tipo: 'select', opcoes: LOCAIS },
      { nome: 'rotulo_it', rotulo: 'Italiano', tipo: 'text' },
      { nome: 'rotulo_fr', rotulo: 'Francês', tipo: 'text' },
      { nome: 'rotulo_es', rotulo: 'Espanhol', tipo: 'text' },
      { nome: 'rotulo_de', rotulo: 'Alemão', tipo: 'text' },
      { nome: 'definicao', rotulo: 'Definição', tipo: 'textarea', larga: true },
      { nome: 'regra', rotulo: 'Regra', tipo: 'textarea', larga: true },
      { nome: 'origem_decisao', rotulo: 'Decisão de origem', tipo: 'relacao', colecao: 'decisoes' },
    ],
  },
  fontes: {
    colecao: 'fontes',
    titulo: 'Fontes',
    subtitulo: 'Fontes de pauta e verificação por mercado.',
    campoTitulo: 'titulo',
    ordenar: 'titulo',
    expandir: 'categorias',
    colunas: ['titulo', 'tipo', 'mercado', 'categoria', 'categorias', 'confiabilidade', 'status'],
    filtros: ['mercado', 'confiabilidade', 'status'],
    busca: ['titulo', 'url', 'observacoes'],
    campos: [
      { nome: 'titulo', rotulo: 'Título', tipo: 'text', obrigatorio: true },
      { nome: 'url', rotulo: 'URL', tipo: 'url', obrigatorio: true, larga: true },
      {
        nome: 'tipo',
        rotulo: 'Tipo',
        tipo: 'select',
        opcoes: ['venue', 'festival', 'teatro', 'agenda', 'veículo', 'API', 'oficial'],
      },
      { nome: 'mercado', rotulo: 'Mercado', tipo: 'select', opcoes: MERCADOS },
      { nome: 'categoria', rotulo: 'Categoria', tipo: 'select', opcoes: CATEGORIAS },
      { nome: 'categorias', rotulo: 'Categorias (taxonomia)', tipo: 'categorias_multi' },
      {
        nome: 'confiabilidade',
        rotulo: 'Confiabilidade',
        tipo: 'select',
        opcoes: ['alta', 'média', 'a confirmar'],
      },
      { nome: 'ultima_verificacao', rotulo: 'Última verificação', tipo: 'data' },
      { nome: 'status', rotulo: 'Status', tipo: 'select', opcoes: ['ativa', 'instável', 'morta'] },
      { nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', larga: true },
    ],
  },
  'prontidao-core': {
    colecao: 'prontidao_core',
    titulo: 'Prontidão Core',
    subtitulo: 'Checklist de prontidão dos artigos para o Core Engine.',
    campoTitulo: 'artigo',
    ordenar: '-score',
    expandir: 'artigo',
    colunas: ['artigo', 'score', 'status'],
    filtros: ['status'],
    busca: ['bloqueios'],
    campos: [
      { nome: 'artigo', rotulo: 'Artigo', tipo: 'relacao', colecao: 'artigos', obrigatorio: true },
      { nome: 'titulo_ok', rotulo: 'Título OK', tipo: 'bool' },
      { nome: 'subtitulo_ok', rotulo: 'Subtítulo OK', tipo: 'bool' },
      { nome: 'meta_ok', rotulo: 'Meta OK', tipo: 'bool' },
      { nome: 'categoria_ok', rotulo: 'Categoria OK', tipo: 'bool' },
      { nome: 'autor_ok', rotulo: 'Autor OK', tipo: 'bool' },
      { nome: 'imagem_direitos_ok', rotulo: 'Direitos de imagem OK', tipo: 'bool' },
      { nome: 'slug_en_ok', rotulo: 'Slug EN OK', tipo: 'bool' },
      { nome: 'slug_unico_ok', rotulo: 'Slug único OK', tipo: 'bool' },
      { nome: 'pais_cidade_ok', rotulo: 'País e cidade OK', tipo: 'bool' },
      { nome: 'formato_ok', rotulo: 'Formato OK', tipo: 'bool' },
      { nome: 'tags_normalizadas_ok', rotulo: 'Tags normalizadas OK', tipo: 'bool' },
      { nome: 'blocos_validos_ok', rotulo: 'Blocos válidos OK', tipo: 'bool' },
      { nome: 'score', rotulo: 'Score (0 a 100)', tipo: 'numero' },
      { nome: 'status', rotulo: 'Status', tipo: 'select', opcoes: ['pronto', 'pendente'] },
      { nome: 'bloqueios', rotulo: 'Bloqueios', tipo: 'textarea', larga: true },
      { nome: 'executado_em', rotulo: 'Executado em', tipo: 'data' },
    ],
  },
}
