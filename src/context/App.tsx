/** App-wide state: theme, messages, confirm dialogs, and which dialog is open. */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import * as store from '@/lib/store'

export type ThemeChoice = 'system' | 'light' | 'dark'
export type SettingsSection = 'appearance' | 'features' | 'storage' | 'app' | 'versions' | 'about'

export interface Toast {
  id: number
  message: string
  tone?: 'success' | 'danger' | 'info'
  action?: { label: string; run: () => void }
}

export interface ConfirmRequest {
  title: string
  body?: string
  confirm: string
  danger?: boolean
  resolve: (ok: boolean) => void
}

interface AppValue {
  theme: ThemeChoice
  setTheme: (t: ThemeChoice) => void
  dark: boolean
  highContrast: boolean
  setHighContrast: (v: boolean) => void

  toasts: Toast[]
  toast: (message: string, opts?: Omit<Toast, 'id' | 'message'>) => void
  dismissToast: (id: number) => void

  confirmState: ConfirmRequest | null
  askConfirm: (req: Omit<ConfirmRequest, 'resolve'>) => Promise<boolean>
  settleConfirm: (ok: boolean) => void

  overlay: 'palette' | 'help' | 'settings' | null
  setOverlay: (o: AppValue['overlay']) => void
  section: SettingsSection
  openSettings: (section?: SettingsSection) => void
}

const Ctx = createContext<AppValue | null>(null)

let counter = 0

const systemContrast = () => typeof matchMedia === 'function' && matchMedia('(prefers-contrast: more)').matches
const systemDark = () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches

function withTransition(update: () => void) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
  if (!reduce && doc.startViewTransition) doc.startViewTransition(update)
  else update()
}

export function AppProvider({ children }: { children: ReactNode }) {
  // ---- theme
  const [savedTheme, setThemeState] = store.useSaved<ThemeChoice>('theme', 'system')
  const theme = savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'system'
  const [sysDark, setSysDark] = useState(systemDark)
  const [highContrast, setHC] = store.useSaved<boolean>('contrast', systemContrast)
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const on = () => setSysDark(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const dark = theme === 'dark' || (theme === 'system' && sysDark)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.documentElement.classList.toggle('high-contrast', highContrast)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--surface').trim())
  }, [dark, highContrast])
  const setTheme = useCallback((t: ThemeChoice) => withTransition(() => setThemeState(t)), [setThemeState])
  const setHighContrast = useCallback((v: boolean) => withTransition(() => setHC(v)), [setHC])

  // ---- toasts
  const [toasts, setToasts] = useState<Toast[]>([])
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  const toast = useCallback((message: string, opts: Omit<Toast, 'id' | 'message'> = {}) => {
    const id = ++counter
    setToasts((t) => [...t.slice(-3), { id, message, ...opts }])
    setTimeout(() => dismissToast(id), opts.action ? 8000 : 4500)
  }, [dismissToast])

  // ---- confirm
  const [confirmState, setConfirm] = useState<ConfirmRequest | null>(null)
  const askConfirm = useCallback((req: Omit<ConfirmRequest, 'resolve'>) => new Promise<boolean>((resolve) => setConfirm({ ...req, resolve })), [])
  const settleConfirm = useCallback((ok: boolean) => {
    setConfirm((c) => { c?.resolve(ok); return null })
  }, [])

  const [overlay, setOverlay] = useState<AppValue['overlay']>(null)
  const [section, setSection] = useState<SettingsSection>('appearance')
  const openSettings = useCallback((s: SettingsSection = 'appearance') => { setSection(s); setOverlay('settings') }, [])

  const value = useMemo<AppValue>(() => ({
    theme, setTheme, dark, highContrast, setHighContrast,
    toasts, toast, dismissToast, confirmState, askConfirm, settleConfirm, overlay, setOverlay, section, openSettings,
  }), [theme, setTheme, dark, highContrast, setHighContrast, toasts, toast, dismissToast, confirmState, askConfirm, settleConfirm, overlay, section, openSettings])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp(): AppValue {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp must be used inside AppProvider')
  return v
}
