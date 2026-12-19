import { expect, it } from 'bun:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { HelpProvider } from './HelpContext'
import { Header } from './Header'

it('renders the title and default actions when no slot content is provided', () => {
	const html = renderToStaticMarkup(
		<HelpProvider>
			<Header title="Today" />
		</HelpProvider>,
	)

	expect(html.match(/<ion-toolbar/g)).toHaveLength(1)
	expect(html).toContain('>Today</h1>')
	expect(html).toContain('id="help-popover"')
	expect(html).toContain('id="settings-menu-button"')
})

it('renders slot children inside the single toolbar in place of default actions', () => {
	const html = renderToStaticMarkup(
		<HelpProvider>
			<Header title="Custom">
				<button data-testid="custom-action">Done</button>
			</Header>
		</HelpProvider>,
	)

	expect(html.match(/<ion-toolbar/g)).toHaveLength(1)
	expect(html).toContain('>Custom</h1>')
	expect(html).toContain('slot="end"')
	expect(html).toContain('data-testid="custom-action"')
	expect(html).not.toContain('id="help-popover"')
	expect(html).not.toContain('id="settings-menu-button"')
})

it('falls back to default actions when slot children evaluate to false or null', () => {
	const falseChildHtml = renderToStaticMarkup(
		<HelpProvider>
			<Header title="Today">{false}</Header>
		</HelpProvider>,
	)
	const nullChildHtml = renderToStaticMarkup(
		<HelpProvider>
			<Header title="Today">{null}</Header>
		</HelpProvider>,
	)

	expect(falseChildHtml).toContain('id="settings-menu-button"')
	expect(nullChildHtml).toContain('id="settings-menu-button"')
})

it('hides both default actions and slot children when hideActions is true', () => {
	const html = renderToStaticMarkup(
		<HelpProvider>
			<Header
				hideActions={true}
				title="Today"
			>
				<button data-testid="custom-action">Done</button>
			</Header>
		</HelpProvider>,
	)

	expect(html).not.toContain('data-testid="custom-action"')
	expect(html).not.toContain('id="help-popover"')
	expect(html).not.toContain('id="settings-menu-button"')
})

it('falls back to default actions when slot children are an empty string', () => {
	const html = renderToStaticMarkup(
		<HelpProvider>
			<Header title="Today">{''}</Header>
		</HelpProvider>,
	)

	expect(html).toContain('id="settings-menu-button"')
})

it('falls back to default actions when slot children are whitespace or empty fragments', () => {
	const whitespaceHtml = renderToStaticMarkup(
		<HelpProvider>
			<Header title="Today">{'   '}</Header>
		</HelpProvider>,
	)
	const fragmentHtml = renderToStaticMarkup(
		<HelpProvider>
			<Header title="Today">
				<>{false}</>
			</Header>
		</HelpProvider>,
	)

	expect(whitespaceHtml).toContain('id="settings-menu-button"')
	expect(fragmentHtml).toContain('id="settings-menu-button"')
})
