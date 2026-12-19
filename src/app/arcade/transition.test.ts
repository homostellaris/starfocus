import { expect, test } from 'bun:test'
import {
	GUTTER_PLANET_DIAMETER_PX,
	computeChromeSlideRatio,
	computeHudOpacity,
	computeProductivityOverlayOpacity,
	computeTransitionPlanetPose,
	computeTransitionShipReturnPose,
	resolveVisibleStarshipDock,
} from './transition'

test('computeTransitionPlanetPose handoffs smoothly from exact gutter anchor to sector coordinates on enter and back on exit', () => {
	const anchor = { x: 28, y: 180 }
	const sector = { x: 420, y: 310 }

	const enterStart = computeTransitionPlanetPose({
		anchor,
		sector,
		sectorDiameter: 66,
		phase: 'entering',
		progress: 0,
	})
	expect(enterStart.x).toBe(28)
	expect(enterStart.y).toBe(180)
	expect(enterStart.diameter).toBe(GUTTER_PLANET_DIAMETER_PX)
	expect(enterStart.labelOpacity).toBe(0)

	const enterEnd = computeTransitionPlanetPose({
		anchor,
		sector,
		sectorDiameter: 66,
		phase: 'entering',
		progress: 1,
	})
	expect(enterEnd.x).toBe(420)
	expect(enterEnd.y).toBe(310)
	expect(enterEnd.diameter).toBe(66)
	expect(enterEnd.labelOpacity).toBe(1)

	const exitEnd = computeTransitionPlanetPose({
		anchor,
		sector,
		sectorDiameter: 66,
		phase: 'exiting',
		progress: 1,
	})
	expect(exitEnd.x).toBe(28)
	expect(exitEnd.y).toBe(180)
	expect(exitEnd.diameter).toBe(GUTTER_PLANET_DIAMETER_PX)
	expect(exitEnd.labelOpacity).toBe(0)
})

test('computeTransitionShipReturnPose glides ship smoothly back to gutter dock and rotates via shortest arc', () => {
	const start = computeTransitionShipReturnPose({
		from: { x: 500, y: 400, angleDegrees: 330 },
		dock: { x: 28, y: 140 },
		progress: 0,
	})
	const midpoint = computeTransitionShipReturnPose({
		from: { x: 500, y: 400, angleDegrees: 330 },
		dock: { x: 28, y: 140 },
		progress: 0.5,
	})
	const end = computeTransitionShipReturnPose({
		from: { x: 500, y: 400, angleDegrees: 330 },
		dock: { x: 28, y: 140 },
		progress: 1,
	})

	expect(start.x).toBe(500)
	expect(midpoint.x).toBeCloseTo(264, 0)
	expect(midpoint.angleDegrees).toBeCloseTo(345, 0)
	expect(end.x).toBe(28)
	expect(end.y).toBe(140)
	expect(end.angleDegrees).toBe(0)
})

test('overlay and HUD opacities crossfade cleanly across enter and exit phases', () => {
	expect(computeProductivityOverlayOpacity({ phase: 'inactive', progress: 0 })).toBe(1)
	expect(computeProductivityOverlayOpacity({ phase: 'active', progress: 1 })).toBe(0)
	expect(
		computeProductivityOverlayOpacity({ phase: 'entering', progress: 0.7 }),
	).toBe(0)
	expect(
		computeProductivityOverlayOpacity({ phase: 'exiting', progress: 0.2 }),
	).toBe(0)
	expect(
		computeProductivityOverlayOpacity({ phase: 'exiting', progress: 1 }),
	).toBe(1)

	expect(computeHudOpacity({ phase: 'entering', progress: 0.2 })).toBe(0)
	expect(computeHudOpacity({ phase: 'entering', progress: 1 })).toBe(1)
	expect(computeHudOpacity({ phase: 'exiting', progress: 0.5 })).toBe(0)

	expect(computeChromeSlideRatio({ phase: 'inactive', progress: 0 })).toBe(0)
	expect(computeChromeSlideRatio({ phase: 'active', progress: 1 })).toBe(1)
	expect(computeChromeSlideRatio({ phase: 'entering', progress: 0.5 })).toBe(0.5)
	expect(computeChromeSlideRatio({ phase: 'exiting', progress: 0.5 })).toBe(0.5)
	expect(computeChromeSlideRatio({ phase: 'exiting', progress: 1 })).toBe(0)
})

test('resolveVisibleStarshipDock captures on-screen starship center coordinates', () => {
	const dock = resolveVisibleStarshipDock({
		starshipRect: { left: 10, top: 152, width: 56, height: 56 },
		stageWidth: 400,
		stageHeight: 800,
	})

	expect(dock).toEqual({ x: 38, y: 180 })
})

test('resolveVisibleStarshipDock falls back to on-screen vertical position when starship is scrolled out of view', () => {
	const scrolledAbove = resolveVisibleStarshipDock({
		starshipRect: { left: 10, top: -300, width: 56, height: 56 },
		stageWidth: 400,
		stageHeight: 800,
	})
	const scrolledBelow = resolveVisibleStarshipDock({
		starshipRect: { left: 10, top: 1200, width: 56, height: 56 },
		stageWidth: 400,
		stageHeight: 800,
	})

	expect(scrolledAbove).toEqual({ x: 38, y: Math.round(800 * 0.42) })
	expect(scrolledBelow).toEqual({ x: 38, y: Math.round(800 * 0.42) })
})

test('fades unanchored planets smoothly in on enter and out on exit', () => {
	const enterStart = computeTransitionPlanetPose({
		anchor: undefined,
		sector: { x: 300, y: 200 },
		sectorDiameter: 60,
		phase: 'entering',
		progress: 0,
	})
	const exitEnd = computeTransitionPlanetPose({
		anchor: undefined,
		sector: { x: 300, y: 200 },
		sectorDiameter: 60,
		phase: 'exiting',
		progress: 1,
	})

	expect(enterStart.opacity).toBe(0)
	expect(exitEnd.opacity).toBe(0)
})

test('clamps non-finite and out-of-range transition progress safely', () => {
	const result = computeTransitionShipReturnPose({
		from: { x: 100, y: 100, angleDegrees: 90 },
		dock: { x: 20, y: 40 },
		progress: Number.NaN,
	})

	expect(result.x).toBe(100)
	expect(result.y).toBe(100)

	const fallbackDock = resolveVisibleStarshipDock({
		starshipRect: null,
		stageWidth: Number.NaN,
		stageHeight: -100,
	})
	expect(fallbackDock.x).toBeGreaterThan(0)
	expect(fallbackDock.y).toBeGreaterThan(0)
})
