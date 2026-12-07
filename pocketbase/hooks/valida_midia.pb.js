// valida_midia.pb.js — nenhuma mídia entra sem direitos declarados
//
// REGRA DO CORE (especificação do Daniel, 07/12/2026):
//   "nenhuma imagem é publicada sem origem e licença declaradas"
//   e: "Se [a declaração] estiver desmarcada, a função mediaBlockers sinaliza
//       a mídia e o Publish Engine bloqueia a publicação."
//
// A MESMA regra aplicada no ponto de gravação: é mais barato recusar aqui do
// que descobrir no Core que a peça não publica.
//
// O QUE GARANTE
//   1. FOTO é UPLOAD, nunca URL (decisão do Daniel: "para fotos sempre upload
//      sem URL"). Foto por link escapa do controle de direitos: o arquivo pode
//      sumir, mudar ou nunca ter sido licenciado.
//   2. VÍDEO aceita upload OU `video_url` — os dois.
//   3. `license_type` obrigatório, e só os 7 valores do Core. CC-BY-NC e
//      CC-BY-ND NÃO entram: a Figaro comercializa experiências, então licença
//      não-comercial ou sem-derivados é proibida (Lei 9.610/98).
//   4. CC_BY / CC_BY_SA / CC0 exigem `photographer` — o crédito do Core é
//      montado com photographer + license; `credit` sozinho só vale para
//      copyright.
//   5. `rights_guaranteed` marcado. Sem a declaração o Core bloqueia.
//   6. `ai_generated` exige `ai_tool`.
//
// ARMADILHA MEDIDA (07/12, custou 2 aplicações): no hook de REQUEST o campo
// de arquivo NÃO vem como string. Vem como OBJETO
// `{"reader":…, "name":"foto_xxx.jpg", "originalName":"foto.jpg", "size":N}`
// quando há upload, e como string vazia `""` quando não há. Testar
// `getString('file') === ''` recusava até o upload válido. O certo é olhar o
// tipo: objeto com `name` = tem arquivo.
//
// Nota (JSVM): lógica inline em cada callback — o deploy recusa função de
// nível superior dentro de callback.

onRecordCreateRequest((e) => {
  const r = e.record
  const kind = r.getString('kind')
  const arquivo = r.get('file')
  const temArquivo = !!arquivo && typeof arquivo === 'object'
  const videoUrl = r.getString('video_url')

  if (kind === 'photo') {
    if (!temArquivo) {
      throw new BadRequestError('Foto precisa de upload do arquivo. Foto por URL não é aceita.')
    }
    if (videoUrl !== '') {
      throw new BadRequestError('`video_url` só vale para vídeo. Foto é sempre upload.')
    }
  } else if (kind === 'video') {
    if (!temArquivo && videoUrl === '') {
      throw new BadRequestError('Vídeo precisa de upload ou de `video_url`.')
    }
  } else {
    throw new BadRequestError('`kind` precisa ser "photo" ou "video".')
  }

  const licenca = r.getString('license_type')
  const LICENCAS = [
    'figaro_commercial',
    'licensed',
    'press_kit',
    'courtesy',
    'CC_BY',
    'CC_BY_SA',
    'CC0',
  ]
  if (licenca === '') {
    throw new BadRequestError(
      'Toda mídia precisa de `license_type`. Licenças não comerciais (CC-BY-NC) e ' +
        'sem derivados (CC-BY-ND) não são aceitas: a Figaro comercializa experiências.',
    )
  }
  if (LICENCAS.indexOf(licenca) < 0) {
    throw new BadRequestError('Licença "' + licenca + '" não é aceita. Use: ' + LICENCAS.join(', '))
  }

  if (licenca === 'CC_BY' || licenca === 'CC_BY_SA' || licenca === 'CC0') {
    if (r.getString('photographer').trim() === '') {
      throw new BadRequestError(
        'Licença ' +
          licenca +
          ' exige `photographer`. O crédito do Core usa ' +
          'photographer + license; `credit` sozinho só vale para copyright.',
      )
    }
  }

  if (!r.getBool('rights_guaranteed')) {
    throw new BadRequestError(
      'Marque `rights_guaranteed`: "Confirmo que possuo autorização escrita ou ' +
        'licença para uso comercial desta mídia pela Figaro XP". Sem isso o Core ' +
        'bloqueia a publicação.',
    )
  }

  if (r.getBool('ai_generated') && r.getString('ai_tool').trim() === '') {
    throw new BadRequestError('Mídia gerada por IA precisa de `ai_tool`.')
  }

  e.next()
}, 'media')

onRecordUpdateRequest((e) => {
  const r = e.record
  const kind = r.getString('kind')
  const arquivo = r.get('file')
  // No UPDATE sem troca de arquivo, `file` chega como o NOME gravado (string).
  const temArquivo =
    (!!arquivo && typeof arquivo === 'object') || (typeof arquivo === 'string' && arquivo !== '')
  const videoUrl = r.getString('video_url')

  if (kind === 'photo') {
    if (!temArquivo) {
      throw new BadRequestError('Foto precisa de upload do arquivo. Foto por URL não é aceita.')
    }
    if (videoUrl !== '') {
      throw new BadRequestError('`video_url` só vale para vídeo. Foto é sempre upload.')
    }
  } else if (kind === 'video') {
    if (!temArquivo && videoUrl === '') {
      throw new BadRequestError('Vídeo precisa de upload ou de `video_url`.')
    }
  } else {
    throw new BadRequestError('`kind` precisa ser "photo" ou "video".')
  }

  const licenca = r.getString('license_type')
  const LICENCAS = [
    'figaro_commercial',
    'licensed',
    'press_kit',
    'courtesy',
    'CC_BY',
    'CC_BY_SA',
    'CC0',
  ]
  if (licenca === '') {
    throw new BadRequestError('Toda mídia precisa de `license_type`.')
  }
  if (LICENCAS.indexOf(licenca) < 0) {
    throw new BadRequestError('Licença "' + licenca + '" não é aceita. Use: ' + LICENCAS.join(', '))
  }

  if (licenca === 'CC_BY' || licenca === 'CC_BY_SA' || licenca === 'CC0') {
    if (r.getString('photographer').trim() === '') {
      throw new BadRequestError('Licença ' + licenca + ' exige `photographer`.')
    }
  }

  if (!r.getBool('rights_guaranteed')) {
    throw new BadRequestError(
      'Marque `rights_guaranteed`. Sem a declaração o Core bloqueia a publicação.',
    )
  }

  if (r.getBool('ai_generated') && r.getString('ai_tool').trim() === '') {
    throw new BadRequestError('Mídia gerada por IA precisa de `ai_tool`.')
  }

  e.next()
}, 'media')
