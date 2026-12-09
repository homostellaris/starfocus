import { expect, it } from 'bun:test'
import { assertValidDatabaseUrl } from './databaseUrl'

it('returns the database URL', () => {
	expect(assertValidDatabaseUrl('https://test.example')).toBe(
		'https://test.example',
	)
})

it('trims surrounding whitespace', () => {
	expect(assertValidDatabaseUrl('  https://test.example \n')).toBe(
		'https://test.example',
	)
})

it('accepts http URLs for local development', () => {
	expect(assertValidDatabaseUrl('http://localhost:4000')).toBe(
		'http://localhost:4000',
	)
})

it('throws with the provided message when the URL is missing, empty, or whitespace', () => {
	for (const databaseUrl of [undefined, '', '   \t\n']) {
		expect(() => assertValidDatabaseUrl(databaseUrl, 'custom message')).toThrow(
			'custom message',
		)
	}
})

it('throws when the value cannot be parsed as a URL', () => {
	expect(() => assertValidDatabaseUrl('not a url')).toThrow(
		/PUBLIC_DATABASE_URL/,
	)
})

it('throws when the URL is not http or https', () => {
	for (const databaseUrl of [
		'localhost:4000',
		'javascript:alert(1)',
		'ftp://test.example',
	]) {
		expect(() => assertValidDatabaseUrl(databaseUrl)).toThrow(
			/PUBLIC_DATABASE_URL/,
		)
	}
})
