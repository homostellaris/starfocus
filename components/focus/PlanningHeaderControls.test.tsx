import { expect, it } from 'bun:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Header } from '../common/Header'
import { HelpProvider } from '../common/HelpContext'
import { PlanningHeaderControls } from './PlanningHeaderControls'

it('renders tally and finish control inside a single Header toolbar when composed', () => {
	const html = renderToStaticMarkup(
		<HelpProvider>
			<Header
				title="Planning"
				toolbarClassName="border-b border-amber-400/40 [--background:rgba(245,158,11,0.08)]"
			>
				<PlanningHeaderControls
					onFinish={() => {}}
					selectedForTodayCount={3}
				/>
			</Header>
		</HelpProvider>,
	)

	expect(html.match(/<ion-toolbar/g)).toHaveLength(1)
	expect(html).not.toContain('data-testid="planning-mode-header-bar"')
	expect(html).toContain('>Planning</h1>')
	expect(html).toContain('data-testid="planning-mode-header-controls"')
	expect(html).toContain('data-testid="planning-mode-tally"')
	expect(html).toContain('3 selected')
	expect(html).toContain('data-testid="finish-planning-mode"')
	expect(html).toContain('Finish')
	expect(html).not.toContain('Cancel')
	expect(html).not.toContain('shape="round"')
	expect(html).not.toContain('id="settings-menu-button"')
})

it('defaults the selected-for-today tally to zero when omitted', () => {
	const html = renderToStaticMarkup(
		<PlanningHeaderControls onFinish={() => {}} />,
	)

	expect(html).toContain('0 selected')
})

it('disables the finish control when no finish handler is provided', () => {
	const html = renderToStaticMarkup(<PlanningHeaderControls />)

	expect(html).toMatch(/data-testid="finish-planning-mode"[^>]*disabled/)
})

it('clamps negative or non-finite selected-for-today counts to zero', () => {
	const negativeHtml = renderToStaticMarkup(
		<PlanningHeaderControls selectedForTodayCount={-4} />,
	)
	const notANumberHtml = renderToStaticMarkup(
		<PlanningHeaderControls selectedForTodayCount={Number.NaN} />,
	)

	expect(negativeHtml).toContain('0 selected')
	expect(notANumberHtml).toContain('0 selected')
})
