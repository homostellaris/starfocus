import { afterEach, expect, it, spyOn } from 'bun:test'
import { render } from '@testing-library/react'
import posthog from 'posthog-js'
import ErrorBoundary from './ErrorBoundary'

const activeSpies: Array<{ mockRestore: () => void }> = []

afterEach(() => {
	while (activeSpies.length > 0) {
		activeSpies.pop()?.mockRestore()
	}
})

function ThrowingChild({ shouldThrow }: { shouldThrow: boolean }) {
	if (shouldThrow) {
		throw new Error('Render explosion')
	}
	return <div>Healthy child</div>
}

it('renders children normally when no error is thrown', () => {
	const { container } = render(
		<ErrorBoundary>
			<ThrowingChild shouldThrow={false} />
		</ErrorBoundary>,
	)

	expect(container.textContent).toContain('Healthy child')
})

it('renders default fallback and reports exception to PostHog when a child throws', () => {
	activeSpies.push(spyOn(console, 'error').mockImplementation(() => {}))
	const captureExceptionSpy = spyOn(
		posthog,
		'captureException',
	).mockImplementation(() => undefined as any)
	activeSpies.push(captureExceptionSpy)

	const { container } = render(
		<ErrorBoundary>
			<ThrowingChild shouldThrow={true} />
		</ErrorBoundary>,
	)

	expect(container.textContent).toContain('Sorry there was an error')
	expect(captureExceptionSpy).toHaveBeenCalledTimes(1)
})

it('renders custom fallback when provided and a child throws', () => {
	activeSpies.push(spyOn(console, 'error').mockImplementation(() => {}))
	activeSpies.push(
		spyOn(posthog, 'captureException').mockImplementation(
			() => undefined as any,
		),
	)

	const { container } = render(
		<ErrorBoundary fallback={<div>Custom recovery UI</div>}>
			<ThrowingChild shouldThrow={true} />
		</ErrorBoundary>,
	)

	expect(container.textContent).toContain('Custom recovery UI')
})
