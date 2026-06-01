import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

export type ToastType = 'error' | 'success'

type ToastItem = {
  id: string
  message: string
  type: ToastType
}

type ToastApi = {
  error: (message: string) => void
  success: (message: string) => void
}

const ToastContext = createContext<ToastApi | null>(null)

/** Imperative toast API (works outside React hooks) */
export const toast: ToastApi = {
  error: (message: string) => {
    dispatchToast(message, 'error')
  },
  success: (message: string) => {
    dispatchToast(message, 'success')
  },
}

let dispatchToast: (message: string, type: ToastType) => void = (message, type) => {
  console[type === 'error' ? 'error' : 'log'](`[toast:${type}]`, message)
}

export function parseApiMessage(data: unknown, fallback = 'Something went wrong'): string {
  if (!data || typeof data !== 'object') return fallback
  const msg = (data as { message?: unknown }).message
  if (Array.isArray(msg)) return msg.filter((m) => typeof m === 'string').join('. ') || fallback
  if (typeof msg === 'string' && msg.trim()) return msg
  return fallback
}

const TOAST_DURATION_MS = 4500

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const show = useCallback((message: string, type: ToastType) => {
    const trimmed = message.trim()
    if (!trimmed) return
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
    setToasts((prev) => [...prev, { id, message: trimmed, type }])
    window.setTimeout(() => dismiss(id), TOAST_DURATION_MS)
  }, [dismiss])

  useEffect(() => {
    dispatchToast = show
    return () => {
      dispatchToast = (message, type) => {
        console[type === 'error' ? 'error' : 'log'](`[toast:${type}]`, message)
      }
    }
  }, [show])

  const api = useMemo<ToastApi>(
    () => ({
      error: (message: string) => show(message, 'error'),
      success: (message: string) => show(message, 'success'),
    }),
    [show],
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed top-4 left-0 right-0 z-[200] flex flex-col items-center gap-2 px-4 sm:items-end sm:pr-6"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="alert"
            className={`pointer-events-auto w-full max-w-sm rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
              t.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            <div className="flex items-start gap-2">
              {t.type === 'error' ? (
                <svg className="h-5 w-5 shrink-0 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              ) : (
                <svg className="h-5 w-5 shrink-0 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              )}
              <p className="flex-1 leading-snug">{t.message}</p>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className={`shrink-0 rounded p-0.5 ${t.type === 'error' ? 'text-red-400 hover:text-red-600' : 'text-emerald-400 hover:text-emerald-600'}`}
                aria-label="Dismiss"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    return toast
  }
  return ctx
}
