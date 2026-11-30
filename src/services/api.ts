import axios from 'axios'
import type { ApiError, EventInput, EventRecord, LiveEvent, Order, Purchase, QueueStatus, Tokens, User } from '../types/api'

export const apiBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '')
const config = { baseURL: apiBase, timeout: 9000 }
const publicApi = axios.create(config)
const privateApi = axios.create(config)
const tokenKey = 'filaviva.session'
type Credentials = Pick<Tokens, 'accessToken' | 'refreshToken'>
const listeners = new Set<() => void>()
let generation = 0
let tokens: Credentials | null = null
try {
  const saved: unknown = JSON.parse(sessionStorage.getItem(tokenKey) || 'null')
  if (saved && typeof saved === 'object' &&
      'accessToken' in saved && typeof saved.accessToken === 'string' &&
      'refreshToken' in saved && typeof saved.refreshToken === 'string') {
    tokens = { accessToken: saved.accessToken, refreshToken: saved.refreshToken }
  }
} catch { /* A sessão pode funcionar em memória. */ }

export function watchSession(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export const hasSession = () => Boolean(tokens)
export const accessToken = () => tokens?.accessToken

function persist(value: Credentials | null) {
  tokens = value && { accessToken: value.accessToken, refreshToken: value.refreshToken }
  try {
    if (tokens) sessionStorage.setItem(tokenKey, JSON.stringify(tokens))
    else sessionStorage.removeItem(tokenKey)
  } catch { /* Armazenamento indisponível. */ }
}

export function setSession(value: Credentials | null) {
  generation++
  persist(value)
  listeners.forEach(listener => listener())
}

export function errorCode(error: unknown) {
  return axios.isAxiosError<ApiError>(error) ? error.response?.data?.message : undefined
}

privateApi.interceptors.request.use(request => {
  if (tokens) request.headers.set('Authorization', 'Bearer ' + tokens.accessToken)
  return request
})

let refresh: { generation: number; promise: Promise<void> } | undefined
export async function renewSession(previous: string | undefined, session = generation) {
  if (!tokens || session !== generation) return false
  if (previous === tokens.accessToken || !previous) {
    if (refresh?.generation !== session) {
      const refreshToken = tokens.refreshToken
      const promise = publicApi.post<Tokens>('/auth/refresh', { refreshToken }).then(({ data }) => {
        if (session === generation) persist(data)
      }).catch(failure => {
        if (session === generation) setSession(null)
        throw failure
      }).finally(() => {
        if (refresh?.generation === session) refresh = undefined
      })
      refresh = { generation: session, promise }
    }
    await refresh.promise
  }
  return session === generation && Boolean(tokens)
}

privateApi.interceptors.response.use(undefined, async (error: unknown) => {
  if (!axios.isAxiosError<ApiError>(error)) throw error
  const request = error.config as (NonNullable<typeof error.config> & { retried?: boolean; sessionGeneration?: number }) | undefined
  const code = error.response?.data?.message
  if (!request || error.response?.status !== 401 || !tokens ||
      !['missing_token', 'invalid_or_expired_token', 'invalid_token_type'].some(value => code === value)) throw error
  const session = request.sessionGeneration ?? generation
  if (session !== generation) throw error
  if (request.retried) {
    setSession(null)
    throw error
  }
  request.retried = true
  const authorization = request.headers.get('Authorization')
  if (!await renewSession(typeof authorization === 'string' ? authorization.slice(7) : undefined, session)) throw error
  return privateApi(request)
})
privateApi.interceptors.request.use(request => {
  const originalSession = (request as typeof request & { sessionGeneration?: number }).sessionGeneration
  if (originalSession !== undefined && originalSession !== generation) {
    throw new axios.CanceledError('Sessão alterada')
  }
  Object.assign(request, { sessionGeneration: generation })
  return request
})

const eventPath = (id: string) => '/events/' + encodeURIComponent(id)
export const api = {
  health: async (signal?: AbortSignal) => (await publicApi.get<{ status: 'ok' | 'degraded'; redis: 'ok' | 'down'; time: string }>('/health', { signal })).data,
  login: async (email: string, password: string) => (await publicApi.post<Tokens>('/auth/login', { email, password })).data,
  register: async (name: string, email: string, password: string) => (await publicApi.post<Tokens>('/auth/register', { name, email, password })).data,
  me: async () => (await privateApi.get<User>('/auth/me')).data,
  logout: async () => {
    const session = generation
    if (refresh?.generation === session) await refresh.promise.catch(() => undefined)
    if (session !== generation) return
    const refreshToken = tokens?.refreshToken
    setSession(null)
    if (refreshToken) await publicApi.post('/auth/logout', { refreshToken })
  },
  logoutAll: () => privateApi.post('/auth/logout-all'),
  password: (currentPassword: string, newPassword: string) => privateApi.post('/auth/change-password', { currentPassword, newPassword }),
  events: async (signal?: AbortSignal) => (await publicApi.get<EventRecord[]>('/events', { signal })).data,
  event: async (id: string, signal?: AbortSignal) => (await publicApi.get<LiveEvent>(eventPath(id), { signal })).data,
  queue: async (id: string, signal?: AbortSignal) => (await privateApi.get<QueueStatus>(eventPath(id) + '/queue/me', { signal })).data,
  join: async (id: string) => (await privateApi.post<QueueStatus>(eventPath(id) + '/queue/join')).data,
  leave: (id: string) => privateApi.post<{ left: boolean }>(eventPath(id) + '/queue/leave'),
  reserve: async (id: string, quantity: number) => (await privateApi.put<{ status: 'reserved'; quantity: number; expiresAt: string }>(eventPath(id) + '/reservation', { quantity })).data,
  release: async (id: string) => (await privateApi.delete<{ released: boolean }>(eventPath(id) + '/reservation')).data,
  purchase: async (id: string, key: string) => (await privateApi.post<Purchase & { eventId: string }>(
    eventPath(id) + '/purchase', undefined, { headers: { 'Idempotency-Key': key } },
  )).data,
  orders: async (signal?: AbortSignal) => (await privateApi.get<Order[]>('/orders/me', { signal })).data,
  eventOrders: async (id: string, signal?: AbortSignal) => (await privateApi.get<Order[]>(eventPath(id) + '/orders', { signal })).data,
  create: async (body: EventInput) => (await privateApi.post<EventRecord>('/events', body)).data,
  users: async (signal?: AbortSignal) => (await privateApi.get<User[]>('/users', { signal })).data,
  user: async (id: string, signal?: AbortSignal) => (await privateApi.get<User>('/users/' + encodeURIComponent(id), { signal })).data,
}

export function purchaseFailure(error: unknown) {
  if (!axios.isAxiosError<ApiError>(error)) return { retry: false }
  const { response } = error
  return {
    retry: !response || response.status >= 500 || response.data?.message === 'request_in_progress',
    order: response?.data?.message === 'already_purchased' ? response.data.order : undefined,
  }
}

const errors: Record<string, string> = {
  invalid_credentials: 'Confira suas credenciais e tente novamente.',
  email_already_registered: 'Já existe uma conta com este e-mail.',
  too_many_attempts: 'Muitas tentativas. Aguarde 15 minutos antes de tentar novamente.',
  missing_token: 'Entre na sua conta para continuar.',
  invalid_or_expired_token: 'Sua sessão expirou. Entre novamente.',
  invalid_token_type: 'Sua sessão é inválida. Entre novamente.',
  invalid_refresh_token: 'Sua sessão expirou. Entre novamente.',
  refresh_token_reused: 'Sua sessão foi encerrada. Entre novamente.',
  forbidden: 'Você precisa de acesso administrativo.',
  event_not_found: 'Evento não encontrado.',
  user_not_found: 'Usuário não encontrado.',
  not_admitted: 'Sua vez de confirmar ainda não chegou.',
  window_expired: 'Seu tempo para confirmar a compra terminou.',
  insufficient_stock: 'Todos os ingressos disponíveis estão reservados ou vendidos.',
  reservation_required: 'A reserva precisa ser refeita. Tente confirmar novamente.',
  request_in_progress: 'Sua confirmação está em processamento. Aguarde e tente novamente.',
  already_purchased: 'Seu ingresso já foi confirmado.',
  quantity_exceeds_limit: 'A quantidade supera o limite de ingressos por pessoa.',
  idempotency_key_required: 'A confirmação ficou sem código de tentativa. Tente novamente.',
  invalid_idempotency_key: 'O código da tentativa é inválido. Tente novamente.',
}
const labels: Record<string, string> = {
  name: 'nome', email: 'e-mail', password: 'senha', newPassword: 'nova senha',
  currentPassword: 'senha atual', startsAt: 'data do evento', batchSize: 'tamanho do lote',
  batchIntervalSeconds: 'intervalo entre lotes', admitTtlSeconds: 'prazo de confirmação',
  totalTickets: 'total de ingressos', maxTicketsPerUser: 'limite por pessoa', quantity: 'quantidade',
}

export function friendlyError(error: unknown): string {
  const code = errorCode(error)
  if (code === 'insufficient_stock' && axios.isAxiosError<ApiError>(error)) {
    const available = error.response?.data.available
    if (typeof available === 'number' && available > 0) return 'Quantidade disponível para sua reserva agora: ' + available + '.'
  }
  if (Array.isArray(code)) return code.map(message => {
    const [field] = message.split(' ')
    const label = labels[field] || 'campo informado'
    const limit = message.match(/\d+/)?.[0]
    if (message.endsWith('must be an email')) return 'Informe um e-mail válido.'
    if (message.includes('shorter than') && limit) return 'O campo ' + label + ' deve ter ao menos ' + limit + ' caracteres.'
    if (message.includes('longer than') && limit) return 'O campo ' + label + ' deve ter até ' + limit + ' caracteres.'
    if (message.includes('must not be less than') && limit) return 'O valor mínimo de ' + label + ' é ' + limit + '.'
    return 'Confira o campo ' + label + '.'
  }).join(' ')
  if (code && errors[code]) return errors[code]
  if (axios.isAxiosError(error) && !error.response) return 'Sem conexão com a API. Tente novamente em instantes.'
  return 'Não foi possível concluir a operação. Tente novamente.'
}
