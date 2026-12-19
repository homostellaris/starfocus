'use client'

import React from 'react'
import { createSeededRandom } from './math'

const FAR_TILE_SIZE = 240
const NEAR_TILE_SIZE = 320
const STAR_COLORS = ['#cbd5e1', '#93c5fd', '#c4b5fd', '#fde68a', '#f9a8d4']

interface PixelStarRect {
	x: number
	y: number
	width: number
	height: number
	fill: string
	opacity: number
}

const FAR_STAR_TILE_DATA_URI = buildFarStarTileDataUri()
const NEAR_STAR_TILE_DATA_URI = buildNearStarTileDataUri()

export function PixelStarfieldBackdrop({
	parallaxUnits = 0,
	isDragging = false,
	slot,
}: {
	parallaxUnits?: number
	isDragging?: boolean
	slot?: string
}) {
	const safeUnits = Number.isFinite(parallaxUnits) ? parallaxUnits : 0
	const farShiftPixels = Math.round(-safeUnits * 40)
	const nearShiftPixels = Math.round(-safeUnits * 96)
	const transitionStyle = isDragging
		? 'none'
		: 'background-position 280ms cubic-bezier(0.22, 1, 0.36, 1)'

	return (
		<div
			slot={slot}
			data-testid="pixel-starfield-backdrop"
			data-parallax-units={safeUnits.toFixed(2)}
			aria-hidden="true"
			className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
		>
			<div
				className="absolute inset-0"
				style={{
					backgroundImage: FAR_STAR_TILE_DATA_URI,
					backgroundRepeat: 'repeat',
					backgroundSize: `${FAR_TILE_SIZE}px ${FAR_TILE_SIZE}px`,
					backgroundPosition: `${farShiftPixels}px 0px`,
					imageRendering: 'pixelated',
					transition: transitionStyle,
				}}
			/>
			<div
				className="absolute inset-0"
				style={{
					backgroundImage: NEAR_STAR_TILE_DATA_URI,
					backgroundRepeat: 'repeat',
					backgroundSize: `${NEAR_TILE_SIZE}px ${NEAR_TILE_SIZE}px`,
					backgroundPosition: `${nearShiftPixels}px 18px`,
					imageRendering: 'pixelated',
					transition: transitionStyle,
				}}
			/>
		</div>
	)
}

function buildFarStarTileDataUri(): string {
	const random = createSeededRandom(4099)
	const rects: PixelStarRect[] = []

	for (let index = 0; index < 26; index += 1) {
		const x = Math.floor(random() * (FAR_TILE_SIZE / 2)) * 2
		const y = Math.floor(random() * (FAR_TILE_SIZE / 2)) * 2
		const fill = STAR_COLORS[Math.floor(random() * STAR_COLORS.length)]
		const opacity = Number((0.12 + random() * 0.2).toFixed(2))
		rects.push({ x, y, width: 2, height: 2, fill, opacity })
	}

	return encodePixelSvgTile(FAR_TILE_SIZE, rects)
}

function buildNearStarTileDataUri(): string {
	const random = createSeededRandom(8191)
	const rects: PixelStarRect[] = []

	for (let index = 0; index < 7; index += 1) {
		const centerX = (4 + Math.floor(random() * (NEAR_TILE_SIZE / 2 - 8))) * 2
		const centerY = (4 + Math.floor(random() * (NEAR_TILE_SIZE / 2 - 8))) * 2
		const fill = STAR_COLORS[Math.floor(random() * STAR_COLORS.length)]
		const coreOpacity = Number((0.28 + random() * 0.18).toFixed(2))
		const armOpacity = Number((coreOpacity * 0.45).toFixed(2))

		rects.push(
			{
				x: centerX,
				y: centerY,
				width: 2,
				height: 2,
				fill: '#f8fafc',
				opacity: coreOpacity,
			},
			{
				x: centerX - 2,
				y: centerY,
				width: 2,
				height: 2,
				fill,
				opacity: armOpacity,
			},
			{
				x: centerX + 2,
				y: centerY,
				width: 2,
				height: 2,
				fill,
				opacity: armOpacity,
			},
			{
				x: centerX,
				y: centerY - 2,
				width: 2,
				height: 2,
				fill,
				opacity: armOpacity,
			},
			{
				x: centerX,
				y: centerY + 2,
				width: 2,
				height: 2,
				fill,
				opacity: armOpacity,
			},
		)
	}

	for (let index = 0; index < 10; index += 1) {
		const x = Math.floor(random() * (NEAR_TILE_SIZE / 2)) * 2
		const y = Math.floor(random() * (NEAR_TILE_SIZE / 2)) * 2
		const fill = STAR_COLORS[Math.floor(random() * STAR_COLORS.length)]
		rects.push({
			x,
			y,
			width: 2,
			height: 2,
			fill,
			opacity: Number((0.18 + random() * 0.16).toFixed(2)),
		})
	}

	return encodePixelSvgTile(NEAR_TILE_SIZE, rects)
}

function encodePixelSvgTile(tileSize: number, rects: PixelStarRect[]): string {
	const rectMarkup = rects
		.map(
			rect =>
				`<rect x="${rect.x}" y="${rect.y}" width="${rect.width}" height="${rect.height}" fill="${rect.fill}" fill-opacity="${rect.opacity}"/>`,
		)
		.join('')
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tileSize}" height="${tileSize}" shape-rendering="crispEdges">${rectMarkup}</svg>`
	return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}
