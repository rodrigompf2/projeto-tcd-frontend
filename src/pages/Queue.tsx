import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Clock3, ListOrdered, LogOut, Radio, Ticket } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { clockLabel, count, EventFacts, Notice, QueueArt, Skeleton } from '../components/ui'
import { useClock, useQueue } from '../hooks/useQueue'

export function QueuePage() {
  const { id = '' } = useParams()
  return <EventQueue key={id} id={id}/>
}

function EventQueue({ id }: { id: string }) {
  const { current, event, error, busy, syncing, subscribed, refresh, act } = useQueue(id)
  const [quantity, setQuantity] = useState<number>()
  const { remaining, batch } = useClock(current?.deadline, event?.nextBatchAt)
  const state = current?.state
  const disabled = busy || !state
  const reserved = state?.status === 'admitted' ? state.reservation?.quantity : undefined
  const selected = quantity ?? reserved ?? 1
  const location = useLocation()
  const message = location.state?.message
  return <div className="page inner queue-page">
    <Link className="back" to={'/eventos/' + encodeURIComponent(id)}><ArrowLeft size={17}/> Detalhes do evento</Link>
    {typeof message === 'string' && <p role="status" className="session-message">{message}</p>}
    {error && <Notice retry={busy ? undefined : refresh}>{error}</Notice>}
    {(!event || !state) ? (!error && <Skeleton/>) : <section className="queue-layout">
      <aside className="panel pad queue-info"><p className="eyebrow">EVENTO</p><h2>{event.name}</h2><EventFacts event={event} showWaiting={false}/>
        <div className="queue-tip"><ListOrdered size={20}/><p>A liberação acontece em lotes. A fila pode avançar várias posições de uma só vez.</p></div>
      </aside>
      <div className={'panel queue-main state-' + state.status} key={state.status}>
        {state.status === 'not_in_queue' && <>
          <span className="state-icon"><Ticket/></span><h1>Entre na fila</h1><p>Acompanhe sua posição e confirme na sua vez.</p>
          <button className="button primary" disabled={disabled} onClick={() => void act('join')}>{busy ? 'Entrando…' : 'Entrar na fila'}<ArrowRight size={18}/></button>
        </>}
        {state.status === 'waiting' && <>
          <div className="sync"><Radio size={16}/>{subscribed ? 'Atualização em tempo real' : syncing ? 'Sincronizando' : 'Reconectando'}</div>
          <h1>Você está na posição</h1><div className="position" aria-live="polite"><span key={state.position}>#{count(state.position)}</span></div>
          <p>de {count(state.total)} {state.total === 1 ? 'pessoa' : 'pessoas'} na fila</p>
          <QueueArt/>
          {event.nextBatchAt && <div className="batch"><Clock3 size={18}/> Próximo lote <strong>{batch > 0 ? clockLabel(batch) : 'Em breve'}</strong></div>}
          <button className="button subtle" disabled={disabled} onClick={() => void act('leave')}><LogOut size={17}/> {busy ? 'Saindo…' : 'Sair da fila'}</button>
        </>}
        {state.status === 'admitted' && <>
          <span className="state-icon"><Ticket/></span><h1>Chegou a sua vez!</h1><p>Reserve e confirme seus ingressos antes de o tempo acabar.</p>
          <div className="position" role="timer" aria-label="Tempo restante">{clockLabel(remaining)}</div>
          <progress aria-label="Tempo restante para confirmar" value={remaining} max={Math.max(1, event.admitTtlSeconds, state.expiresInSeconds)}/>
          {remaining === 0 && <p role="status">Verificando o prazo com a API…</p>}
          {reserved !== undefined && <p role="status">{count(reserved)} {reserved === 1 ? 'ingresso reservado' : 'ingressos reservados'}</p>}
          <form className="stack" onSubmit={submission => {
            submission.preventDefault()
            void act('reserve', selected)
          }}>
            <label>Quantidade de ingressos
              <input type="number" min={1} max={event.maxTicketsPerUser} step={1} required value={quantity === undefined ? selected : quantity || ''}
                onChange={change => setQuantity(Number(change.target.value))} disabled={disabled || remaining === 0}/>
            </label>
            <button className={'button ' + (reserved === undefined ? 'primary' : 'outline')} disabled={disabled || remaining === 0 || selected === reserved}>{reserved === undefined ? 'Reservar ingressos' : 'Alterar reserva'}</button>
          </form>
          {reserved !== undefined && <>
            <button className="button primary" disabled={disabled || remaining === 0 || selected !== reserved} onClick={() => void act('purchase')}>Confirmar compra <ArrowRight size={18}/></button>
            <button className="button subtle" disabled={disabled || remaining === 0} onClick={() => { setQuantity(undefined); void act('release') }}>Cancelar reserva</button>
          </>}
          <button className="button subtle" disabled={disabled} onClick={() => { setQuantity(undefined); void act('leave') }}><LogOut size={17}/> Abrir mão da vez</button>
          {busy && <p role="status">Processando…</p>}
        </>}
        {state.status === 'expired' && <>
          <span className="state-icon"><Clock3/></span><h1>Tempo encerrado</h1><p>Seu tempo para confirmar a compra terminou.</p>
          <button className="button primary" disabled={disabled} onClick={() => void act('join')}>{busy ? 'Entrando…' : 'Voltar ao final da fila'} <ArrowRight size={18}/></button>
        </>}
        {state.status === 'sold_out' && <>
          <span className="state-icon"><Ticket/></span><h1>Ingressos esgotados</h1><p>Os ingressos deste evento já foram vendidos.</p>
          <Link className="button primary" to="/eventos">Retornar aos eventos <ArrowRight size={18}/></Link>
        </>}
        {state.status === 'purchased' && <>
          <span className="state-icon success"><Check/></span><h1>{state.quantity === 1 ? 'Ingresso confirmado!' : 'Ingressos confirmados!'}</h1>
          <p>{count(state.quantity)} {state.quantity === 1 ? 'ingresso confirmado' : 'ingressos confirmados'} para {event.name}.</p>
          <p className="field-note" style={{ overflowWrap: 'anywhere' }}>Pedido {state.orderId}</p>
          <Link className="button primary" to="/eventos">Retornar aos eventos <ArrowRight size={18}/></Link>
        </>}
      </div>
    </section>}
  </div>
}
