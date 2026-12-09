import { expect, it } from 'bun:test'
import { readEnvironment } from './readEnvironment'

it('returns the value produced by the reader', () => {
	expect(readEnvironment(() => 'configured')).toBe('configured')
})

it('returns undefined when the reader throws because process is undeclared', () => {
	expect(
		readEnvironment(() => {
			throw new ReferenceError('process is not defined')
		}),
	).toBeUndefined()
})
