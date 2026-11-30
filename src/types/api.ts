export interface User {
  id: string
  name: string
  email: string
  role: 'user' | 'admin'
  createdAt: string
}

export interface Tokens {
  accessToken: string
  refreshToken: string
  tokenType: 'Bearer'
  expiresIn: number
  user: User
}

export interface EventInput {
  name: string
  startsAt: string
  batchSize?: number
  batchIntervalSeconds?: number
  admitTtlSeconds?: number
  totalTickets?: number
  maxTicketsPerUser?: number
}

export interface EventRecord extends Required<EventInput> {
  id: string
  createdAt: string
}

export interface EventStats {
  eventId: string
  waiting: number
  admitted: number
  nextBatchAt: string | null
  ticketsAvailable: number
  soldOut: boolean
}

export type LiveEvent = EventRecord & EventStats

export interface Order {
  id: string
  eventId: string
  userId: string
  quantity: number
  idempotencyKey: string
  createdAt: string
}

export interface Purchase {
  status: 'purchased'
  orderId: string
  quantity: number
  purchasedAt: string
}

export type QueueStatus =
  | { status: 'not_in_queue' }
  | { status: 'waiting'; position: number; total: number }
  | { status: 'admitted'; expiresAt: string; expiresInSeconds: number; reservation: { quantity: number } | null }
  | { status: 'expired'; expiredAt: string }
  | Purchase
  | { status: 'sold_out' }

export interface ApiError {
  statusCode: number
  message: string | string[]
  available?: number
  order?: Omit<Purchase, 'status'> & { eventId: string }
}
