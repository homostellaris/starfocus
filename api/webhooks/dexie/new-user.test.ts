import { afterEach, expect, it, spyOn } from 'bun:test'
import { PostHog } from 'posthog-node'
import handler from './new-user'

function createResponseRecorder() {
	let statusCode = 0
	let jsonBody: unknown = undefined
	const response = {
		status(code: number) {
			statusCode = code
			return response
		},
		json(body: unknown) {
			jsonBody = body
			return response
		},
	}
	return {
		response: response as any,
		getStatus: () => statusCode,
		getBody: () => jsonBody,
	}
}

afterEach(() => {
	delete process.env.POSTHOG_API_KEY
	delete process.env.POSTHOG_HOST
})

it('captures user_signed_up in PostHog and returns 200 on POST', async () => {
	process.env.POSTHOG_API_KEY = 'phc_test_key'
	process.env.POSTHOG_HOST = 'https://eu.i.posthog.com'

	const captureSpy = spyOn(PostHog.prototype, 'capture').mockImplementation(
		() => undefined as any,
	)
	const shutdownSpy = spyOn(PostHog.prototype, 'shutdown').mockImplementation(
		async () => {},
	)

	const recorder = createResponseRecorder()
	await handler(
		{
			method: 'POST',
			body: { userId: 'user-42', email: 'pilot@starfocus.app' },
		} as any,
		recorder.response,
	)

	expect(recorder.getStatus()).toBe(200)
	expect(recorder.getBody()).toEqual({ ok: true, action: 'prod' })
	expect(captureSpy).toHaveBeenCalledWith({
		distinctId: 'user-42',
		event: 'user_signed_up',
		properties: {
			email: 'pilot@starfocus.app',
			source: 'dexie-cloud',
		},
	})
	expect(shutdownSpy).toHaveBeenCalledTimes(1)

	captureSpy.mockRestore()
	shutdownSpy.mockRestore()
})

it('returns 405 Method not allowed for non-POST requests', async () => {
	const recorder = createResponseRecorder()
	await handler({ method: 'GET', body: {} } as any, recorder.response)

	expect(recorder.getStatus()).toBe(405)
	expect(recorder.getBody()).toEqual({ error: 'Method not allowed' })
})
