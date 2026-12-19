import { expect, test } from 'bun:test'

import {
	computeOrbitalState,
	FLIGHT_STAGING_MODES,
	TURNTABLE_ORBIT_STEP_COUNT,
	TURNTABLE_ORBIT_STEP_SECONDS,
} from './motion'

test('defines all 5 showcase flight staging modes with metadata', () => {
	expect(FLIGHT_STAGING_MODES.length).toBe(5)
	const ids = FLIGHT_STAGING_MODES.map(mode => mode.id)
	expect(ids).toContain('turntable_orbit')
	expect(ids).toContain('kepler_orbit')
	expect(ids).toContain('lagrange_parking')
	expect(ids).toContain('gravity_flyby')
	expect(ids).toContain('dual_staging')
})

test('turntable_orbit steps through all 12 discrete stop-frame angles without floating-point stutter across repeated additions', () => {
	const seenAngles = new Set<number>()
	let accumulatedSeconds = 0

	for (let stepIndex = 0; stepIndex < TURNTABLE_ORBIT_STEP_COUNT; stepIndex += 1) {
		const state = computeOrbitalState({
			mode: 'turntable_orbit',
			elapsedSeconds: accumulatedSeconds,
		})
		expect(state.isStopFrame).toBe(true)
		expect(state.stopFrameIndex).toBe(stepIndex)
		expect(state.headingDegrees).toBe(0)
		expect(state.turntableYawDegrees).toBeDefined()
		if (state.turntableYawDegrees !== undefined) {
			seenAngles.add(state.turntableYawDegrees)
		}
		expect(Math.abs(state.offsetX)).toBeLessThanOrEqual(15)
		expect(Math.abs(state.offsetY)).toBeLessThanOrEqual(10)
		accumulatedSeconds += TURNTABLE_ORBIT_STEP_SECONDS
	}
	expect(seenAngles.size).toBe(12)

	const frontPass = computeOrbitalState({
		mode: 'turntable_orbit',
		elapsedSeconds: 3 * TURNTABLE_ORBIT_STEP_SECONDS,
	})
	expect(frontPass.isBehind).toBe(false)
	expect(frontPass.scale).toBeGreaterThan(0.88)

	const backPass = computeOrbitalState({
		mode: 'turntable_orbit',
		elapsedSeconds: 9 * TURNTABLE_ORBIT_STEP_SECONDS,
	})
	expect(backPass.isBehind).toBe(true)
	expect(backPass.scale).toBeLessThan(0.5)
})

test('kepler_orbit traverses 2.5D elliptical coordinates with depth occlusion', () => {
	const frontState = computeOrbitalState({
		mode: 'kepler_orbit',
		elapsedSeconds: 1.4,
	})
	expect(frontState.isBehind).toBe(false)
	expect(frontState.scale).toBeGreaterThan(0.85)
	expect(frontState.showOrbitGuide).toBe(true)

	const backState = computeOrbitalState({
		mode: 'kepler_orbit',
		elapsedSeconds: 4.2,
	})
	expect(backState.isBehind).toBe(true)
	expect(backState.scale).toBeLessThan(0.85)
	expect(backState.opacity).toBeLessThan(1)

	expect(Math.abs(frontState.offsetX)).toBeLessThanOrEqual(26)
	expect(Math.abs(frontState.offsetY)).toBeLessThanOrEqual(26)
})

test('lagrange_parking holds stationary shoulder post with zero ambient drift', () => {
	const state1 = computeOrbitalState({
		mode: 'lagrange_parking',
		elapsedSeconds: 0,
		isLandscape: false,
	})
	const state2 = computeOrbitalState({
		mode: 'lagrange_parking',
		elapsedSeconds: 10.0,
		isLandscape: false,
	})

	expect(state1.offsetX).toBe(state2.offsetX)
	expect(state1.offsetY).toBe(state2.offsetY)
	expect(state1.isBehind).toBe(false)
	expect(state1.scannerBeamTarget).toBeNull()
	expect(state1.showOrbitGuide).toBe(false)
	expect(state1.headingDegrees).toBe(180)
})

test('lagrange_parking expands to wider companion corridor in landscape', () => {
	const portraitState = computeOrbitalState({
		mode: 'lagrange_parking',
		elapsedSeconds: 1.0,
		isLandscape: false,
	})
	const landscapeState = computeOrbitalState({
		mode: 'lagrange_parking',
		elapsedSeconds: 1.0,
		isLandscape: true,
	})

	expect(Math.abs(landscapeState.offsetX)).toBeGreaterThan(
		Math.abs(portraitState.offsetX),
	)
})

test('gravity_flyby executes accelerated eccentric loop', () => {
	const state1 = computeOrbitalState({
		mode: 'gravity_flyby',
		elapsedSeconds: 0,
	})
	const state2 = computeOrbitalState({
		mode: 'gravity_flyby',
		elapsedSeconds: 2.5,
	})
	expect(state1.offsetX).not.toEqual(state2.offsetX)
	expect(state1.showOrbitGuide).toBe(true)
})

test('dual_staging adapts between portrait shoulder and wide corridor in landscape', () => {
	const portraitState = computeOrbitalState({
		mode: 'dual_staging',
		elapsedSeconds: 1.0,
		isLandscape: false,
	})
	const landscapeState = computeOrbitalState({
		mode: 'dual_staging',
		elapsedSeconds: 1.0,
		isLandscape: true,
	})

	expect(Math.abs(landscapeState.offsetX)).toBeGreaterThan(
		Math.abs(portraitState.offsetX),
	)
})

test('resets offsets to zero when dragging', () => {
	const state = computeOrbitalState({
		mode: 'kepler_orbit',
		elapsedSeconds: 3.5,
		isDragging: true,
	})
	expect(state.offsetX).toBe(0)
	expect(state.offsetY).toBe(0)
	expect(state.scale).toBe(1)
	expect(state.isBehind).toBe(false)
})

test('sanitizes non-finite or negative elapsedSeconds without NaN coordinates', () => {
	for (const badTime of [Number.NaN, Number.POSITIVE_INFINITY, -5]) {
		const state = computeOrbitalState({
			mode: 'kepler_orbit',
			elapsedSeconds: badTime,
		})
		expect(Number.isFinite(state.offsetX)).toBe(true)
		expect(Number.isFinite(state.offsetY)).toBe(true)
		expect(Number.isFinite(state.headingDegrees)).toBe(true)
		expect(Number.isFinite(state.scale)).toBe(true)
	}
})

import {
	PLANET_TRANSITION_MODES,
	computePlanetTransitionFrame,
	getPlanetTransitionDefinition,
} from './motion'

test('defines all 3 planet transition modes with positive durations', () => {
	expect(PLANET_TRANSITION_MODES.map(mode => mode.id)).toEqual([
		'hohmann_transfer',
		'micro_warp',
		'gravity_assist',
	])

	for (const mode of PLANET_TRANSITION_MODES) {
		expect(mode.durationMilliseconds).toBeGreaterThanOrEqual(400)
		expect(getPlanetTransitionDefinition(mode.id)).toEqual(mode)
	}
})

test('hohmann transfer pitches nose down mid-cruise, emits exhaust embers, and stays within the 56px gutter', () => {
	const departureFrame = computePlanetTransitionFrame({
		mode: 'hohmann_transfer',
		progress: 0.05,
		fromY: 20,
		toY: 96,
	})
	const cruiseFrame = computePlanetTransitionFrame({
		mode: 'hohmann_transfer',
		progress: 0.5,
		fromY: 20,
		toY: 96,
	})
	const captureFrame = computePlanetTransitionFrame({
		mode: 'hohmann_transfer',
		progress: 0.96,
		fromY: 20,
		toY: 96,
	})

	expect(departureFrame.harvestParticles.length).toBe(4)
	expect(cruiseFrame.turntableYawDegrees).toBe(0)
	expect(cruiseFrame.turntablePitchDegrees).toBeGreaterThanOrEqual(60)
	expect(cruiseFrame.exhaustEmbers.length).toBeGreaterThan(0)
	expect(Math.abs(cruiseFrame.x)).toBeLessThanOrEqual(16)
	expect(cruiseFrame.y).toBeGreaterThan(20)
	expect(cruiseFrame.y).toBeLessThan(96)
	expect(captureFrame.turntablePitchDegrees).toBe(30)
	expect(captureFrame.y).toBeGreaterThan(88)
})

test('micro warp charges with flash, fires vertical slipstream beam, and spawns arrival ring at destination', () => {
	const chargeFrame = computePlanetTransitionFrame({
		mode: 'micro_warp',
		progress: 0.2,
		fromY: 20,
		toY: 140,
	})
	const slipstreamFrame = computePlanetTransitionFrame({
		mode: 'micro_warp',
		progress: 0.4,
		fromY: 20,
		toY: 140,
	})
	const arrivalFrame = computePlanetTransitionFrame({
		mode: 'micro_warp',
		progress: 0.68,
		fromY: 20,
		toY: 140,
	})

	expect(chargeFrame.flashIntensity).toBeGreaterThan(0.5)
	expect(slipstreamFrame.opacity).toBe(0)
	expect(slipstreamFrame.warpBeam).not.toBeNull()
	expect(slipstreamFrame.warpBeam!.height).toBeGreaterThan(20)
	expect(arrivalFrame.opacity).toBe(1)
	expect(arrivalFrame.arrivalRing).not.toBeNull()
	expect(arrivalFrame.arrivalRing!.centerY).toBe(140)
})

test('gravity assist curves left and right strictly inside the 56px gutter with banking roll', () => {
	const firstHalfFrame = computePlanetTransitionFrame({
		mode: 'gravity_assist',
		progress: 0.25,
		fromY: 20,
		toY: 96,
	})
	const secondHalfFrame = computePlanetTransitionFrame({
		mode: 'gravity_assist',
		progress: 0.75,
		fromY: 20,
		toY: 96,
	})

	expect(firstHalfFrame.x).toBeGreaterThan(6)
	expect(secondHalfFrame.x).toBeLessThan(-6)
	expect(Math.abs(firstHalfFrame.x)).toBeLessThanOrEqual(16)
	expect(Math.abs(secondHalfFrame.x)).toBeLessThanOrEqual(16)
})

test('disables harvest particles when includeHarvest is false', () => {
	const frame = computePlanetTransitionFrame({
		mode: 'hohmann_transfer',
		progress: 0.1,
		fromY: 20,
		toY: 96,
		includeHarvest: false,
	})

	expect(frame.harvestParticles).toEqual([])
})

test('clamps out-of-range progress and non-finite coordinates safely', () => {
	const negativeFrame = computePlanetTransitionFrame({
		mode: 'micro_warp',
		progress: -5,
		fromY: Number.NaN,
		toY: Number.POSITIVE_INFINITY,
	})
	const overflowFrame = computePlanetTransitionFrame({
		mode: 'gravity_assist',
		progress: 99,
		fromY: 20,
		toY: 96,
	})

	expect(Number.isFinite(negativeFrame.x)).toBe(true)
	expect(Number.isFinite(negativeFrame.y)).toBe(true)
	expect(overflowFrame.y).toBeCloseTo(96, 0)
})
