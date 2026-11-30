import { useRef, useState, type FormEvent } from 'react'
import { ArrowRight, KeyRound, LogOut, UserRound } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { HeroArt, Notice, Password } from '../components/ui'
import { useAuth } from '../contexts/Auth'
import { api, friendlyError } from '../services/api'
import { MyOrders } from './Orders'

export function AuthPage({ register = false }: { register?: boolean }) {
  const auth = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const target = location.state?.from
  const destination = typeof target === 'string' && /^\/(eventos|conta|admin)(\/|\?|$)/.test(target) ? target : '/eventos'
  const busy = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  if (auth.user) return <Navigate to={destination} replace/>
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy.current) return
    busy.current = true
    setPending(true)
    setError('')
    const fields = new FormData(event.currentTarget)
    const email = String(fields.get('email')).trim()
    const password = String(fields.get('password'))
    try {
      const tokens = register ? await api.register(String(fields.get('name')).trim(), email, password) : await api.login(email, password)
      auth.signIn(tokens)
      navigate(destination, { replace: true, state: register ? { message: 'Conta criada com sucesso. Você já pode entrar na fila.' } : undefined })
    } catch (failure) {
      setError(friendlyError(failure))
    } finally {
      busy.current = false
      setPending(false)
    }
  }
  return <div className="page inner"><section className="auth-panel panel">
    <div className="auth-copy"><h1>{register ? 'Crie sua conta' : 'Entre na sua conta'}</h1>
      <p>{register ? 'Cadastre-se para entrar na fila dos eventos.' : 'Acompanhe suas filas e confirme quando chegar sua vez.'}</p>
      {error ? <Notice>{error}</Notice> : auth.issue && <p role="status" className="session-message">{auth.issue}</p>}
      <form className="stack" onSubmit={submit}>
        {register && <label>Nome<input name="name" autoComplete="name" maxLength={120} required/></label>}
        <label>E-mail<input name="email" type="email" autoComplete="email" required/></label>
        <Password name="password" label="Senha" fresh={register}/>
        {register && <p className="field-note">Use de 8 a 128 caracteres.</p>}
        <button disabled={pending || auth.pending} className="button primary">{pending ? 'Aguarde…' : register ? 'Criar conta' : 'Entrar'} <ArrowRight size={18}/></button>
      </form>
      <div className="auth-switch">{register ? 'Já tem uma conta?' : 'Ainda não tem conta?'} <Link className="text-link" state={location.state} to={register ? '/login' : '/cadastro'}>{register ? 'Entrar' : 'Criar conta'}</Link></div>
    </div><HeroArt/>
  </section></div>
}

export function Account() {
  const auth = useAuth()
  const navigate = useNavigate()
  const busy = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function action(operation: () => Promise<unknown>, message: string) {
    if (busy.current) return
    busy.current = true
    setPending(true)
    setError('')
    try {
      await operation()
      auth.clear(message)
      navigate('/login', { replace: true })
    } catch (failure) {
      if (!auth.user || !message) navigate('/login', { replace: true })
      else setError(friendlyError(failure))
    } finally {
      busy.current = false
      setPending(false)
    }
  }
  function change(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    void action(() => api.password(String(fields.get('currentPassword')), String(fields.get('newPassword'))), 'Senha alterada. Entre com a nova senha.')
  }
  return <div className="page inner"><h1>Minha conta</h1><div className="account-grid">
    <section className="panel pad stack"><UserRound className="accent"/><h2>{auth.user?.name}</h2><p>{auth.user?.email}</p><p>{auth.user?.role === 'admin' ? 'Administrador' : 'Participante'}</p>
      <button className="button outline" disabled={pending} onClick={() => void action(auth.signOut, '')}><LogOut size={17}/> Sair</button>
      <button className="button subtle" disabled={pending} onClick={() => void action(api.logoutAll, 'Todas as sessões foram encerradas.')}>Sair de todos os dispositivos</button>
    </section>
    <section className="panel pad stack"><KeyRound className="accent"/><h2>Alterar senha</h2>{error && <Notice>{error}</Notice>}
      <form className="stack" onSubmit={change}><Password label="Senha atual" name="currentPassword"/><Password label="Nova senha" name="newPassword" fresh/><button className="button primary" disabled={pending}>Salvar nova senha</button></form>
    </section>
    <MyOrders/>
  </div></div>
}
