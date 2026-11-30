import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { Notice, Skeleton } from '../components/ui'
import { AuthProvider, useAuth } from '../contexts/Auth'
import { Account, AuthPage } from '../pages/AuthPages'
import { Admin, EventOrders, UserDetails } from '../pages/Admin'
import { EventDetails, Events, Home } from '../pages/Events'
import { QueuePage } from '../pages/Queue'
import { hasSession } from '../services/api'

function RequireAuth({ admin = false }: { admin?: boolean }) {
  const auth = useAuth()
  const location = useLocation()
  if (auth.pending) return <div className="inner"><Skeleton/></div>
  if (!auth.user && hasSession()) return <div className="inner"><Notice retry={auth.restore}>{auth.issue || 'Não foi possível restaurar a sessão.'}</Notice></div>
  if (!auth.user) return <Navigate replace to="/login" state={{ from: location.pathname + location.search }}/>
  if (admin && auth.user.role !== 'admin') return <div className="inner"><Notice>Você precisa de acesso administrativo.</Notice></div>
  return <Outlet/>
}

export function App() {
  const location = useLocation()
  return <Routes>
    <Route element={<Layout/>}>
      <Route index element={<Home/>}/>
      <Route path="eventos" element={<><div className="route-message">{typeof location.state?.message === 'string' && <p role="status" className="session-message">{location.state.message}</p>}</div><Events/></>}/>
      <Route path="eventos/:id" element={<EventDetails/>}/>
      <Route path="login" element={<AuthPage key="login"/>}/>
      <Route path="cadastro" element={<AuthPage key="register" register/>}/>
      <Route element={<RequireAuth/>}>
        <Route path="conta" element={<Account/>}/>
        <Route path="eventos/:id/fila" element={<QueuePage/>}/>
      </Route>
      <Route element={<RequireAuth admin/>}>
        <Route path="admin" element={<Admin/>}/>
        <Route path="admin/usuarios/:id" element={<UserDetails/>}/>
        <Route path="admin/eventos/:id/pedidos" element={<EventOrders/>}/>
      </Route>
      <Route path="*" element={<div className="page inner stack"><h1>Página não encontrada</h1><Link className="button primary" to="/">Voltar ao início</Link></div>}/>
    </Route>
  </Routes>
}

export function Root() {
  return <BrowserRouter basename={import.meta.env.BASE_URL}><AuthProvider><App/></AuthProvider></BrowserRouter>
}
