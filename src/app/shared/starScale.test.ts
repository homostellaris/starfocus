import { expect, it } from 'bun:test'
import starScale from './starScale'

it('defines Fibonacci star point tiers with ionic and tailwind color tokens', () => {
	const expectedTiers = [0, 1, 2, 3, 5, 8, 13] as const

	for (const tier of expectedTiers) {
		const entry = starScale[tier]
		expect(entry).toBeDefined()
		expect(entry.ionicColor.length).toBeGreaterThan(0)
		expect(entry.textColor.startsWith('text-')).toBe(true)
		expect(entry.tailwindBgColors.startsWith('bg-')).toBe(true)
	}
})
