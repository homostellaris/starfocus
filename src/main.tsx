import './instrumentation'

import { createRoot, hydrateRoot } from 'react-dom/client'

import './styles/globals.css'
import './styles/theme.css'

import App from './App'

const rootElement = document.getElementById('root')
if (!rootElement) {
	throw new Error('Root element #root not found')
}

if (rootElement.hasChildNodes()) {
	hydrateRoot(rootElement, <App />)
} else {
	createRoot(rootElement).render(<App />)
}
