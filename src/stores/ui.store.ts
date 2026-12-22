import { create } from 'zustand'

export interface ConfirmRequest {
  title: string
  message: string
  confirmLabel: string
  destructive?: boolean
  /** Optional checkbox, e.g. "Also delete the file". Its value is passed to the resolver. */
  checkboxLabel?: string
}

interface PendingConfirm extends ConfirmRequest {
  resolve: (result: { confirmed: boolean; checked: boolean }) => void
}

export interface Toast {
  id: number
  tone: 'info' | 'success' | 'error'
  message: string
}

interface UiState {
  sidebarCollapsed: boolean
  setSidebarCollapsed: (collapsed: boolean) => void
  toggleSidebar: () => void

  addDialogOpen: boolean
  setAddDialogOpen: (open: boolean) => void

  detailsTaskId: string | null
  showDetails: (id: string | null) => void

  pendingConfirm: PendingConfirm | null
  confirm: (request: ConfirmRequest) => Promise<{ confirmed: boolean; checked: boolean }>
  settleConfirm: (confirmed: boolean, checked: boolean) => void

  toasts: Toast[]
  toast: (tone: Toast['tone'], message: string) => void
  dismissToast: (id: number) => void
}

let toastSeq = 0

export const useUiStore = create<UiState>()((set, get) => ({
  sidebarCollapsed: false,
  setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

  addDialogOpen: false,
  setAddDialogOpen: (addDialogOpen) => set({ addDialogOpen }),

  detailsTaskId: null,
  showDetails: (detailsTaskId) => set({ detailsTaskId }),

  pendingConfirm: null,
  confirm: (request) =>
    new Promise((resolve) => {
      get().pendingConfirm?.resolve({ confirmed: false, checked: false })
      set({ pendingConfirm: { ...request, resolve } })
    }),
  settleConfirm: (confirmed, checked) => {
    get().pendingConfirm?.resolve({ confirmed, checked })
    set({ pendingConfirm: null })
  },

  toasts: [],
  toast: (tone, message) => {
    const id = ++toastSeq
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, tone, message }] }))
    setTimeout(() => get().dismissToast(id), tone === 'error' ? 7000 : 4000)
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))
