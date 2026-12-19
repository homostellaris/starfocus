import {
	clampUnit,
	easeInOutCubic,
	easeOutCubic,
	interpolateShortestAngleDegrees,
	linearInterpolate,
} from '../renderer/math'

export type ArcadeTransitionPhase =
	| 'inactive'
	| 'entering'
	| 'active'
	| 'exiting'

export interface ViewportPoint {
	x: number
	y: number
}

export interface ArcadeStageSnapshot {
	stageWidth: number
	stageHeight: number
	shipDock: ViewportPoint
	planetAnchors: Record<string, ViewportPoint>
}

export const ARCADE_ENTER_DURATION_MS = 420
export const ARCADE_EXIT_DURATION_MS = 380
export const GUTTER_PLANET_DIAMETER_PX = 34

export function resolveVisibleStarshipDock({
	starshipRect,
	stageWidth,
	stageHeight,
}: {
	starshipRect: { left: number; top: number; width: number; height: number } | null
	stageWidth: number
	stageHeight: number
}): ViewportPoint {
	const safeWidth =
		Number.isFinite(stageWidth) && stageWidth > 0 ? stageWidth : 920
	const safeHeight =
		Number.isFinite(stageHeight) && stageHeight > 0 ? stageHeight : 640
	const fallbackDock: ViewportPoint = {
		x: Math.round(safeWidth * 0.16),
		y: Math.round(safeHeight * 0.42),
	}

	if (!starshipRect || starshipRect.width <= 0 || starshipRect.height <= 0) {
		return fallbackDock
	}

	const centerX = Math.round(starshipRect.left + starshipRect.width / 2)
	const centerY = Math.round(starshipRect.top + starshipRect.height / 2)
	const margin = 24
	const isHorizontallyVisible =
		starshipRect.left + starshipRect.width > 0 && starshipRect.left < safeWidth
	const isVerticallyVisible =
		starshipRect.top + starshipRect.height > 0 && starshipRect.top < safeHeight

	return {
		x: isHorizontallyVisible
			? Math.max(margin, Math.min(safeWidth - margin, centerX))
			: fallbackDock.x,
		y: isVerticallyVisible
			? Math.max(margin, Math.min(safeHeight - margin, centerY))
			: fallbackDock.y,
	}
}

export function computeTransitionPlanetPose({
	anchor,
	sector,
	sectorDiameter,
	phase,
	progress,
}: {
	anchor: ViewportPoint | undefined
	sector: ViewportPoint
	sectorDiameter: number
	phase: ArcadeTransitionPhase
	progress: number
}): {
	x: number
	y: number
	diameter: number
	opacity: number
	labelOpacity: number
} {
	const safeProgress = clampUnit(progress)

	if (phase === 'active' || phase === 'inactive') {
		return {
			x: sector.x,
			y: sector.y,
			diameter: sectorDiameter,
			opacity: 1,
			labelOpacity: 1,
		}
	}

	if (phase === 'entering') {
		const eased = easeOutCubic(safeProgress)
		if (!anchor) {
			return {
				x: sector.x,
				y: sector.y,
				diameter: linearInterpolate(
					sectorDiameter * 0.72,
					sectorDiameter,
					eased,
				),
				opacity: eased,
				labelOpacity: clampUnit((safeProgress - 0.45) / 0.55),
			}
		}

		return {
			x: linearInterpolate(anchor.x, sector.x, eased),
			y: linearInterpolate(anchor.y, sector.y, eased),
			diameter: linearInterpolate(
				GUTTER_PLANET_DIAMETER_PX,
				sectorDiameter,
				eased,
			),
			opacity: 1,
			labelOpacity: clampUnit((safeProgress - 0.45) / 0.55),
		}
	}

	const eased = easeInOutCubic(safeProgress)
	if (!anchor) {
		return {
			x: sector.x,
			y: sector.y,
			diameter: linearInterpolate(
				sectorDiameter,
				sectorDiameter * 0.72,
				eased,
			),
			opacity: 1 - eased,
			labelOpacity: clampUnit(1 - safeProgress * 2.5),
		}
	}

	return {
		x: linearInterpolate(sector.x, anchor.x, eased),
		y: linearInterpolate(sector.y, anchor.y, eased),
		diameter: linearInterpolate(
			sectorDiameter,
			GUTTER_PLANET_DIAMETER_PX,
			eased,
		),
		opacity: 1,
		labelOpacity: clampUnit(1 - safeProgress * 2.5),
	}
}

export function computeTransitionShipReturnPose({
	from,
	dock,
	progress,
}: {
	from: { x: number; y: number; angleDegrees: number }
	dock: ViewportPoint
	progress: number
}): {
	x: number
	y: number
	angleDegrees: number
	scale: number
} {
	const safeProgress = clampUnit(progress)
	const eased = easeInOutCubic(safeProgress)

	return {
		x: linearInterpolate(from.x, dock.x, eased),
		y: linearInterpolate(from.y, dock.y, eased),
		angleDegrees: interpolateShortestAngleDegrees(from.angleDegrees, 0, eased),
		scale: linearInterpolate(1, 0.86, eased),
	}
}

export function computeProductivityOverlayOpacity({
	phase,
	progress,
}: {
	phase: ArcadeTransitionPhase
	progress: number
}): number {
	const safeProgress = clampUnit(progress)

	switch (phase) {
		case 'inactive':
			return 1
		case 'active':
			return 0
		case 'entering':
			return Number(clampUnit(1 - safeProgress / 0.65).toFixed(3))
		case 'exiting':
			return Number(clampUnit((safeProgress - 0.42) / 0.58).toFixed(3))
	}
}

export function computeChromeSlideRatio({
	phase,
	progress,
}: {
	phase: ArcadeTransitionPhase
	progress: number
}): number {
	const safeProgress = clampUnit(progress)

	switch (phase) {
		case 'inactive':
			return 0
		case 'active':
			return 1
		case 'entering':
			return Number(easeInOutCubic(safeProgress).toFixed(3))
		case 'exiting':
			return Number((1 - easeInOutCubic(safeProgress)).toFixed(3))
	}
}

export function computeHudOpacity({
	phase,
	progress,
}: {
	phase: ArcadeTransitionPhase
	progress: number
}): number {
	const safeProgress = clampUnit(progress)

	switch (phase) {
		case 'inactive':
			return 0
		case 'active':
			return 1
		case 'entering':
			return Number(clampUnit((safeProgress - 0.4) / 0.6).toFixed(3))
		case 'exiting':
			return Number(clampUnit(1 - safeProgress / 0.35).toFixed(3))
	}
}

export function isEditableKeyboardTarget(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) {
		return false
	}

	return (
		target.tagName === 'INPUT' ||
		target.tagName === 'TEXTAREA' ||
		target.tagName === 'SELECT' ||
		target.isContentEditable
	)
}
