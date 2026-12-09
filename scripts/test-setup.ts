import { afterEach } from 'bun:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'

process.env.PUBLIC_DATABASE_URL = 'https://test.example'

GlobalRegistrator.register()

// Stencil's registerStyle can call CSSStyleSheet.replaceSync(undefined) when a component has no mode-specific styles
const originalReplaceSync = CSSStyleSheet.prototype.replaceSync
CSSStyleSheet.prototype.replaceSync = function replaceSync(text: string) {
	return originalReplaceSync.call(this, text ?? '')
}

const { cleanup } = await import('@testing-library/react')

afterEach(() => {
	cleanup()
})
