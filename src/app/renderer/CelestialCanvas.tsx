'use client'

import React from 'react'
import type { StarRole, Todo } from '../db'
import {
	type StarPointsThemeId,
	getActiveStarPointsThemeId,
} from '../theme/starPointsThemes'
import {
	PLANET_BITMAP_RESOLUTION,
	bakePlanetBitmap,
	generateProceduralPlanetSpec,
	getAdditiveGlowBitmap,
} from './celestial'
import type {
	BiomePaletteId,
	CelestialClass,
	PlanetBakeMetrics,
	ProceduralPlanetSpec,
} from './celestial'

export interface CelestialBodyProps {
	todo: Pick<Todo, 'id' | 'title' | 'starPoints' | 'starRole'>
	starRole?: StarRole
	starRoleGroupTitle?: string
	size?: number
	enableDithering?: boolean
	enableAtmosphereGlow?: boolean
	celestialClassOverride?: CelestialClass
	biomeOverride?: BiomePaletteId
	themeId?: StarPointsThemeId
	onBakeMetrics?: (metrics: PlanetBakeMetrics) => void
	className?: string
	slot?: string
}

export function CelestialBody({
	todo,
	starRole,
	starRoleGroupTitle,
	size = 32,
	enableDithering = true,
	enableAtmosphereGlow = false,
	celestialClassOverride,
	biomeOverride,
	themeId,
	onBakeMetrics,
	className = '',
	slot,
}: CelestialBodyProps) {
	const resolvedThemeId = themeId ?? getActiveStarPointsThemeId()
	const spec = generateProceduralPlanetSpec({
		todo,
		starRole,
		starRoleGroupTitle,
		celestialClassOverride,
		biomeOverride,
		themeId: resolvedThemeId,
	})

	const bakeResult = bakePlanetBitmap(spec, { enableDithering })

	const safeSize =
		typeof size === 'number' && Number.isFinite(size) && size > 0 ? size : 32
	const paintKey = `${bakeResult.metrics.cacheKey}:${enableAtmosphereGlow ? 1 : 0}`

	return (
		<div
			slot={slot}
			data-testid="planet-asset"
			data-todo-id={spec.todoId}
			data-celestial-points={spec.starPoints}
			data-celestial-class={spec.celestialClass}
			data-emissive-subtype={spec.emissiveSubType}
			data-biome-id={spec.biomeId}
			data-primary-color={spec.palette.highlight}
			data-star-theme={resolvedThemeId}
			data-cache-hit={String(bakeResult.metrics.cacheHit)}
			title={`${spec.title} (${spec.celestialClass} • ${spec.palette.label})`}
			className={`relative inline-flex shrink-0 items-center justify-center select-none ${className}`}
			style={{
				width: `${safeSize}px`,
				height: `${safeSize}px`,
			}}
		>
			<canvas
				width={PLANET_BITMAP_RESOLUTION}
				height={PLANET_BITMAP_RESOLUTION}
				className="h-full w-full"
				style={{ imageRendering: 'pixelated' }}
				ref={canvasElement => {
					if (!canvasElement) return
					if (canvasElement.dataset.lastPaintedKey !== paintKey) {
						canvasElement.dataset.lastPaintedKey = paintKey
						paintPlanetAssetCanvas({
							canvasElement,
							spec,
							bakedCanvas: bakeResult.canvas,
							enableAtmosphereGlow,
						})
					}
					if (
						onBakeMetrics &&
						canvasElement.dataset.lastBakeKey !== bakeResult.metrics.cacheKey
					) {
						canvasElement.dataset.lastBakeKey = bakeResult.metrics.cacheKey
						onBakeMetrics(bakeResult.metrics)
					}
				}}
			/>
		</div>
	)
}

export default CelestialBody

function paintPlanetAssetCanvas({
	canvasElement,
	spec,
	bakedCanvas,
	enableAtmosphereGlow,
}: {
	canvasElement: HTMLCanvasElement
	spec: ProceduralPlanetSpec
	bakedCanvas: HTMLCanvasElement | null
	enableAtmosphereGlow: boolean
}): void {
	const context = canvasElement.getContext('2d')
	if (!context) return

	context.clearRect(0, 0, PLANET_BITMAP_RESOLUTION, PLANET_BITMAP_RESOLUTION)

	if (
		enableAtmosphereGlow &&
		spec.celestialClass !== 'asteroid' &&
		spec.celestialClass !== 'dwarf_planet'
	) {
		const glowColor =
			spec.celestialClass === 'star' || spec.celestialClass === 'black_hole'
				? spec.palette.emissiveOrAtmos
				: spec.palette.highlight
		const glowBitmap = getAdditiveGlowBitmap(glowColor, 64)
		if (glowBitmap) {
			context.save()
			context.globalAlpha = 0.45
			context.globalCompositeOperation = 'lighter'
			context.drawImage(glowBitmap, 6, 6, 116, 116)
			context.restore()
		}
	}

	if (bakedCanvas) {
		context.save()
		context.imageSmoothingEnabled = false
		context.drawImage(
			bakedCanvas,
			0,
			0,
			PLANET_BITMAP_RESOLUTION,
			PLANET_BITMAP_RESOLUTION,
		)
		context.restore()
	}
}
