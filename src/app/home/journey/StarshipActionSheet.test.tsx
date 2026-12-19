import { expect, it } from 'bun:test'
import { render } from '@testing-library/react'
import React from 'react'
import { buildStarshipActionSheetButtons, createStarshipActionSheetHeaderElement } from './useStarshipActionSheet'

it('renders the selected starship icon, ship name, theme name, and 6 theme swatches in the action sheet header', () => {
	const { getByTestId } = render(
		createStarshipActionSheetHeaderElement({
			archetypeId: 'retro_rocket_mk1',
			themeId: 'redshift',
		}),
	)

	expect(getByTestId('starship-action-sheet-header')).toBeTruthy()
	expect(getByTestId('starship-action-sheet-ship-name').textContent).toBe(
		'The Miner',
	)
	expect(getByTestId('starship-action-sheet-theme-name').textContent).toBe(
		'Redshift Classic',
	)
	expect(
		getByTestId('starship-action-sheet-theme-swatches').querySelectorAll('span')
			.length,
	).toBe(6)
	expect(
		getByTestId('starship-action-sheet-header')
			.querySelector('[data-testid="modular-starship"]')
			?.getAttribute('data-hull-archetype'),
	).toBe('retro_rocket_mk1')
})

it('builds action sheet options to change starship, change theme, optionally launch arcade, and cancel', () => {
	const triggeredActions: string[] = []
	const buttons = buildStarshipActionSheetButtons({
		onChangeShip: () => triggeredActions.push('ship'),
		onChangeTheme: () => triggeredActions.push('theme'),
		onLaunchArcade: () => triggeredActions.push('arcade'),
	})

	expect(buttons.map(button => button.text)).toEqual([
		'Change starship',
		'Change theme',
		'Launch arcade mode',
		'Cancel',
	])

	for (const button of buttons) {
		button.handler?.()
	}
	expect(triggeredActions).toEqual(['ship', 'theme', 'arcade'])
})

it('omits arcade action when no arcade launcher callback is provided', () => {
	const buttons = buildStarshipActionSheetButtons({
		onChangeShip: () => {},
		onChangeTheme: () => {},
	})

	expect(buttons.map(button => button.text)).toEqual([
		'Change starship',
		'Change theme',
		'Cancel',
	])
})

it('falls back cleanly to Vanguard Interceptor and Redshift Classic for unknown identifiers', () => {
	const { getByTestId } = render(
		createStarshipActionSheetHeaderElement({
			archetypeId: 'unknown_hull_99' as never,
			themeId: 'unknown_theme_99' as never,
		}),
	)

	expect(getByTestId('starship-action-sheet-ship-name').textContent).toBe(
		'Vanguard Interceptor',
	)
	expect(getByTestId('starship-action-sheet-theme-name').textContent).toBe(
		'Redshift Classic',
	)
})
