import { Component, type ErrorInfo, type ReactNode } from 'react'
import { NotionButton } from './ui/NotionButton'

type Props = { children: ReactNode }
type State = { hasError: boolean; message: string }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Something went wrong' }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary:', error.message, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#fbfbfa] flex items-center justify-center px-4">
          <div className="notion-page-card max-w-md w-full text-center">
            <h1 className="text-xl font-semibold text-[#37352f] mb-2">Something went wrong</h1>
            <p className="text-sm text-[rgba(55,53,47,0.55)] mb-6">
              {this.state.message || 'An unexpected error occurred. Please refresh and try again.'}
            </p>
            <NotionButton fullWidth onClick={() => window.location.reload()}>
              Refresh page
            </NotionButton>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
