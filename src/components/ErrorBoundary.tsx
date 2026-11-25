import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

interface Props {
  children: ReactNode
  /** compacto: para envolver uma página dentro do layout (sidebar continua de pé) */
  compacto?: boolean
}

interface State {
  erro: Error | null
}

/**
 * Fronteira de erro da aplicação: se uma página crashar ao renderizar, mostra
 * uma mensagem com ação de recuperação no lugar de uma tela branca sem nada.
 * Use `compacto` para fronteira por página (dentro do layout); sem ele, o
 * fallback ocupa a tela inteira (fronteira geral do app, em App.tsx).
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { erro: null }

  static getDerivedStateFromError(erro: Error): State {
    return { erro }
  }

  componentDidCatch(erro: Error, info: ErrorInfo) {
    console.error('Erro de renderização capturado:', erro, info.componentStack)
  }

  render() {
    if (!this.state.erro) return this.props.children
    return (
      <div
        role="alert"
        className={
          'flex flex-col items-center justify-center gap-4 bg-neutral-50 px-4 text-center ' +
          (this.props.compacto ? 'py-16' : 'min-h-dvh')
        }
      >
        <h1 className="text-2xl font-bold tracking-tight">Algo deu errado nesta tela</h1>
        <p className="max-w-md text-sm text-muted-foreground">
          Ocorreu um erro inesperado ao renderizar a página. Você pode tentar novamente — se o
          problema persistir, volte ao Dashboard pelo menu ao lado.
        </p>
        <p className="max-w-md truncate rounded-md border border-neutral-200 bg-white px-3 py-2 font-mono text-xs text-neutral-500">
          {this.state.erro.message}
        </p>
        <div className="flex gap-2">
          <Button
            onClick={() => window.location.reload()}
            className="bg-red-600 text-white hover:bg-red-700"
          >
            Recarregar página
          </Button>
          <Button variant="outline" onClick={() => this.setState({ erro: null })}>
            Tentar novamente
          </Button>
        </div>
      </div>
    )
  }
}
