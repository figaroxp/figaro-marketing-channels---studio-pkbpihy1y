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
//
// 08/12/2026 — TELAS ALINHADAS AO CORE (9 prints do editor do Gossip).
// Esta é a correção mais séria até aqui, porque o problema não era estético:
// a tela e o banco falavam línguas diferentes e o PocketBase descartava em
// SILÊNCIO. Provado por HTTP e abrindo as telas logado:
//   · Pautas mandava `title` + `status: aberta`; o banco tem `topic` +
//     `status: sugerida` → TODA pauta dava 400. Nenhuma pauta podia ser criada.
//   · Peças apontava para o módulo `pieces`, que não existe (o real é
//     `content_pieces`) → "Módulo não configurado". As 7 peças nunca apareceram.
//   · Peças oferecia `format` com carrossel/reel/post; esse campo NÃO existe
//     em content_pieces → gravava null sem erro.
//   · Ofertas mostrava `discount_pct` e `valid_until`, que não existem → foi
//     assim que eu "medi" 16/16 ofertas vencidas comparando campo inexistente.
//   · Fontes usava `name`/`kind`/`active`, que não existem.
//   · "Artigos" apontava para módulo inexistente ("Configuração faltando").
//   · `body_blocks` ia como string vazia e o hook recusava com
//     "precisa ser uma lista de blocos" — a matéria não gravava de jeito nenhum.
// Correções: campos reais em cada tela, `post_format`/`link_target` do catálogo,
// editor de blocos de verdade, select obrigatório abrindo no primeiro valor, e
// a mensagem de erro passou a mostrar o detalhe do PocketBase em vez de
// "Something went wrong."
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
  // Editor de blocos do corpo da matéria. NÃO é um campo do banco: é o JSON
  // `body_blocks` renderizado como o editor do Core mostra (botões "+ text",
  // "+ heading", "+ image", "+ quote", "+ cta", "+ video" e a lista de blocos
  // com subir/descer/apagar). Os 6 tipos são travados pelo hook.
  | 'body_blocks'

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

const STATUS_PUBLICACAO = ['rascunho', 'aprovado', 'agendado', 'publicado', 'descartado']
// Status da MATÉRIA (assets). Espelha o editor do Core (prints de 08/12):
// Rascunho · Agendado · Publicado · Arquivado. Os outros três que existiam
// aqui (`pauta`, `em teste`, `pronto Core`) continuam válidos porque são o
// caminho interno até a matéria ficar pronta — o Core só vê os 4 últimos.
const STATUS_MATERIA = [
  'pauta',
  'rascunho',
  'em teste',
  'pronto Core',
  'agendado',
  'publicado',
  'arquivado',
]

// Licença de mídia — ESPELHO de `public.entity_media.license_type` do Core.
//
// FONTE: o DDL do Core enviado pelo Daniel em 07/12, constraint
// `entity_media_license_type_chk`:
//   'copyright' · 'CC_BY' · 'CC_BY_SA' · 'CC0' · 'figaro_commercial' · 'guest_consent'
//
// SEIS valores — os mesmos, na mesma grafia. Antes daqui havia 7, com TRÊS
// que o Core nunca teve (licensed, press_kit, courtesy): invenção minha.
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
    busca: ['title', 'notes', 'handle'],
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
        opcoes: ['geral', 'evento', 'nicho'],
      },
      { nome: 'handle', rotulo: '@ ou identificador', tipo: 'text' },
      { nome: 'url', rotulo: 'Endereço', tipo: 'url', larga: true },
      { nome: 'has_audience', rotulo: 'Tem audiência real', tipo: 'bool' },
      { nome: 'notes', rotulo: 'Observações', tipo: 'textarea', larga: true },
    ],
  },

  publications: {
    colecao: 'publications',
    titulo: 'Publicações',
    subtitulo: 'O que vai ao ar, em qual canal e quando.',
    campoTitulo: 'tracking_code',
    ordenar: '-scheduled_for',
    expandir: 'channel,asset,post_format',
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
        rotulo: 'Matéria',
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
      // Formato de publicação e link vêm do catálogo (0116). Sem isso, a peça
      // de WhatsApp e a de Instagram saem com a mesma instrução — que é o que
      // o Daniel pediu para não acontecer.
      {
        nome: 'post_format',
        rotulo: 'Formato de publicação',
        tipo: 'relacao',
        colecao: 'post_formats',
        rotuloRelacao: 'label',
      },
      {
        nome: 'link_target',
        rotulo: 'Link de destino',
        tipo: 'relacao',
        colecao: 'link_targets',
        rotuloRelacao: 'label',
      },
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
    colunas: ['title', 'post_format', 'pillar', 'status'],
    filtros: ['post_format', 'pillar', 'status'],
    busca: ['title', 'summary'],
    campos: [
      { nome: 'title', rotulo: 'Título', tipo: 'text', obrigatorio: true, larga: true },
      // FORMATO DE PUBLICAÇÃO — antes aqui havia um campo `format` com valores
      // inventados (carrossel/reel/stories/post/thread/newsletter/whatsapp)
      // que NUNCA existiu no banco: o PocketBase descartava em silêncio e
      // gravava null. Provado por HTTP em 08/12. Agora aponta para o catálogo
      // `post_formats`, que tem a proporção, o pixel e o limite de cada um.
      {
        nome: 'post_format',
        rotulo: 'Formato de publicação',
        tipo: 'relacao',
        colecao: 'post_formats',
        rotuloRelacao: 'label',
      },
      {
        nome: 'link_target',
        rotulo: 'Link de destino',
        tipo: 'relacao',
        colecao: 'link_targets',
        rotuloRelacao: 'label',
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
        rotuloRelacao: 'topic',
      },
      { nome: 'summary', rotulo: 'Resumo', tipo: 'textarea', larga: true },
      {
        nome: 'status',
        rotulo: 'Status',
        // Valores REAIS do banco (`content_pieces.status` = ativa | arquivada).
        // A tela oferecia pauta/rascunho/em teste/pronto Core/publicado/
        // arquivado — nenhum existe aqui, e o PocketBase recusaria a gravação
        // com validation_invalid_value.
        tipo: 'select',
        opcoes: ['ativa', 'arquivada'],
      },
      { nome: 'categories', rotulo: 'Categorias', tipo: 'categorias_multi' },
    ],
  },

  briefs: {
    colecao: 'briefs',
    titulo: 'Pautas',
    subtitulo: 'A ideia antes de virar peça.',
    campoTitulo: 'topic',
    ordenar: '-created',
    colunas: ['topic', 'pillar', 'locale', 'window_start', 'status'],
    filtros: ['pillar', 'locale', 'status'],
    busca: ['topic', 'angle', 'keywords'],
    campos: [
      // O CAMPO É `topic`, não `title`. A tela mandava `title` (que não
      // existe) e `status: aberta` (valor inexistente) — resultado: TODA
      // criação de pauta dava 400 e nenhuma pauta podia ser gravada.
      // Provado por HTTP em 08/12: {"status":"Invalid value aberta.",
      // "topic":"Cannot be blank."}
      { nome: 'topic', rotulo: 'Tema da pauta', tipo: 'text', obrigatorio: true, larga: true },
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
      {
        nome: 'channels',
        rotulo: 'Canais previstos',
        tipo: 'relacao_multi',
        colecao: 'channels',
        rotuloRelacao: 'code',
      },
      {
        nome: 'link_target',
        rotulo: 'Link de destino',
        tipo: 'relacao',
        colecao: 'link_targets',
        rotuloRelacao: 'label',
      },
      { nome: 'notes', rotulo: 'Observações', tipo: 'textarea', larga: true },
      {
        nome: 'status',
        rotulo: 'Status',
        obrigatorio: true,
        // Valores REAIS de `briefs.status`. A tela oferecia 'aberta',
        // 'consumida' e 'aprovada' — só 'aprovada' existe.
        tipo: 'select',
        opcoes: ['sugerida', 'aprovada', 'em teste', 'aprovada Core', 'descartada'],
      },
      { nome: 'discard_reason', rotulo: 'Motivo do descarte', tipo: 'textarea', larga: true },
      { nome: 'categories', rotulo: 'Categorias', tipo: 'categorias_multi' },
    ],
  },

  offers: {
    colecao: 'offers',
    titulo: 'Ofertas',
    subtitulo: 'Ofertas de partner — o que o guest paga menos.',
    campoTitulo: 'title',
    ordenar: '-created',
    expandir: 'experience',
    // COLUNAS REAIS do banco. Antes aqui havia `discount_pct` e `valid_until`,
    // que não existem e por isso apareciam sempre vazias — foi assim que eu
    // "medi" 16/16 ofertas vencidas em 08/12: comparando um campo inexistente.
    colunas: ['partner', 'product', 'discount_label', 'book_by', 'status'],
    filtros: ['status', 'benefit_type', 'source_kind'],
    busca: ['title', 'partner', 'product', 'discount_label'],
    campos: [
      // `partner` e `product` são os dois campos OBRIGATÓRIOS do banco.
      {
        nome: 'partner',
        rotulo: 'Partner',
        tipo: 'text',
        obrigatorio: true,
        larga: true,
        placeholder: 'Booking, GetYourGuide, Viator, Tiqets, Civitatis…',
      },
      {
        nome: 'product',
        rotulo: 'Produto',
        tipo: 'text',
        obrigatorio: true,
        larga: true,
        placeholder: 'Ex.: hotéis na Itália, Coliseu, carros',
      },
      { nome: 'title', rotulo: 'Título da oferta', tipo: 'text', larga: true },
      {
        nome: 'experience',
        rotulo: 'Experiência',
        tipo: 'relacao',
        colecao: 'experiences',
        rotuloRelacao: 'title',
        bloquearInativos: true,
      },
      // "até 68%" é TEXTO, não percentual: a oferta de partner quase sempre é
      // "até X% em produtos selecionados", e um número isolado perderia o
      // "selecionados" — que é justamente o que não se pode omitir.
      {
        nome: 'discount_label',
        rotulo: 'Desconto (como se anuncia)',
        tipo: 'text',
        larga: true,
        placeholder: 'Ex.: até 68% em hotéis selecionados',
      },
      {
        nome: 'benefit_type',
        rotulo: 'Tipo de benefício',
        tipo: 'select',
        obrigatorio: true,
        opcoes: ['Desconto ao guest', 'Comissão B2B', 'Cortesia', 'Sorteio/Incentivo'],
        opcoesRotulo: {
          'Desconto ao guest': 'Desconto ao guest — o guest paga menos (pode virar post)',
          'Comissão B2B': 'Comissão B2B — a Figaro ganha mais (decisão de margem, NÃO é post)',
          Cortesia: 'Cortesia — cortesia ao guest ou à Figaro',
          'Sorteio/Incentivo': 'Sorteio/incentivo — ação de partner (NÃO é post)',
        },
      },
      // DUAS DATAS, e a diferença importa: `book_by` é até quando se reserva,
      // `travel_until` é até quando se viaja. Chamar de "vencida" só com
      // `book_by` no passado E `travel_until` também.
      { nome: 'book_by', rotulo: 'Reservar até', tipo: 'data' },
      { nome: 'travel_until', rotulo: 'Viajar até', tipo: 'data' },
      { nome: 'restrictions', rotulo: 'Restrições', tipo: 'textarea', larga: true },
      {
        nome: 'source_kind',
        rotulo: 'De onde veio',
        tipo: 'select',
        opcoes: ['E-mail', 'Portal de afiliado', 'Web', 'Direto do partner'],
      },
      {
        nome: 'category_slug',
        rotulo: 'Slug da categoria',
        tipo: 'text',
        placeholder: 'Do nó da taxonomia, ex.: transfers (opcional)',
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
    campoTitulo: 'title',
    ordenar: 'title',
    colunas: ['title', 'source_type', 'market', 'reliability', 'status'],
    filtros: ['source_type', 'market', 'reliability', 'status'],
    busca: ['title', 'notes'],
    campos: [
      // O CAMPO É `title` + `url`, e `source_type` tem 7 valores REAIS. A tela
      // oferecia `name`, `kind` (partner_email/portal/web/manual) e `active`,
      // que não existem no banco.
      { nome: 'title', rotulo: 'Nome da fonte', tipo: 'text', obrigatorio: true, larga: true },
      { nome: 'url', rotulo: 'Endereço', tipo: 'url', obrigatorio: true, larga: true },
      {
        nome: 'source_type',
        rotulo: 'Tipo',
        tipo: 'select',
        opcoes: ['venue', 'festival', 'teatro', 'agenda', 'veículo', 'API', 'oficial'],
        opcoesRotulo: {
          venue: 'Venue / casa',
          festival: 'Festival',
          teatro: 'Teatro',
          agenda: 'Agenda de eventos',
          veículo: 'Veículo de imprensa',
          API: 'API',
          oficial: 'Site oficial',
        },
      },
      { nome: 'market', rotulo: 'Mercado', tipo: 'multi', opcoes: MERCADOS },
      {
        nome: 'category',
        rotulo: 'Categoria editorial',
        tipo: 'select',
        opcoes: CATEGORIAS_LISTA,
      },
      {
        nome: 'reliability',
        rotulo: 'Confiabilidade',
        tipo: 'select',
        opcoes: ['alta', 'média', 'a confirmar'],
      },
      { nome: 'last_checked_at', rotulo: 'Conferida em', tipo: 'data' },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        opcoes: ['ativa', 'instável', 'morta'],
      },
      { nome: 'categories', rotulo: 'Categorias', tipo: 'categorias_multi' },
      { nome: 'notes', rotulo: 'Observações', tipo: 'textarea', larga: true },
    ],
  },

  // MATÉRIAS — espelho do editor do Figaro Gossip no Core (prints de 08/12).
  // Não existia: /artigos caía em "Configuração faltando".
  assets: {
    colecao: 'assets',
    titulo: 'Matérias',
    subtitulo: 'A matéria do Figaro Gossip: do rascunho à publicação no Core.',
    campoTitulo: 'title',
    ordenar: '-created',
    expandir: 'author_ref,brief',
    colunas: ['title', 'author_ref', 'format', 'status', 'is_hero'],
    filtros: ['status', 'format', 'author_ref'],
    busca: ['title', 'subtitle', 'proposed_slug', 'tags'],
    campos: [
      { nome: 'title', rotulo: 'Título', tipo: 'text', obrigatorio: true, larga: true },
      { nome: 'subtitle', rotulo: 'Subtítulo', tipo: 'text', larga: true },
      // Categoria OPCIONAL (Daniel, 08/12): se existir é recomendada; o eixo
      // que vale é a taxonomia, que aceita mais de uma (crossmarket).
      { nome: 'category', rotulo: 'Categoria editorial', tipo: 'select', opcoes: CATEGORIAS_LISTA },
      {
        nome: 'author_ref',
        rotulo: 'Autor',
        tipo: 'relacao',
        colecao: 'authors',
        rotuloRelacao: 'display_name',
      },
      {
        nome: 'brief',
        rotulo: 'Pauta de origem',
        tipo: 'relacao',
        colecao: 'briefs',
        rotuloRelacao: 'topic',
      },
      {
        nome: 'cover_image',
        rotulo: 'Imagem de capa',
        tipo: 'arquivo',
        aceita: 'image/jpeg,image/png,image/webp,image/avif',
        larga: true,
      },
      {
        nome: 'body_blocks',
        rotulo: 'Corpo da matéria (blocos)',
        tipo: 'body_blocks',
        larga: true,
      },
      // Slug: PREENCHIDO, nunca gerado pelo Studio (Daniel, 08/12).
      {
        nome: 'proposed_slug',
        rotulo: 'Slug (preenchido, não gerado)',
        tipo: 'text',
        obrigatorio: true,
        larga: true,
        placeholder: 'ex.: opera-em-milao',
      },
      {
        nome: 'meta_description',
        rotulo: 'Meta description (SEO, até 160)',
        tipo: 'textarea',
        larga: true,
      },
      {
        nome: 'format',
        rotulo: 'Formato editorial',
        tipo: 'select',
        opcoes: ['news', 'guide', 'interview', 'list', 'opinion', 'review'],
        opcoesRotulo: {
          news: 'Notícia',
          guide: 'Guia',
          interview: 'Entrevista',
          list: 'Lista',
          opinion: 'Opinião',
          review: 'Resenha',
        },
      },
      { nome: 'reading_time', rotulo: 'Tempo de leitura (min)', tipo: 'numero' },
      { nome: 'country_code', rotulo: 'País (ISO)', tipo: 'text' },
      { nome: 'city_slug', rotulo: 'Cidade (mercado da matéria)', tipo: 'text' },
      { nome: 'tags', rotulo: 'Tags (separadas por vírgula)', tipo: 'text', larga: true },
      { nome: 'evergreen', rotulo: 'Evergreen', tipo: 'bool' },
      { nome: 'sponsored', rotulo: 'Patrocinado', tipo: 'bool' },
      { nome: 'has_cta', rotulo: 'Exibir CTAs comerciais', tipo: 'bool' },
      {
        nome: 'categories',
        rotulo: 'Categorias (taxonomia, pode ser mais de uma)',
        tipo: 'categorias_multi',
      },
      {
        nome: 'link_target',
        rotulo: 'Link de destino',
        tipo: 'relacao',
        colecao: 'link_targets',
        rotuloRelacao: 'label',
      },
      {
        nome: 'post_format',
        rotulo: 'Formato de publicação',
        tipo: 'relacao',
        colecao: 'post_formats',
        rotuloRelacao: 'label',
      },
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        obrigatorio: true,
        opcoes: STATUS_MATERIA,
      },
      { nome: 'published_at', rotulo: 'Publicado em', tipo: 'data' },
      { nome: 'is_hero', rotulo: 'Colocar no HERO da home', tipo: 'bool' },
      { nome: 'url', rotulo: 'URL publicada', tipo: 'url', larga: true },
      { nome: 'notes', rotulo: 'Observações internas', tipo: 'textarea', larga: true },
      { nome: 'core_article_id', rotulo: 'ID no Core', tipo: 'text', sistema: true },
      { nome: 'core_status', rotulo: 'Status no Core', tipo: 'text', sistema: true },
    ],
  },

  // CTAs — a aba "CTAs do artigo" do Core. O bloco `cta` do corpo aponta para
  // `cta_key`, e antes não havia ONDE a CTA viver.
  ctas: {
    colecao: 'ctas',
    titulo: 'CTAs',
    subtitulo: 'Os convites comerciais que entram na matéria.',
    campoTitulo: 'title',
    ordenar: 'sort_order',
    expandir: 'asset',
    colunas: ['title', 'kind', 'price', 'currency', 'asset'],
    filtros: ['kind', 'locale', 'active'],
    busca: ['title', 'subtitle', 'cta_key'],
    campos: [
      {
        nome: 'cta_key',
        rotulo: 'Identificador (usado pelo bloco cta)',
        tipo: 'text',
        obrigatorio: true,
        larga: true,
        placeholder: 'ex.: concierge-pt',
      },
      { nome: 'title', rotulo: 'Título', tipo: 'text', larga: true },
      { nome: 'subtitle', rotulo: 'Subtítulo', tipo: 'text', larga: true },
      {
        nome: 'kind',
        rotulo: 'Tipo',
        tipo: 'select',
        obrigatorio: true,
        opcoes: ['marketplace', 'concierge', 'affiliate', 'bottega', 'external'],
        opcoesRotulo: {
          marketplace: 'Marketplace — produto do catálogo',
          concierge: 'Concierge — WhatsApp',
          affiliate: 'Afiliado — link de partner',
          bottega: 'Bottega 15',
          external: 'Externo — outro endereço',
        },
      },
      // URL só faz sentido para external/affiliate (é o que o print diz).
      { nome: 'url', rotulo: 'URL de destino (external/affiliate)', tipo: 'url', larga: true },
      { nome: 'price', rotulo: 'Preço', tipo: 'numero' },
      { nome: 'currency', rotulo: 'Moeda', tipo: 'select', opcoes: ['BRL', 'EUR', 'USD', 'GBP'] },
      { nome: 'image_url', rotulo: 'URL da imagem', tipo: 'url', larga: true },
      {
        nome: 'link_target',
        rotulo: 'Link do catálogo',
        tipo: 'relacao',
        colecao: 'link_targets',
        rotuloRelacao: 'label',
      },
      {
        nome: 'asset',
        rotulo: 'Matéria',
        tipo: 'relacao',
        colecao: 'assets',
        rotuloRelacao: 'title',
      },
      { nome: 'locale', rotulo: 'Idioma', tipo: 'select', opcoes: LOCAIS },
      { nome: 'active', rotulo: 'Ativa', tipo: 'bool' },
      { nome: 'sort_order', rotulo: 'Ordem', tipo: 'numero' },
      { nome: 'notes', rotulo: 'Observações', tipo: 'textarea', larga: true },
    ],
  },

  // AUTORES — o "Autor *" do editor do Core era texto livre; hoje é lista.
  authors: {
    colecao: 'authors',
    titulo: 'Autores',
    subtitulo: 'Quem assina a matéria — gente, IA ou a marca.',
    campoTitulo: 'display_name',
    ordenar: 'sort_order',
    colunas: ['display_name', 'kind', 'active'],
    filtros: ['kind', 'active'],
    busca: ['display_name', 'author_key', 'bio'],
    campos: [
      { nome: 'author_key', rotulo: 'Identificador', tipo: 'text', obrigatorio: true },
      {
        nome: 'display_name',
        rotulo: 'Nome exibido',
        tipo: 'text',
        obrigatorio: true,
        larga: true,
      },
      {
        nome: 'kind',
        rotulo: 'Tipo',
        tipo: 'select',
        opcoes: ['humano', 'ia', 'marca'],
        opcoesRotulo: { humano: 'Humano', ia: 'Inteligência artificial', marca: 'Marca' },
      },
      { nome: 'bio', rotulo: 'Bio', tipo: 'textarea', larga: true },
      { nome: 'avatar_url', rotulo: 'Avatar', tipo: 'url', larga: true },
      {
        nome: 'user',
        rotulo: 'Conta do Studio',
        tipo: 'relacao',
        colecao: 'users',
        rotuloRelacao: 'email',
      },
      { nome: 'active', rotulo: 'Ativo', tipo: 'bool' },
      { nome: 'sort_order', rotulo: 'Ordem', tipo: 'numero' },
    ],
  },

  // FORMATOS DE PUBLICAÇÃO — catálogo, não enum: os limites da Meta mudam
  // todo ano e em catálogo muda-se a LINHA, não o schema.
  post_formats: {
    colecao: 'post_formats',
    titulo: 'Formatos de publicação',
    subtitulo: 'Carrossel, reel, story, feed — com a medida real de cada um.',
    campoTitulo: 'label',
    ordenar: 'sort_order',
    colunas: ['label', 'platform', 'aspect_ratio', 'max_items', 'max_duration_s'],
    filtros: ['platform', 'placement', 'media_kind'],
    busca: ['label', 'format_key'],
    campos: [
      { nome: 'format_key', rotulo: 'Identificador', tipo: 'text', obrigatorio: true },
      { nome: 'label', rotulo: 'Nome', tipo: 'text', obrigatorio: true, larga: true },
      {
        nome: 'platform',
        rotulo: 'Plataforma',
        tipo: 'select',
        opcoes: PLATAFORMAS,
        obrigatorio: true,
      },
      { nome: 'placement', rotulo: 'Posição', tipo: 'text' },
      { nome: 'media_kind', rotulo: 'Tipo de mídia', tipo: 'text' },
      { nome: 'aspect_ratio', rotulo: 'Proporção', tipo: 'text' },
      { nome: 'width_px', rotulo: 'Largura (px)', tipo: 'numero' },
      { nome: 'height_px', rotulo: 'Altura (px)', tipo: 'numero' },
      { nome: 'min_items', rotulo: 'Mínimo de itens', tipo: 'numero' },
      { nome: 'max_items', rotulo: 'Máximo de itens', tipo: 'numero' },
      { nome: 'max_duration_s', rotulo: 'Duração máxima (s)', tipo: 'numero' },
      { nome: 'max_file_mb', rotulo: 'Arquivo máximo (MB)', tipo: 'numero' },
      { nome: 'file_types', rotulo: 'Tipos aceitos', tipo: 'text', larga: true },
      { nome: 'text_limit', rotulo: 'Limite de texto (caracteres)', tipo: 'numero' },
      { nome: 'safe_zone', rotulo: 'Área segura', tipo: 'text', larga: true },
      { nome: 'notes', rotulo: 'Observações', tipo: 'textarea', larga: true },
      { nome: 'source', rotulo: 'Fonte da especificação', tipo: 'text', larga: true },
      { nome: 'checked_at', rotulo: 'Conferido em', tipo: 'data' },
      { nome: 'active', rotulo: 'Ativo', tipo: 'bool' },
      { nome: 'sort_order', rotulo: 'Ordem', tipo: 'numero' },
    ],
  },

  // LINKS — Concierge, site, Biz e os afiliados (gerais e por experiência).
  link_targets: {
    colecao: 'link_targets',
    titulo: 'Links',
    subtitulo: 'Destinos prontos: Concierge, site, Biz e afiliados.',
    campoTitulo: 'label',
    ordenar: 'link_key',
    colunas: ['label', 'kind', 'scope', 'partner', 'active'],
    filtros: ['kind', 'scope', 'locale', 'active'],
    busca: ['label', 'link_key', 'partner', 'experience_label'],
    campos: [
      { nome: 'link_key', rotulo: 'Identificador', tipo: 'text', obrigatorio: true },
      { nome: 'label', rotulo: 'Nome', tipo: 'text', obrigatorio: true, larga: true },
      {
        nome: 'kind',
        rotulo: 'Tipo',
        tipo: 'select',
        opcoes: ['Figaro', 'Afiliado', 'Partner', 'Social', 'Rastreio'],
      },
      {
        nome: 'scope',
        rotulo: 'Alcance',
        tipo: 'select',
        opcoes: ['geral', 'experiencia'],
        opcoesRotulo: {
          geral: 'Geral — o programa inteiro (ex.: Booking.com em geral)',
          experiencia: 'De uma experiência (ex.: Coliseu pela Viator)',
        },
      },
      { nome: 'url', rotulo: 'Endereço', tipo: 'url', obrigatorio: true, larga: true },
      { nome: 'partner', rotulo: 'Partner', tipo: 'text' },
      { nome: 'experience_label', rotulo: 'Experiência', tipo: 'text', larga: true },
      { nome: 'locale', rotulo: 'Idioma', tipo: 'select', opcoes: LOCAIS },
      { nome: 'tracking_code', rotulo: 'Código de rastreio', tipo: 'text' },
      { nome: 'requires_login', rotulo: 'Requer login', tipo: 'bool' },
      { nome: 'active', rotulo: 'Ativo', tipo: 'bool' },
      { nome: 'last_checked_at', rotulo: 'Conferido em', tipo: 'data' },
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
        rotulo: 'Matéria',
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
      // tipo — espelho de `media_type` do Core (image · video · document ·
      // audio · embed). `photo` não existe lá; foto é `image`.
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
      // Foto: SEMPRE upload. Vídeo: upload OU link (regra do Daniel, 07/12).
      {
        nome: 'file',
        rotulo: 'Arquivo (foto obrigatória; vídeo opcional se houver link)',
        tipo: 'arquivo',
        aceita:
          'image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic,image/tiff,application/pdf,video/mp4,video/quicktime,video/webm,video/x-msvideo,video/x-matroska,audio/mpeg,audio/wav,audio/ogg',
        larga: true,
      },
      { nome: 'video_url', rotulo: 'Link do vídeo (só vídeo)', tipo: 'url', larga: true },
      { nome: 'embed_url', rotulo: 'Link incorporado (YouTube, TikTok)', tipo: 'url', larga: true },
      {
        nome: 'format',
        rotulo: 'Formato do arquivo',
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
      // DIREITOS DA IMAGEM — espelho do entity_media do Core.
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
      {
        nome: 'slot',
        rotulo: 'Posição na matéria',
        tipo: 'select',
        opcoes: ['capa', 'corpo', 'cta', 'avatar'],
        opcoesRotulo: {
          capa: 'Capa',
          corpo: 'Corpo do texto',
          cta: 'Bloco de CTA',
          avatar: 'Avatar',
        },
      },
      { nome: 'is_cover', rotulo: 'É a capa da matéria', tipo: 'bool' },
      { nome: 'sort_order', rotulo: 'Ordem no texto', tipo: 'numero' },
      { nome: 'sha256', rotulo: 'Hash SHA-256 (auditoria)', tipo: 'text' },
      {
        nome: 'surface',
        rotulo: 'Superfície de exibição',
        tipo: 'relacao',
        colecao: 'image_surface_specs',
        rotuloRelacao: 'surface_key',
      },
      { nome: 'categories', rotulo: 'Categorias', tipo: 'categorias_multi' },
    ],
  },

  seo_audits: {
    colecao: 'seo_audits',
    titulo: 'Auditoria SEO',
    subtitulo: 'Checagens de SEO por matéria e idioma — cada rodada é uma linha.',
    campoTitulo: 'asset',
    ordenar: '-run_at',
    expandir: 'asset,variant',
    colunas: ['run_at', 'asset', 'locale', 'score', 'status'],
    filtros: ['locale', 'status'],
    busca: ['suggestions'],
    campos: [
      {
        nome: 'asset',
        rotulo: 'Matéria',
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
      { nome: 'status', rotulo: 'Status', tipo: 'select', opcoes: ['ok', 'atenção', 'bloqueado'] },
    ],
  },

  variants: {
    colecao: 'variants',
    titulo: 'Traduções',
    subtitulo: 'A mesma matéria em outro idioma.',
    campoTitulo: 'locale',
    ordenar: 'locale',
    expandir: 'asset',
    colunas: ['locale', 'asset', 'status', 'reading_time'],
    filtros: ['locale', 'status'],
    busca: ['title', 'tags'],
    campos: [
      {
        nome: 'asset',
        rotulo: 'Matéria',
        tipo: 'relacao',
        colecao: 'assets',
        rotuloRelacao: 'title',
        obrigatorio: true,
      },
      { nome: 'locale', rotulo: 'Idioma', tipo: 'select', obrigatorio: true, opcoes: LOCAIS },
      { nome: 'title', rotulo: 'Título traduzido', tipo: 'text', larga: true },
      { nome: 'subtitle', rotulo: 'Subtítulo traduzido', tipo: 'text', larga: true },
      { nome: 'body_blocks', rotulo: 'Corpo traduzido (blocos)', tipo: 'body_blocks', larga: true },
      { nome: 'proposed_slug', rotulo: 'Slug no idioma', tipo: 'text', larga: true },
      { nome: 'meta_description', rotulo: 'Meta description', tipo: 'textarea', larga: true },
      { nome: 'reading_time', rotulo: 'Tempo de leitura (min)', tipo: 'numero' },
      { nome: 'tags', rotulo: 'Tags', tipo: 'text', larga: true },
      {
        nome: 'translation_tool',
        rotulo: 'Ferramenta',
        tipo: 'select',
        opcoes: ['deepl', 'humano', 'deepl+revisao'],
      },
      {
        nome: 'reviewed_by',
        rotulo: 'Revisado por',
        tipo: 'relacao',
        colecao: 'users',
        rotuloRelacao: 'email',
      },
      // Valores REAIS de `variants.status` (o Core usa estes, não rascunho).
      {
        nome: 'status',
        rotulo: 'Status',
        tipo: 'select',
        opcoes: ['machine', 'revisado', 'aprovado', 'com problema'],
      },
      { nome: 'revision', rotulo: 'Revisão', tipo: 'numero' },
      { nome: 'review_note', rotulo: 'Motivo da revisão', tipo: 'textarea', larga: true },
      { nome: 'adjustments', rotulo: 'Ajustes', tipo: 'textarea', larga: true },
    ],
  },

  core_readiness: {
    colecao: 'core_readiness',
    titulo: 'Prontidão para o Core',
    subtitulo: 'O que ainda impede a matéria de virar rascunho no Core.',
    campoTitulo: 'asset',
    ordenar: '-checked_at',
    expandir: 'asset',
    colunas: ['asset', 'checked_at', 'ready', 'blockers'],
    filtros: ['ready'],
    busca: ['blockers'],
    campos: [
      {
        nome: 'asset',
        rotulo: 'Matéria',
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
