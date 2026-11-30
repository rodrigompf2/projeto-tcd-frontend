import { useCallback, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowUpRight, CalendarPlus, UsersRound } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { dateLabel, Notice, Skeleton } from '../components/ui'
import { useResource } from '../hooks/useResource'
import { api, friendlyError } from '../services/api'
import type { EventInput, EventRecord } from '../types/api'
import { OrderList } from './Orders'

const fields = [
  { name: 'batchSize', label: 'Pessoas por lote', placeholder: 50, max: 10_000 },
  { name: 'batchIntervalSeconds', label: 'Intervalo entre lotes (s)', placeholder: 30 },
  { name: 'admitTtlSeconds', label: 'Prazo para confirmar (s)', placeholder: 600 },
  { name: 'totalTickets', label: 'Total de ingressos', placeholder: 100, max: 1_000_000 },
  { name: 'maxTicketsPerUser', label: 'Limite de ingressos por pessoa', placeholder: 4, max: 100 },
] as const

export function Admin() {
  const users = useResource(api.users)
  const health = useResource(api.health)
  const busy = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState<EventRecord>()
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy.current) return
    const form = event.currentTarget
    const data = new FormData(form)
    const startsAt = new Date(String(data.get('startsAt')))
    if (!Number.isFinite(startsAt.getTime())) {
      setError('Informe uma data válida.')
      return
    }
    const body: EventInput = { name: String(data.get('name')).trim(), startsAt: startsAt.toISOString() }
    for (const { name } of fields) {
      const value = data.get(name)
      if (value) body[name] = Number(value)
    }
    busy.current = true
    setPending(true)
    setError('')
    setCreated(undefined)
    try {
      setCreated(await api.create(body))
      form.reset()
    } catch (failure) {
      setError(friendlyError(failure))
    } finally {
      busy.current = false
      setPending(false)
    }
  }
  return <div className="page inner"><p className="eyebrow">GERENCIAMENTO</p><h1>Administração</h1>
    {health.error ? <Notice retry={health.reload}>{health.error}</Notice> : health.data &&
      <p className="field-note" role="status">{health.data.status === 'ok' ? 'API operacional' : 'API com disponibilidade reduzida no Redis'}</p>}
    <div className="account-grid">
      <section className="panel pad stack"><CalendarPlus className="accent"/><h2>Criar evento</h2>
        {error && <Notice>{error}</Notice>}
        {created && <p className="session-message" role="status">Evento criado. <Link className="text-link" to={'/eventos/' + encodeURIComponent(created.id)}>Ver {created.name}</Link></p>}
        <form className="stack" onSubmit={submit}>
          <label>Nome do evento<input name="name" required/></label>
          <label>Data e hora local<input name="startsAt" type="datetime-local" required/></label>
          {fields.map(field => <label key={field.name}>{field.label}<input name={field.name} type="number" min="1" step="1" max={'max' in field ? field.max : undefined} placeholder={String(field.placeholder)}/></label>)}
          <p className="field-note">Campos numéricos vazios usam os padrões da API.</p>
          <button className="button primary" disabled={pending}>{pending ? 'Criando…' : 'Criar evento'}</button>
        </form>
      </section>
      <section className="panel pad stack"><UsersRound className="accent"/><h2>Usuários</h2>
        {users.error ? <Notice retry={users.reload}>{users.error}</Notice> : !users.data ? <Skeleton/> : users.data.length === 0 ? <p>Nenhum usuário cadastrado.</p> :
          <ul className="user-list">{users.data.map(user => <li key={user.id}><Link to={'usuarios/' + encodeURIComponent(user.id)}>
            <span><strong>{user.name}</strong><small>{user.email}</small></span><ArrowUpRight size={17}/>
          </Link></li>)}</ul>}
      </section>
    </div>
  </div>
}

export function UserDetails() {
  const { id = '' } = useParams()
  const load = useCallback((signal: AbortSignal) => api.user(id, signal), [id])
  const { data, error, reload } = useResource(load)
  return <div className="page inner"><Link className="back" to="/admin"><ArrowLeft size={17}/> Administração</Link>
    {error ? <Notice retry={reload}>{error}</Notice> : !data ? <Skeleton/> : <section className="panel pad stack">
      <h1>{data.name}</h1><p>{data.email}</p><p>{data.role === 'admin' ? 'Administrador' : 'Participante'}</p><p>Cadastro em {dateLabel(data.createdAt)}</p>
    </section>}
  </div>
}

export function EventOrders() {
  const { id = '' } = useParams()
  const load = useCallback((signal: AbortSignal) => api.eventOrders(id, signal), [id])
  const orders = useResource(load)
  return <div className="page inner">
    <Link className="back" to={'/eventos/' + encodeURIComponent(id)}><ArrowLeft size={17}/> Detalhes do evento</Link>
    <section className="panel pad stack"><h1>Pedidos do evento</h1>
      {orders.error ? <Notice retry={orders.reload}>{orders.error}</Notice> : !orders.data ? <Skeleton/> : <OrderList orders={orders.data} admin/>}
    </section>
  </div>
}
