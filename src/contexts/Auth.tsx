import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, friendlyError, hasSession, setSession, watchSession } from '../services/api'
import type { Tokens, User } from '../types/api'

const AuthContext = createContext<{
  user: User | null; pending: boolean; issue: string; restore: () => void
  signIn: (tokens: Tokens) => void; signOut: () => Promise<void>; clear: (message?: string) => void
} | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [pending, setPending] = useState(hasSession)
  const [issue, setIssue] = useState('')
  useEffect(() => watchSession(() => {
    if (!hasSession()) {
      setUser(null)
      setPending(false)
      setIssue('Sua sessão foi encerrada. Entre novamente para continuar.')
    }
  }), [])
  useEffect(() => {
    if (!pending) return
    let active = true
    void api.me().then(profile => {
      if (active && hasSession()) setUser(profile)
    }).catch(error => {
      if (active && hasSession()) setIssue(friendlyError(error))
    }).finally(() => {
      if (active) setPending(false)
    })
    return () => { active = false }
  }, [pending])
  return <AuthContext.Provider value={{
    user, pending, issue,
    restore: () => { setIssue(''); setPending(true) },
    signIn: tokens => { setSession(tokens); setUser(tokens.user); setPending(false); setIssue('') },
    signOut: async () => { try { await api.logout() } finally { setIssue('') } },
    clear: message => { setSession(null); setIssue(message || '') },
  }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('AuthProvider ausente')
  return auth
}