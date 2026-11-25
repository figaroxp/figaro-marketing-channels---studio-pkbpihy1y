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
    subtitulo: 'Canais de comunicação da Central de Marketing (WhatsApp e afins).',
    campoTitulo: 'titulo',
    ordenar: 'nome',
    colunas: ['nome', 'titulo', 'idioma', 'tipo', 'tem_audiencia'],
    filtros: ['tipo'],
    busca: ['titulo', 'observacoes'],
    campos: [
      {
        nome: 'nome',
        rotulo: 'Canal',
        tipo: 'select',
        obrigatorio: true,
        opcoes: ['PT', 'EN', 'IT', 'MEDNESP', 'Outro', 'DE', 'FR', 'Gossip', 'Newsletter'],
      },
      { nome: 'titulo', rotulo: 'Título do canal', tipo: 'text', obrigatorio: true },
      { nome: 'idioma', rotulo: 'Idioma', tipo: 'select', opcoes: ['pt-BR', 'en', 'it', 'es'] },
      { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: ['geral', 'evento', 'nicho'] },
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
    colunas: ['data', 'tema', 'titulo', 'status'],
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
    expandir: 'fontes',
    colunas: ['tema', 'categoria', 'lente', 'status', 'semana', 'criterios_ok'],
    filtros: ['status', 'categoria'],
    busca: ['tema', 'angulo', 'personagem', 'sinal_detalhe'],
    campos: [
      { nome: 'tema', rotulo: 'Tema', tipo: 'text', obrigatorio: true },
      { nome: 'angulo', rotulo: 'Ângulo', tipo: 'textarea', larga: true },
      { nome: 'categoria', rotulo: 'Categoria', tipo: 'select', opcoes: CATEGORIAS },
      { nome: 'lente', rotulo: 'Lente', tipo: 'select', opcoes: LENTES },
      { nome: 'mercados', rotulo: 'Mercados', tipo: 'multi', opcoes: MERCADOS },
      { nome: 'personagem', rotulo: 'Personagem', tipo: 'text' },
      { nome: 'expansao', rotulo: 'Expansão', tipo: 'textarea', larga: true },
      { nome: 'fontes', rotulo: 'Fontes', tipo: 'relacao', colecao: 'fontes' },
      { nome: 'criterios_ok', rotulo: 'Critérios OK (0 a 5)', tipo: 'numero' },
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
    expandir: 'pauta',
    colunas: ['titulo', 'categoria', 'formato', 'status', 'core_status', 'publicado_em'],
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
      { nome: 'autor', rotulo: 'Autor', tipo: 'text' },
      { nome: 'lente', rotulo: 'Lente', tipo: 'select', opcoes: LENTES },
      { nome: 'pais', rotulo: 'País', tipo: 'text' },
      { nome: 'cidade', rotulo: 'Cidade', tipo: 'text' },
      { nome: 'tags', rotulo: 'Tags (separadas por vírgula)', tipo: 'text', larga: true },
      { nome: 'slug_proposto', rotulo: 'Slug proposto', tipo: 'text', obrigatorio: true },
      { nome: 'slug_core', rotulo: 'Slug no Core', tipo: 'text' },
      { nome: 'corpo', rotulo: 'Corpo', tipo: 'textarea', larga: true },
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
    expandir: 'artigo',
    colunas: ['artigo', 'tipo', 'licenca', 'url', 'ia_gerada'],
    filtros: ['tipo', 'licenca'],
    busca: ['alt', 'legenda', 'credito'],
    campos: [
      { nome: 'artigo', rotulo: 'Artigo', tipo: 'relacao', colecao: 'artigos' },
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
      { nome: 'ferramenta_ia', rotulo: 'Ferramenta de IA', tipo: 'text' },
      { nome: 'alt', rotulo: 'Texto alternativo', tipo: 'text', larga: true },
      { nome: 'legenda', rotulo: 'Legenda', tipo: 'text', larga: true },
    ],
  },
  glossario: {
    colecao: 'glossario',
    titulo: 'Glossário',
    subtitulo: 'Termos e regras de tradução usados pelo Studio e pelo Core.',
    campoTitulo: 'termo',
    ordenar: 'termo',
    expandir: 'origem_decisao',
    colunas: ['termo', 'tipo', 'idioma', 'equivalente', 'origem_decisao'],
    filtros: ['tipo', 'idioma'],
    busca: ['termo', 'equivalente', 'definicao', 'regra'],
    campos: [
      { nome: 'termo', rotulo: 'Termo', tipo: 'text', obrigatorio: true },
      {
        nome: 'tipo',
        rotulo: 'Tipo',
        tipo: 'select',
        obrigatorio: true,
        opcoes: ['não-traduzir', 'canônico', 'proibido', 'título oficial'],
      },
      { nome: 'equivalente', rotulo: 'Equivalente', tipo: 'text' },
      { nome: 'idioma', rotulo: 'Idioma', tipo: 'select', opcoes: LOCAIS },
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
    colunas: ['titulo', 'tipo', 'mercado', 'categoria', 'confiabilidade', 'status'],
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
    ],
  },
}
