import { Component, type ErrorInfo, type ReactNode } from 'react'
import { HiOutlineExclamationTriangle } from 'react-icons/hi2'
import { Button } from './ui'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  error: Error | null
}

// Rede de segurança do app inteiro. Sem isso, QUALQUER erro não tratado
// durante o render (uma referência nula, um dado inesperado) derruba a
// árvore inteira do React e deixa uma tela em branco, sem nenhuma pista do
// que aconteceu — exatamente o sintoma "travou, não apareceu nada" que é
// impossível de diagnosticar a distância. Com isso, pelo menos aparece uma
// mensagem e um jeito de tentar de novo, e o erro fica no console.
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erro não tratado na interface:', error, info.componentStack)
  }

  render() {
    if (!this.state.error) {
      return this.props.children
    }
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-chalk px-6 text-center">
        <HiOutlineExclamationTriangle className="h-10 w-10 text-crayon-red" />
        <p className="text-base font-medium text-slate-dark">
          Algo deu errado ao carregar esta tela.
        </p>
        <p className="max-w-sm text-sm text-slate-mid">
          Tente novamente. Se o problema continuar, avise a coordenação com o
          que você estava fazendo antes de aparecer este aviso.
        </p>
        <Button onClick={() => this.setState({ error: null })}>Tentar de novo</Button>
      </div>
    )
  }
}
