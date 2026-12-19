import { expect, it } from 'bun:test'
import dayjs from 'dayjs'
import { matchesQuery } from './matchesQuery'

const baseTodo = {
	id: 'todo-123',
	title: 'Launch Starship',
	starPoints: 5,
}

it('matches an unsnoozed todo when the query is empty', () => {
	expect(matchesQuery('', baseTodo)).toBe(true)
})

it('matches a todo snoozed until today when the query is empty', () => {
	expect(
		matchesQuery('', { ...baseTodo, snoozedUntil: dayjs().toDate() }),
	).toBe(true)
})

it('matches a todo by case-insensitive title substring', () => {
	expect(matchesQuery('starship', baseTodo)).toBe(true)
	expect(matchesQuery('LAUNCH', baseTodo)).toBe(true)
})

it('matches a todo by star points using #N syntax', () => {
	expect(matchesQuery('#5', baseTodo)).toBe(true)
	expect(matchesQuery('#0', { ...baseTodo, starPoints: undefined })).toBe(true)
})

it('matches a snoozed todo using is:snoozed for today or future dates', () => {
	expect(
		matchesQuery('is:snoozed', {
			...baseTodo,
			snoozedUntil: dayjs().toDate(),
		}),
	).toBe(true)
	expect(
		matchesQuery('is:snoozed', {
			...baseTodo,
			snoozedUntil: dayjs().add(2, 'day').toDate(),
		}),
	).toBe(true)
})

it('matches a todo by exact identifier with id: prefix or raw identifier', () => {
	expect(matchesQuery('id:todo-123', baseTodo)).toBe(true)
	expect(matchesQuery('todo-123', baseTodo)).toBe(true)
})

it('requires all space-separated tokens to match', () => {
	expect(matchesQuery('launch #5', baseTodo)).toBe(true)
	expect(matchesQuery('launch #8', baseTodo)).toBe(false)
})

it('hides future-snoozed todos when the query is empty', () => {
	expect(
		matchesQuery('', {
			...baseTodo,
			snoozedUntil: dayjs().add(1, 'day').toDate(),
		}),
	).toBe(false)
})

it('does not match non-snoozed or past-snoozed todos for is:snoozed', () => {
	expect(matchesQuery('is:snoozed', baseTodo)).toBe(false)
	expect(
		matchesQuery('is:snoozed', {
			...baseTodo,
			snoozedUntil: dayjs().subtract(1, 'day').toDate(),
		}),
	).toBe(false)
})

it('does not match when title, points, or identifier differ', () => {
	expect(matchesQuery('asteroid', baseTodo)).toBe(false)
	expect(matchesQuery('#3', baseTodo)).toBe(false)
	expect(matchesQuery('id:todo-999', baseTodo)).toBe(false)
})

it('handles missing title or non-numeric star point token safely without throwing', () => {
	expect(matchesQuery('anything', { id: 'empty', title: '' })).toBe(false)
	expect(matchesQuery('#abc', baseTodo)).toBe(false)
})
