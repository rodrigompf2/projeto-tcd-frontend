import { useEffect, useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/Auth'
import logo from '../assets/logo.svg'

export function Layout() {
  const { user } = useAuth()
  const [menu, setMenu] = useState(false)
  const location = useLocation()
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [location.pathname, location.hash])
  const close = () => setMenu(false)
  return <>
    <a className="skip" href="#conteudo">Ir para o conteúdo</a>
    <header className="header"><div className="container header-inner">
      <Link to="/" onClick={close} className="brand"><img src={logo} alt="FilaViva" width="138" height="40"/></Link>
      <button type="button" className="menu-toggle button subtle" aria-controls="nav" aria-expanded={menu} aria-label={menu ? 'Fechar menu' : 'Abrir menu'} onClick={() => setMenu(!menu)}>{menu ? <X/> : <Menu/>}</button>
      <nav id="nav" className={menu ? 'nav open' : 'nav'} aria-label="Navegação principal">
        <div className="nav-links"><NavLink end to="/" onClick={close}>Início</NavLink><NavLink to="/eventos" onClick={close}>Eventos</NavLink><Link to="/#como-funciona" onClick={close}>Como funciona</Link></div>
        <div className="nav-actions">{user ? <>{user.role === 'admin' && <NavLink to="/admin" onClick={close}>Administração</NavLink>}<NavLink className="button outline" to="/conta" onClick={close}>Minha conta</NavLink></> : <><NavLink to="/login" onClick={close}>Entrar</NavLink><NavLink className="button primary" to="/cadastro" onClick={close}>Criar conta <ArrowUpRight size={16}/></NavLink></>}</div>
      </nav>
    </div></header>
    <main id="conteudo" className="container" tabIndex={-1}><Outlet/></main>
    <footer className="footer"><div className="container spread"><Link className="brand" to="/"><img src={logo} alt="FilaViva" width="118" height="35"/></Link><p>Sua vez de viver grandes momentos.</p></div></footer>
  </>
}