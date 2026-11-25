import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

interface Props {
  children: ReactNode
}

interface State {
  erro: Error | null
}

/**
 * Fronteira de erro da aplicação: se uma página crashar ao renderizar, mostra
 * uma mensagem com ação de recuperação no lugar de uma tela branca sem nada.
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
        className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-neutral-50 px-4 text-center"
      >
        <h1 className="text-2xl font-bold tracking-tight">Algo deu errado nesta tela</h1>
        <p className="max-w-md text-sm text-muted-foreground">
          Ocorreu um erro inesperado ao renderizar a página. Você pode tentar recarregar — se o
          problema persistir, volte ao Dashboard.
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
