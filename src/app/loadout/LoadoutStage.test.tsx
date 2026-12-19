import { expect, it } from 'bun:test'
import { fireEvent, render } from '@testing-library/react'
import React from 'react'
import { LoadoutStage } from './LoadoutStage'
import {
	DEFAULT_HERO_YAW_DEGREES,
	applySwipeYawDelta,
	normalizeYawDegrees,
} from '../home/journey/motion'

it('renders the full-width starship hero showcase with only the ship name and default 3/4 angle', () => {
	const { getByTestId, getByText, queryByText } = render(
		<LoadoutStage
			archetypeId="science_helios_mk1"
			themeId="redshift"
		/>,
	)

	const turntable = getByTestId('loadout-hero-turntable')
	expect(turntable.getAttribute('data-hull-archetype')).toBe(
		'science_helios_mk1',
	)
	expect(turntable.getAttribute('data-yaw-degrees')).toBe(
		String(DEFAULT_HERO_YAW_DEGREES),
	)
	expect(getByTestId('loadout-hero-ship-canvas')).toBeTruthy()
	expect(getByText('The Explorer')).toBeTruthy()
	expect(queryByText('Mage · Science Vessel')).toBeNull()
	expect(queryByText(/360° Turntable|Swipe to rotate/)).toBeNull()
})

it('rotates the pseudo-3D turntable angle when dragging horizontally or pressing arrow keys', () => {
	const { getByTestId } = render(
		<LoadoutStage
			archetypeId="hauler_atlas_mk1"
			themeId="solar_forge"
		/>,
	)

	const turntable = getByTestId('loadout-hero-turntable')

	fireEvent.pointerDown(turntable, {
		isPrimary: true,
		pointerId: 1,
		pointerType: 'touch',
		clientX: 200,
		clientY: 160,
	})
	fireEvent.pointerMove(turntable, {
		isPrimary: true,
		pointerId: 1,
		pointerType: 'touch',
		clientX: 100,
		clientY: 160,
	})
	fireEvent.pointerUp(turntable, {
		isPrimary: true,
		pointerId: 1,
		pointerType: 'touch',
		clientX: 100,
		clientY: 160,
	})

	const yawAfterDrag = Number(turntable.getAttribute('data-yaw-degrees'))
	expect(yawAfterDrag).toBeGreaterThan(DEFAULT_HERO_YAW_DEGREES)

	fireEvent.keyDown(turntable, { key: 'ArrowRight' })
	const yawAfterKey = Number(turntable.getAttribute('data-yaw-degrees'))
	expect(yawAfterKey).not.toBe(yawAfterDrag)
})

it('ignores vertical scroll drags so page scrolling is not hijacked', () => {
	const { getByTestId } = render(
		<LoadoutStage
			archetypeId="interceptor_vanguard_mk1"
			themeId="redshift"
		/>,
	)

	const turntable = getByTestId('loadout-hero-turntable')
	fireEvent.pointerDown(turntable, {
		isPrimary: true,
		pointerId: 2,
		pointerType: 'touch',
		clientX: 200,
		clientY: 150,
	})
	fireEvent.pointerMove(turntable, {
		isPrimary: true,
		pointerId: 2,
		pointerType: 'touch',
		clientX: 204,
		clientY: 230,
	})

	expect(turntable.getAttribute('data-yaw-degrees')).toBe(
		String(DEFAULT_HERO_YAW_DEGREES),
	)
	expect(turntable.getAttribute('data-dragging')).toBe('false')
})

it('normalizes and wraps yaw deltas cleanly across 0 and 360 degrees and handles non-finite input', () => {
	expect(applySwipeYawDelta(10, 40, 0.5)).toBe(350)
	expect(applySwipeYawDelta(350, -40, 0.5)).toBe(10)
	expect(normalizeYawDegrees(Number.NaN)).toBe(DEFAULT_HERO_YAW_DEGREES)
	expect(applySwipeYawDelta(45, Number.NaN)).toBe(45)
})
