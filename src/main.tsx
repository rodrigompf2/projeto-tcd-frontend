import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './styles/global.css'
import { Root } from './routes/App'

createRoot(document.getElementById('root')!).render(<Root/>)