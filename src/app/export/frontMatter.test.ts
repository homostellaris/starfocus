import { expect, test } from 'bun:test'
import {
	extractFrontMatterBody,
	parseFrontMatter,
	stringifyFrontMatter,
} from './frontMatter'

test('parses front matter data and body', () => {
	const input = '---\nid: todo-1\ntitle: Buy groceries\n---\nSome notes\n'

	expect(parseFrontMatter(input)).toEqual({
		data: { id: 'todo-1', title: 'Buy groceries' },
		content: 'Some notes\n',
	})
})

test('stringifies front matter data and body', () => {
	expect(
		stringifyFrontMatter('Some notes', {
			id: 'todo-1',
			title: 'Buy groceries',
		}),
	).toBe('---\nid: todo-1\ntitle: Buy groceries\n---\nSome notes\n')
})

test('returns normalized body when data object is empty', () => {
	expect(stringifyFrontMatter('Just body', {})).toBe('Just body\n')
})

test('returns empty data and original content when front matter is absent', () => {
	expect(parseFrontMatter('# Heading only')).toEqual({
		data: {},
		content: '# Heading only',
	})
	expect(parseFrontMatter('')).toEqual({
		data: {},
		content: '',
	})
})

test('extracts body from content with front matter', () => {
	const input = '---\nid: todo-1\n---\nLine one\nLine two\n'

	expect(extractFrontMatterBody(input)).toBe('Line one\nLine two\n')
	expect(extractFrontMatterBody('No front matter')).toBe('')
})

test('returns empty data when YAML front matter is a scalar', () => {
	expect(parseFrontMatter('---\njust a string\n---\nBody\n')).toEqual({
		data: {},
		content: 'Body\n',
	})
})

test('throws on duplicate YAML keys', () => {
	const duplicateKeys =
		'---\nid: todo-1\nstarPoints: 1\nstarPoints: 2\n---\nBody\n'

	expect(() => parseFrontMatter(duplicateKeys)).toThrow()
})
