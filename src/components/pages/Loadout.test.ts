import { expect, test } from 'bun:test'
import {
	CELESTIAL_SHOWCASE_TIERS,
	resolveInitialLoadoutTab,
} from '../starship/customization'
import Loadout from './Loadout'

test('Loadout exports a valid React component function', () => {
	expect(typeof Loadout).toBe('function')
})

test('CELESTIAL_SHOWCASE_TIERS covers all 6 celestial tiers in ascending star points order', () => {
	const tiers = CELESTIAL_SHOWCASE_TIERS.map(item => item.tier)
	expect(tiers).toEqual([1, 2, 3, 5, 8, 13])

	const names = CELESTIAL_SHOWCASE_TIERS.map(item => item.name)
	expect(names).toEqual([
		'Asteroid',
		'Dwarf Planet',
		'Terrestrial',
		'Gas Giant',
		'Star',
		'Black Hole',
	])
})

test('resolveInitialLoadoutTab selects theme tab for focus=theme and ship tab for focus=ship', () => {
	expect(resolveInitialLoadoutTab('?focus=theme')).toBe('theme')
	expect(resolveInitialLoadoutTab('?focus=ship')).toBe('ship')
})

test('resolveInitialLoadoutTab falls back to ship tab when query is empty or unknown', () => {
	expect(resolveInitialLoadoutTab('')).toBe('ship')
	expect(resolveInitialLoadoutTab('?focus=unknown')).toBe('ship')
	expect(resolveInitialLoadoutTab('?other=value')).toBe('ship')
})
