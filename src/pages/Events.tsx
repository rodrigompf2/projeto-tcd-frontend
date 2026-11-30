import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, Clock3 } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { EventCard, EventFacts, ExploreLink, HeroArt, Notice, Skeleton, Steps, dateLabel } from '../components/ui'
import { useResource } from '../hooks/useResource'
import { useEventSocket } from '../hooks/useEventSocket'
import { useAuth } from '../contexts/Auth'
import { api } from '../services/api'
import type { EventStats } from '../types/api'

function Catalog({ home }: { home?: boolean }) {
  const { data, error, reload } = useResource(api.events)
  return <section className="section" id="eventos">
    <div className="section-title"><div><p className="eyebrow">PROGRAMAÇÃO</p><h2>Explore os eventos</h2></div>{home && <Link className="text-link" to="/eventos">Ver todos <ArrowRight size={17}/></Link>}</div>
    {error ? <Notice retry={reload}>{error}</Notice> : !data ? <Skeleton cards/> : data.length === 0 ?
      <div className="empty"><CalendarDays size={27}/><h3>Nenhum evento disponível</h3><p>Os eventos cadastrados aparecerão aqui.</p></div> :
      <div className="event-grid">{(home ? data.slice(0, 6) : data).map((event, index) => <EventCard event={event} index={index} key={event.id}/>)}</div>}
  </section>
}

export function Home() {
  return <div className="page"><section className="hero"><div className="hero-copy"><p className="eyebrow hero-label"><span/> FILA VIRTUAL PARA EVENTOS</p>
    <h1>Sua vez de viver<br className="hero-break"/> <em>grandes momentos.</em></h1>
    <p>Uma experiência mais justa e organizada para garantir seu lugar nos eventos mais disputados.</p><ExploreLink/>
  </div><HeroArt/></section><Catalog home/><Steps/></div>
}

export function Events() {
  return <div className="page"><Catalog/></div>
}

export function EventDetails() {
  const { id = '' } = useParams()
  return <EventDetailsContent key={id} id={id}/>
}

function EventDetailsContent({ id }: { id: string }) {
  const { user } = useAuth()
  const [stats, setStats] = useState<EventStats>()
  const subscribed = useEventSocket(id, false, setStats)
  const load = useCallback((signal: AbortSignal) => api.event(id, signal), [id])
  const { data, error, reload } = useResource(load)
  useEffect(() => {
    if (subscribed || !data) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function read() {
      try {
        const event = await api.event(id, controller.signal)
        if (!controller.signal.aborted) setStats(event)
      } catch { /* Mantém as últimas estatísticas durante a reconexão. */ }
      if (!controller.signal.aborted) timer = setTimeout(read, 4000)
    }
    timer = setTimeout(read, 4000)
    return () => { controller.abort(); clearTimeout(timer) }
  }, [id, data, subscribed])
  const event = data && { ...data, ...stats }
  return <div className="page inner"><Link className="back" to="/eventos"><ArrowLeft size={17}/> Eventos</Link>
    {error ? <Notice retry={reload}>{error}</Notice> : !event ? <Skeleton/> : <section className="detail panel">
      <div className="detail-copy"><p className="eyebrow">EVENTO</p><h1>{event.name}</h1><EventFacts event={event}/>
        {event.soldOut ? <p>Ingressos esgotados</p> : event.nextBatchAt && <p className="detail-batch"><Clock3 size={18}/> Próximo lote em {dateLabel(event.nextBatchAt)}</p>}
        <Link className="button primary" to="fila">{event.soldOut ? 'Consultar minha situação' : 'Entrar na fila'} <ArrowRight size={18}/></Link>
        {user?.role === 'admin' && <p><Link className="text-link" to={'/admin/eventos/' + encodeURIComponent(id) + '/pedidos'}>Ver pedidos do evento</Link></p>}
      </div><HeroArt/>
    </section>}
  </div>
}
