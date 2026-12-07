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
//
// 07/12/2026 — MÍDIA ESPELHA O CORE. O DDL de `public.entity_media` chegou
// nesta data e desmentiu o que havia aqui: `license_type` estava com 7 valores
// e o Core tem 6; `kind` era photo/video e o Core usa `media_type` com 5.
// Agora os valores são os do Core, sem invenção.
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

// Licença de mídia — ESPELHO de `public.entity_media.license_type` do Core.
//
// FONTE: o DDL do Core enviado pelo Daniel em 07/12, constraint
// `entity_media_license_type_chk`:
//   'copyright' · 'CC_BY' · 'CC_BY_SA' · 'CC0' · 'figaro_commercial' · 'guest_consent'
//
// SEIS valores — os mesmos, na mesma grafia. Antes daqui havia 7, com TRÊS
// que o Core nunca teve (licensed, press_kit, courtesy): invenção minha.
//
// Os rótulos em português são meus (a tela é em português). Os VALORES são
// do Core e não se traduzem — é o que faz o import ser cópia.
const LICENCAS_MIDIA = [
  'figaro_commercial',
  'copyright',
  'guest_consent',
  'CC_BY',
  'CC_BY_SA',
  'CC0',
]
const LICENCAS_ROTULO: Record<string, string> = {
  figaro_commercial: 'Própria Figaro — foto ou arte criada pela Figaro',
  copyright: 'Direitos reservados — uso autorizado ou adquirido, crédito obrigatório',
  guest_consent: 'Consentimento do guest — pessoa autorizou o uso da imagem',
  CC_BY: 'Creative Commons CC BY — crédito + link',
  CC_BY_SA: 'Creative Commons CC BY-SA — crédito + link, derivados com a mesma licença',
  CC0: 'Domínio público CC0 — sem restrições, crédito recomendado',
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
      { nome: 'title', rotulo: 'Título', tipo: 'text', obrigatorio: true, larga: true },
      {
        nome: 'platform',
        rotulo: 'Plataforma',
        tipo: 'select',
        opcoes: PLATAFORMAS,
        obrigatorio: true,
      },
      {
        nome: 'editorial_line',
        rotulo: 'Linha editorial',
        tipo: 'select',
        opcoes: LINHAS,
        obrigatorio: true,
      },
      { nome: 'locale', rotulo: 'Idioma', tipo: 'select', opcoes: LOCAIS, obrigatorio: true },
      {
        nome: 'channel_type',
        rotulo: 'Tipo de canal',
        tipo: 'select',
        opcoes: ['broadcast', 'grupo', 'perfil', 'página', 'newsletter'],
      },
      { nome: 'has_audience', rotulo: 'Tem audiência real', tipo: 'bool' },
      { nome: 'audience_size', rotulo: 'Tamanho da audiência', tipo: 'numero' },
      { nome: 'concierge_link', rotulo: 'Link do Concierge', tipo: 'url', larga: true },
      { nome: 'notes', rotulo: 'Observações', tipo: 'textarea', larga: true },
    ],
  },

  publications: {
    colecao: 'publications',
    titulo: 'Publicações',
    subtitulo: 'O que vai ao ar, em qual canal e quando.',
    campoTitulo: 'tracking_code',
    ordenar: '-scheduled_for',
    expandir: 'channel,asset',
    colunas: ['tracking_code', 'channel', 'status', 'scheduled_for', 'pillar'],
    filtros: ['channel', 'status', 'pillar'],
    busca: ['tracking_code', 'body'],
    campos: [
      {
        nome: 'tracking_code',
        rotulo: 'Código',
        tipo: 'text',
        obrigatorio: true,
        larga: true,
      },
      {
        nome: 'channel',
        rotulo: 'Canal',
        tipo: 'relacao',
        colecao: 'channels',
        rotuloRelacao: 'code',
        obrigatorio: true,
      },
      {
        nome: 'asset',
        rotulo: 'Artigo',
        tipo: 'relacao',
        colecao: 'assets',
        rotuloRelacao: 'title',
      },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        opcoes: STATUS_PUBLICACAO,
        obrigatorio: true,
      },
      {
        nome: 'pillar',
        rotulo: 'Pilar AEC',
        tipo: 'select',
        opcoes: AEC_VALORES,
        opcoesRotulo: AEC_ROTULOS,
      },
      {
        nome: 'funnel',
        rotulo: 'Estágio do funil',
        tipo: 'select',
        opcoes: ['Atrair', 'Engajar', 'Converter'],
      },
      { nome: 'scheduled_for', rotulo: 'Data prevista', tipo: 'data' },
      { nome: 'scheduled_time', rotulo: 'Hora', tipo: 'text' },
      { nome: 'published_at', rotulo: 'Publicado em', tipo: 'data' },
      { nome: 'realized_at', rotulo: 'Realizado em', tipo: 'data' },
      { nome: 'body', rotulo: 'Texto da peça', tipo: 'textarea', larga: true },
      { nome: 'click_destination', rotulo: 'Destino do clique', tipo: 'url', larga: true },
      { nome: 'review_note', rotulo: 'Motivo da revisão', tipo: 'textarea', larga: true },
      { nome: 'revision', rotulo: 'Revisão', tipo: 'numero' },
    ],
  },

  content_pieces: {
    colecao: 'content_pieces',
    titulo: 'Peças',
    subtitulo: 'Uma ideia, vários formatos: o que nasceu de cada pauta.',
    campoTitulo: 'title',
    ordenar: '-created',
    expandir: 'brief',
    colunas: ['title', 'format', 'pillar', 'status'],
    filtros: ['format', 'pillar', 'status'],
    busca: ['title', 'summary'],
    campos: [
      { nome: 'title', rotulo: 'Título', tipo: 'text', obrigatorio: true, larga: true },
      {
        nome: 'format',
        rotulo: 'Formato',
        tipo: 'select',
        opcoes: ['carrossel', 'reel', 'stories', 'post', 'thread', 'newsletter', 'whatsapp'],
      },
      {
        nome: 'pillar',
        rotulo: 'Pilar AEC',
        tipo: 'select',
        opcoes: AEC_VALORES,
        opcoesRotulo: AEC_ROTULOS,
      },
      {
        nome: 'brief',
        rotulo: 'Pauta de origem',
        tipo: 'relacao',
        colecao: 'briefs',
        rotuloRelacao: 'title',
      },
      { nome: 'summary', rotulo: 'Resumo', tipo: 'textarea', larga: true },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        opcoes: ['pauta', 'rascunho', 'em teste', 'pronto Core', 'publicado', 'arquivado'],
      },
      { nome: 'categories', rotulo: 'Categorias', tipo: 'categorias_multi' },
    ],
  },

  briefs: {
    colecao: 'briefs',
    titulo: 'Pautas',
    subtitulo: 'A ideia antes de virar peça.',
    campoTitulo: 'title',
    ordenar: '-created',
    colunas: ['title', 'pillar', 'locale', 'window_start', 'status'],
    filtros: ['pillar', 'locale', 'status'],
    busca: ['title', 'angle', 'notes'],
    campos: [
      { nome: 'title', rotulo: 'Título', tipo: 'text', obrigatorio: true, larga: true },
      { nome: 'angle', rotulo: 'Ângulo', tipo: 'textarea', larga: true },
      {
        nome: 'pillar',
        rotulo: 'Pilar AEC',
        tipo: 'select',
        opcoes: AEC_VALORES,
        opcoesRotulo: AEC_ROTULOS,
      },
      { nome: 'locale', rotulo: 'Idioma', tipo: 'select', opcoes: LOCAIS },
      {
        nome: 'markets',
        rotulo: 'Mercados',
        tipo: 'multi',
        opcoes: MERCADOS,
      },
      { nome: 'window_start', rotulo: 'Início da janela', tipo: 'data' },
      { nome: 'window_end', rotulo: 'Fim da janela', tipo: 'data' },
      { nome: 'due_at', rotulo: 'Prazo', tipo: 'data' },
      {
        nome: 'priority',
        rotulo: 'Prioridade',
        tipo: 'select',
        opcoes: ['baixa', 'média', 'alta'],
      },
      { nome: 'keywords', rotulo: 'Palavras-chave', tipo: 'text', larga: true },
      { nome: 'notes', rotulo: 'Observações', tipo: 'textarea', larga: true },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        opcoes: ['aberta', 'aprovada', 'em teste', 'consumida', 'descartada'],
      },
      { nome: 'categories', rotulo: 'Categorias', tipo: 'categorias_multi' },
    ],
  },

  offers: {
    colecao: 'offers',
    titulo: 'Ofertas',
    subtitulo: 'Ofertas de partner — o que o guest paga menos.',
    campoTitulo: 'title',
    ordenar: '-created',
    expandir: 'experience,partner',
    colunas: ['title', 'experience', 'discount_pct', 'valid_until', 'status'],
    filtros: ['status', 'source'],
    busca: ['title', 'partner'],
    campos: [
      { nome: 'title', rotulo: 'Título da oferta', tipo: 'text', obrigatorio: true, larga: true },
      {
        nome: 'experience',
        rotulo: 'Experiência',
        tipo: 'relacao',
        colecao: 'experiences',
        rotuloRelacao: 'title',
        bloquearInativos: true,
      },
      {
        nome: 'partner',
        rotulo: 'Partner',
        tipo: 'text',
        placeholder: 'Booking, GetYourGuide, Viator, Tiqets, Civitatis…',
      },
      { nome: 'discount_pct', rotulo: 'Desconto (%)', tipo: 'numero' },
      { nome: 'valid_from', rotulo: 'Válida de', tipo: 'data' },
      { nome: 'valid_until', rotulo: 'Válida até', tipo: 'data' },
      { nome: 'link', rotulo: 'Link da oferta', tipo: 'url', larga: true },
      { nome: 'promo_code', rotulo: 'Código promocional', tipo: 'text' },
      {
        nome: 'audience',
        rotulo: 'Para quem',
        tipo: 'select',
        opcoes: ['guest', 'b2b'],
        opcoesRotulo: {
          guest: 'Guest — o cliente paga menos (pode virar post)',
          b2b: 'B2B — a Figaro ganha mais (decisão de margem, não é post)',
        },
      },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        opcoes: ['ativa', 'inativa'],
      },
      { nome: 'notes', rotulo: 'Observações', tipo: 'textarea', larga: true },
    ],
  },

  experiences: {
    colecao: 'experiences',
    titulo: 'Experiências',
    subtitulo: 'O que existe para vender ou divulgar.',
    campoTitulo: 'title',
    ordenar: '-created',
    colunas: ['title', 'partner', 'source', 'status'],
    filtros: ['source', 'status'],
    busca: ['title', 'partner'],
    campos: [
      { nome: 'title', rotulo: 'Título', tipo: 'text', obrigatorio: true, larga: true },
      { nome: 'partner', rotulo: 'Partner', tipo: 'text' },
      {
        nome: 'source',
        rotulo: 'Origem',
        tipo: 'select',
        opcoes: ['core', 'partner_api', 'affiliate'],
        opcoesRotulo: {
          core: 'Core — já existe no catálogo',
          partner_api: 'API do partner',
          affiliate: 'Afiliado',
        },
      },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        opcoes: ['ativa', 'inativa'],
      },
      { nome: 'categories', rotulo: 'Categorias', tipo: 'categorias_multi' },
    ],
  },

  sources: {
    colecao: 'sources',
    titulo: 'Fontes',
    subtitulo: 'De onde vem a pauta: e-mail de partner, portal, web.',
    campoTitulo: 'name',
    ordenar: 'name',
    colunas: ['name', 'kind', 'active'],
    filtros: ['kind'],
    busca: ['name', 'notes'],
    campos: [
      { nome: 'name', rotulo: 'Nome', tipo: 'text', obrigatorio: true, larga: true },
      {
        nome: 'kind',
        rotulo: 'Tipo',
        tipo: 'select',
        opcoes: ['partner_email', 'portal', 'web', 'manual'],
      },
      { nome: 'url', rotulo: 'Endereço', tipo: 'url', larga: true },
      { nome: 'active', rotulo: 'Ativa', tipo: 'bool' },
      { nome: 'notes', rotulo: 'Observações', tipo: 'textarea', larga: true },
    ],
  },

  media: {
    colecao: 'media',
    titulo: 'Mídias',
    subtitulo:
      'Imagem, vídeo, documento ou áudio — com origem, licença, crédito e direito declarados.',
    campoTitulo: 'caption',
    ordenar: '-created',
    expandir: 'asset,channel',
    colunas: ['caption', 'kind', 'license_type', 'asset', 'created'],
    filtros: ['kind', 'license_type', 'slot'],
    busca: ['caption', 'alt', 'attribution', 'photographer'],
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

      // ── tipo — espelho de `media_type` do Core ─────────────────────
      // Valores do CHECK do Core: image · video · document · audio · embed.
      // `photo` não existe lá; foto é `image`.
      {
        nome: 'kind',
        rotulo: 'Tipo de mídia',
        tipo: 'select',
        opcoes: ['image', 'video', 'document', 'audio', 'embed'],
        opcoesRotulo: {
          image: 'Imagem (foto — upload)',
          video: 'Vídeo (upload ou link)',
          document: 'Documento (PDF etc.)',
          audio: 'Áudio',
          embed: 'Incorporado (YouTube, TikTok)',
        },
        obrigatorio: true,
      },
      // Foto: SEMPRE upload. Vídeo: upload OU link. O hook recusa o resto —
      // é a regra "para fotos sempre upload sem URL".
      {
        nome: 'file',
        rotulo: 'Arquivo (foto obrigatória; vídeo opcional se houver link)',
        tipo: 'arquivo',
        aceita:
          'image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic,image/tiff,application/pdf,video/mp4,video/quicktime,video/webm,video/x-msvideo,video/x-matroska,audio/mpeg,audio/wav,audio/ogg',
        larga: true,
      },
      { nome: 'video_url', rotulo: 'Link do vídeo (só vídeo)', tipo: 'url', larga: true },
      {
        nome: 'embed_url',
        rotulo: 'Link incorporado (YouTube, TikTok)',
        tipo: 'url',
        larga: true,
      },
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

      // ── DIREITOS DA IMAGEM — espelho do entity_media do Core ───────
      {
        nome: 'license_type',
        rotulo: 'Origem / licença',
        tipo: 'select',
        opcoes: LICENCAS_MIDIA,
        opcoesRotulo: LICENCAS_ROTULO,
        obrigatorio: true,
      },
      // CC BY e CC BY-SA exigem autor E link (é o CHECK do Core).
      // CC0 não exige: lá o crédito é recomendado.
      { nome: 'photographer', rotulo: 'Autor / fotógrafo', tipo: 'text' },
      { nome: 'license_ref', rotulo: 'Link da licença', tipo: 'url', larga: true },
      {
        nome: 'attribution',
        rotulo: 'Crédito a exibir',
        tipo: 'text',
        larga: true,
        placeholder: 'Ex.: Foto: Ana Costa / Figaro XP',
      },
      { nome: 'credit', rotulo: 'Crédito livre (legado)', tipo: 'text', larga: true },
      { nome: 'source_url', rotulo: 'URL da fonte (página)', tipo: 'url', larga: true },
      { nome: 'original_url', rotulo: 'URL do arquivo original', tipo: 'url', larga: true },
      {
        nome: 'disclaimer',
        rotulo: 'Aviso a exibir com a imagem',
        tipo: 'text',
        larga: true,
        placeholder: 'Ex.: imagem ilustrativa',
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

      // ── consentimento (o Core guarda quando e até quando) ──────────
      {
        nome: 'consent_review_status',
        rotulo: 'Revisão do consentimento',
        tipo: 'select',
        opcoes: ['not_required', 'approved', 'needs_consent', 'rejected'],
        opcoesRotulo: {
          not_required: 'Não se aplica (imagem sem pessoa)',
          approved: 'Aprovado — consentimento em mãos',
          needs_consent: 'Falta consentimento',
          rejected: 'Recusado',
        },
      },
      { nome: 'consent_at', rotulo: 'Consentimento dado em', tipo: 'data' },
      { nome: 'consent_expires_at', rotulo: 'Consentimento válido até', tipo: 'data' },

      // ── onde a mídia entra ─────────────────────────────────────────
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
      { nome: 'is_cover', rotulo: 'É a capa do artigo', tipo: 'bool' },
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
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        opcoes: ['ok', 'atenção', 'bloqueado'],
      },
    ],
  },

  variants: {
    colecao: 'variants',
    titulo: 'Traduções',
    subtitulo: 'A mesma peça em outro idioma.',
    campoTitulo: 'locale',
    ordenar: 'locale',
    expandir: 'asset',
    colunas: ['locale', 'asset', 'status', 'reading_time'],
    filtros: ['locale', 'status'],
    busca: ['title', 'tags'],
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
      { nome: 'title', rotulo: 'Título traduzido', tipo: 'text', larga: true },
      { nome: 'proposed_slug', rotulo: 'Slug proposto', tipo: 'text', larga: true },
      { nome: 'meta_description', rotulo: 'Meta description', tipo: 'textarea', larga: true },
      { nome: 'reading_time', rotulo: 'Tempo de leitura (min)', tipo: 'numero' },
      { nome: 'tags', rotulo: 'Tags', tipo: 'text', larga: true },
      {
        nome: 'translation_tool',
        rotulo: 'Ferramenta de tradução',
        tipo: 'text',
      },
      {
        nome: 'reviewed_by',
        rotulo: 'Revisado por',
        tipo: 'relacao',
        colecao: 'users',
        rotuloRelacao: 'email',
      },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        opcoes: ['rascunho', 'em revisão', 'aprovado', 'publicado'],
      },
    ],
  },

  core_readiness: {
    colecao: 'core_readiness',
    titulo: 'Prontidão para o Core',
    subtitulo: 'O que ainda impede a peça de virar rascunho no Core.',
    campoTitulo: 'asset',
    ordenar: '-checked_at',
    expandir: 'asset',
    colunas: ['asset', 'checked_at', 'ready', 'blockers'],
    filtros: ['ready'],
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
      { nome: 'checked_at', rotulo: 'Verificado em', tipo: 'data' },
      { nome: 'ready', rotulo: 'Pronto', tipo: 'bool' },
      { nome: 'blockers', rotulo: 'Bloqueios', tipo: 'textarea', larga: true },
    ],
  },

  decisions: {
    colecao: 'decisions',
    titulo: 'Decisões',
    subtitulo: 'O dicionário vivo do projeto — o que foi decidido e por quê.',
    campoTitulo: 'title',
    ordenar: '-decided_at',
    colunas: ['title', 'scope', 'decided_at'],
    filtros: ['scope'],
    busca: ['title', 'body'],
    campos: [
      { nome: 'title', rotulo: 'Decisão', tipo: 'text', obrigatorio: true, larga: true },
      { nome: 'body', rotulo: 'Detalhe', tipo: 'textarea', larga: true },
      { nome: 'scope', rotulo: 'Escopo', tipo: 'select', opcoes: ['conteúdo', 'sistema', 'marca'] },
      { nome: 'decided_at', rotulo: 'Decidido em', tipo: 'data' },
    ],
  },

  glossary: {
    colecao: 'glossary',
    titulo: 'Glossário',
    subtitulo: 'Vocabulário canônico: a palavra certa e a proibida.',
    campoTitulo: 'term',
    ordenar: 'term',
    colunas: ['term', 'kind', 'locale', 'canonical'],
    filtros: ['kind', 'locale'],
    busca: ['term', 'canonical'],
    campos: [
      { nome: 'term', rotulo: 'Termo', tipo: 'text', obrigatorio: true, larga: true },
      {
        nome: 'kind',
        rotulo: 'Tipo',
        tipo: 'select',
        opcoes: ['canonical', 'forbidden', 'do_not_translate', 'official_title', 'pillar'],
      },
      { nome: 'canonical', rotulo: 'Equivalente canônico', tipo: 'text', larga: true },
      { nome: 'locale', rotulo: 'Idioma', tipo: 'select', opcoes: LOCAIS },
      { nome: 'notes', rotulo: 'Notas', tipo: 'textarea', larga: true },
    ],
  },
}
