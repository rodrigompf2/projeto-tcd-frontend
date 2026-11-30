import { Link } from 'react-router-dom'
import { count, dateLabel, Notice, Skeleton } from '../components/ui'
import { useResource } from '../hooks/useResource'
import { api } from '../services/api'
import type { Order } from '../types/api'

export function MyOrders() {
  const orders = useResource(api.orders)
  return <section className="panel pad stack"><h2>Meus pedidos</h2>
    {orders.error ? <Notice retry={orders.reload}>{orders.error}</Notice> : !orders.data ? <Skeleton/> : <OrderList orders={orders.data}/>}
  </section>
}

export function OrderList({ orders, admin = false }: { orders: Order[]; admin?: boolean }) {
  if (orders.length === 0) return <p>Nenhum pedido registrado.</p>
  return <ul className="user-list stack" style={{ overflowWrap: 'anywhere' }}>
    {orders.map(order => <li key={order.id}>
      <strong>{count(order.quantity)} {order.quantity === 1 ? 'ingresso' : 'ingressos'}</strong>
      <small>{dateLabel(order.createdAt)}</small>
      <small>Pedido {order.id}</small>
      {admin
        ? <Link to={'/admin/usuarios/' + encodeURIComponent(order.userId)}>Ver comprador</Link>
        : <Link to={'/eventos/' + encodeURIComponent(order.eventId)}>Ver evento</Link>}
    </li>)}
  </ul>
}
