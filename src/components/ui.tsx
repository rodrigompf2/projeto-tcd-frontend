import { Eye, EyeOff, AlertCircle, CalendarDays, UsersRound, ArrowUpRight, Ticket, Radio, ListOrdered, ArrowRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { EventRecord, EventStats } from '../types/api'
import cardStyles from './EventCard.module.css'

export const dateLabel = (date: string) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(date))
export const count = (value: number) => value.toLocaleString('pt-BR')
export const clockLabel = (seconds: number) => {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds / 60) % 60
  return [ ...(hours ? [hours] : []), minutes, seconds % 60 ].map(value => String(value).padStart(2, '0')).join(':')
}

export function Notice({ children, retry }: { children: ReactNode; retry?: () => void }) {
  return <div className="notice" role="alert"><AlertCircle size={18}/><span>{children}</span>{retry && <button className="button subtle" onClick={retry}>Tentar novamente</button>}</div>
}
export function Skeleton({ cards = false }: { cards?: boolean }) {
  return <div className={cards ? 'event-grid' : 'stack'} role="status" aria-label="Carregando">
    {Array.from({ length: cards ? 3 : 1 }, (_, index) => <div className="skeleton" key={index}/>)}
  </div>
}
export function Password({ label, name, fresh = false }: { label: string; name: string; fresh?: boolean }) {
  const [visible, setVisible] = useState(false)
  return <label>{label}<span className="password"><input name={name} type={visible ? 'text' : 'password'} autoComplete={fresh ? 'new-password' : 'current-password'} required minLength={fresh ? 8 : undefined} maxLength={128}/>
    <button type="button" aria-label={(visible ? 'Ocultar ' : 'Mostrar ') + label.toLowerCase()} aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={19}/> : <Eye size={19}/>}</button>
  </span></label>
}

export function EventFacts({ event, showWaiting = true }: { event: EventRecord & Partial<EventStats>; showWaiting?: boolean }) {
  return <div className="facts"><span><CalendarDays size={16}/>{dateLabel(event.startsAt)}</span>
    {showWaiting && typeof event.waiting === 'number' && <span><UsersRound size={16}/>{count(event.waiting)} na fila</span>}
    {typeof event.ticketsAvailable === 'number' && <span><Ticket size={16}/>{count(event.ticketsAvailable)} disponíveis</span>}
  </div>
}

export function EventCard({ event, index }: { event: EventRecord; index: number }) {
  const artwork = ['', cardStyles['art-1'], cardStyles['art-2']][index % 3]
  return <Link className={cardStyles['event-card']} to={'/eventos/' + encodeURIComponent(event.id)}>
    <div className={cardStyles['event-art'] + ' ' + artwork} aria-hidden="true"><Ticket size={45} strokeWidth={1.35}/></div>
    <div className={cardStyles['event-body']}><div className="spread"><h3>{event.name}</h3><ArrowUpRight size={20}/></div><EventFacts event={event}/></div>
  </Link>
}

export function QueueArt() {
  return <div className="queue-art" aria-hidden="true"><div className="queue-line"/>
    <div className="queue-people">{Array.from({ length: 7 }, (_, index) => <i style={{ animationDelay: index * -0.23 + 's' }} key={index}/>)}</div>
  </div>
}

export function HeroArt() {
  return <div className="hero-art" aria-hidden="true">
    <svg className="hero-lines" viewBox="0 0 580 420" fill="none" preserveAspectRatio="xMidYMid slice">
      <defs><linearGradient id="track"><stop stopColor="#FACC15" stopOpacity="0"/><stop offset=".57" stopColor="#FACC15" stopOpacity=".75"/><stop offset="1" stopColor="#FACC15" stopOpacity=".14"/></linearGradient></defs>
      {Array.from({length: 13}, (_, i) => <path key={i} d={'M-50 ' + (385 + i * 14) + ' C116 ' + (385 + i * 14) + ', 162 ' + (86 + i * 13) + ', 385 ' + (87 + i * 13) + ' S540 ' + (130 + i * 12) + ', 650 ' + (44 + i * 16)} stroke="url(#track)" strokeWidth={i % 4 === 0 ? 2 : 1}/>)}
    </svg>
    <div className="ticket-shadow"/>
    <div className="hero-ticket"><div className="ticket-core"><Ticket size={59} strokeWidth={1.35}/><div><strong>FilaViva</strong><small>SEU ACESSO AO EVENTO</small></div></div><div className="ticket-stub"><div className="barcode"/></div></div>
  </div>
}

const steps = [
  { icon: Ticket, title: 'Escolha seu evento', text: 'Veja os eventos disponíveis e entre na fila com sua conta.' },
  { icon: ListOrdered, title: 'Acompanhe sua posição', text: 'A fila avança em lotes. Veja sua posição atualizada automaticamente.' },
  { icon: Radio, title: 'Confirme na sua vez', text: 'Quando chegar sua vez, confirme o ingresso dentro do prazo.' },
]
export function Steps() {
  return <section className="section" id="como-funciona"><div className="section-title"><div><p className="eyebrow">GUIA DA FILA</p><h2>Como funciona</h2></div></div>
    <div className="steps">{steps.map(({ icon: Icon, title, text }) => <article className="step" key={title}><Icon size={23}/><h3>{title}</h3><p>{text}</p></article>)}</div>
  </section>
}
export function ExploreLink() {
  return <Link className="button primary" to="/eventos">Explorar eventos <ArrowRight size={18}/></Link>
}
