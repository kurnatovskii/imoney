import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import './Toast.css'

type ToastOpts = { message: string; actionLabel?: string; onAction?: () => void | Promise<void> }

const ToastContext = createContext<(t: ToastOpts) => void>(() => {})

export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastOpts | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const show = useCallback((t: ToastOpts) => {
    window.clearTimeout(timer.current)
    setToast(t)
    timer.current = window.setTimeout(() => setToast(null), 6000)
  }, [])

  async function onAction() {
    const t = toast
    setToast(null)
    window.clearTimeout(timer.current)
    await t?.onAction?.()
  }

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <div className="toast" role="status">
          <span>{toast.message}</span>
          {toast.actionLabel && (
            <button type="button" onClick={onAction}>
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}
    </ToastContext.Provider>
  )
}
