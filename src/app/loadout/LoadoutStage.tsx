'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
	SHIP_SOCKET_MANIFESTS,
	SHOWCASE_TURNTABLE_STEP_COUNT,
	type ShipArchetypeId,
	quantizeShowcaseYawDegrees,
	renderRetroPixelStarshipShowcase,
	resolveShipLoadout,
} from '../renderer/ships'
import {
	DEFAULT_HERO_YAW_DEGREES,
	applySwipeYawDelta,
	normalizeYawDegrees,
} from '../home/journey/motion'
import {
	type StarPointsThemeId,
	getStarPointsTheme,
} from '../theme/starPointsThemes'

const HERO_SHOWCASE_WIDTH = 288
const HERO_SHOWCASE_HEIGHT = 208
const DRAG_DEGREES_PER_PIXEL = 0.65
const STEP_DEGREES = 360 / SHOWCASE_TURNTABLE_STEP_COUNT

export function LoadoutStage({
	archetypeId,
	themeId,
	className,
}: {
	archetypeId: ShipArchetypeId
	themeId: StarPointsThemeId
	className?: string
}) {
	const [yawDegrees, setYawDegrees] = useState(DEFAULT_HERO_YAW_DEGREES)
	const [isDragging, setIsDragging] = useState(false)
	const [thrusterFrame, setThrusterFrame] = useState(1)

	const canvasReference = useRef<HTMLCanvasElement | null>(null)
	const coastFrameReference = useRef<number>(0)
	const dragStateReference = useRef<{
		pointerIdentifier: number | null
		axisLock: 'pending' | 'horizontal' | 'vertical'
		startX: number
		startY: number
		startYaw: number
		lastX: number
		lastTime: number
		velocityDegreesPerMillisecond: number
		currentYaw: number
	}>({
		pointerIdentifier: null,
		axisLock: 'pending',
		startX: 0,
		startY: 0,
		startYaw: DEFAULT_HERO_YAW_DEGREES,
		lastX: 0,
		lastTime: 0,
		velocityDegreesPerMillisecond: 0,
		currentYaw: DEFAULT_HERO_YAW_DEGREES,
	})

	const theme = getStarPointsTheme(themeId)
	const shipManifest =
		SHIP_SOCKET_MANIFESTS[archetypeId] ??
		SHIP_SOCKET_MANIFESTS.interceptor_vanguard_mk1
	const resolvedLoadout = useMemo(
		() => resolveShipLoadout({ hullArchetype: archetypeId }, themeId),
		[archetypeId, themeId],
	)

	const quantizedYaw = quantizeShowcaseYawDegrees(yawDegrees)

	useEffect(() => {
		if (typeof window === 'undefined') {
			return
		}
		const intervalIdentifier = window.setInterval(() => {
			if (!document.hidden) {
				setThrusterFrame(previousFrame => (previousFrame + 1) % 3)
			}
		}, 150)
		return () => {
			window.clearInterval(intervalIdentifier)
		}
	}, [])

	useEffect(() => {
		return () => {
			if (coastFrameReference.current && typeof window !== 'undefined') {
				window.cancelAnimationFrame(coastFrameReference.current)
			}
		}
	}, [])

	const renderedFrame = useMemo(
		() =>
			renderRetroPixelStarshipShowcase(resolvedLoadout, {
				width: HERO_SHOWCASE_WIDTH,
				height: HERO_SHOWCASE_HEIGHT,
				yawDegrees: quantizedYaw,
				pitchDegrees: 34,
				thrusterFrame,
				thrusterActive: true,
				scale: 18.6,
			}),
		[quantizedYaw, resolvedLoadout, thrusterFrame],
	)

	useEffect(() => {
		const canvasElement = canvasReference.current
		if (!canvasElement) {
			return
		}
		const context = canvasElement.getContext('2d')
		if (!context) {
			return
		}
		context.clearRect(0, 0, renderedFrame.width, renderedFrame.height)
		const imageData = context.createImageData(
			renderedFrame.width,
			renderedFrame.height,
		)
		imageData.data.set(renderedFrame.rgba)
		context.putImageData(imageData, 0, 0)
	}, [renderedFrame])

	const stopInertialCoast = () => {
		if (coastFrameReference.current && typeof window !== 'undefined') {
			window.cancelAnimationFrame(coastFrameReference.current)
			coastFrameReference.current = 0
		}
	}

	const startInertialCoast = (
		initialYaw: number,
		initialVelocityDegreesPerMillisecond: number,
	) => {
		stopInertialCoast()
		if (
			typeof window === 'undefined' ||
			Math.abs(initialVelocityDegreesPerMillisecond) < 0.04
		) {
			setYawDegrees(quantizeShowcaseYawDegrees(initialYaw))
			return
		}

		let currentYaw = initialYaw
		let velocity = Math.max(
			-0.55,
			Math.min(0.55, initialVelocityDegreesPerMillisecond),
		)
		let previousTimestamp = performance.now()

		const stepCoast = (timestamp: number) => {
			const deltaMilliseconds = Math.min(34, Math.max(1, timestamp - previousTimestamp))
			previousTimestamp = timestamp
			currentYaw = normalizeYawDegrees(currentYaw + velocity * deltaMilliseconds)
			velocity *= Math.pow(0.9, deltaMilliseconds / 16)
			setYawDegrees(currentYaw)

			if (Math.abs(velocity) < 0.03) {
				coastFrameReference.current = 0
				setYawDegrees(quantizeShowcaseYawDegrees(currentYaw))
				return
			}
			coastFrameReference.current = window.requestAnimationFrame(stepCoast)
		}

		coastFrameReference.current = window.requestAnimationFrame(stepCoast)
	}

	const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
		if (!event.isPrimary) {
			return
		}
		if (event.pointerType === 'mouse' && event.button !== 0) {
			return
		}
		stopInertialCoast()
		const dragState = dragStateReference.current
		dragState.pointerIdentifier = event.pointerId
		dragState.axisLock = 'pending'
		dragState.startX = event.clientX
		dragState.startY = event.clientY
		dragState.startYaw = yawDegrees
		dragState.currentYaw = yawDegrees
		dragState.lastX = event.clientX
		dragState.lastTime = performance.now()
		dragState.velocityDegreesPerMillisecond = 0
		try {
			event.currentTarget.setPointerCapture(event.pointerId)
		} catch {}
	}

	const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
		const dragState = dragStateReference.current
		if (dragState.pointerIdentifier !== event.pointerId) {
			return
		}

		const deltaX = event.clientX - dragState.startX
		const deltaY = event.clientY - dragState.startY

		if (dragState.axisLock === 'pending') {
			if (Math.hypot(deltaX, deltaY) < 5) {
				return
			}
			if (Math.abs(deltaY) > Math.abs(deltaX) * 1.15) {
				dragState.axisLock = 'vertical'
				dragState.pointerIdentifier = null
				try {
					event.currentTarget.releasePointerCapture(event.pointerId)
				} catch {}
				return
			}
			dragState.axisLock = 'horizontal'
			setIsDragging(true)
		}

		if (dragState.axisLock !== 'horizontal') {
			return
		}

		const now = performance.now()
		const elapsedMilliseconds = Math.max(1, now - dragState.lastTime)
		const instantVelocity =
			(-(event.clientX - dragState.lastX) * DRAG_DEGREES_PER_PIXEL) /
			elapsedMilliseconds
		dragState.velocityDegreesPerMillisecond =
			dragState.velocityDegreesPerMillisecond * 0.45 + instantVelocity * 0.55
		dragState.lastX = event.clientX
		dragState.lastTime = now

		const nextYaw = applySwipeYawDelta(dragState.startYaw, deltaX)
		dragState.currentYaw = nextYaw
		setYawDegrees(nextYaw)
	}

	const handlePointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
		const dragState = dragStateReference.current
		if (dragState.pointerIdentifier !== event.pointerId) {
			return
		}
		dragState.pointerIdentifier = null
		const wasHorizontal = dragState.axisLock === 'horizontal'
		dragState.axisLock = 'pending'
		setIsDragging(false)

		if (wasHorizontal) {
			startInertialCoast(
				dragState.currentYaw,
				dragState.velocityDegreesPerMillisecond,
			)
		}
	}

	const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		if (event.key === 'ArrowLeft') {
			event.preventDefault()
			stopInertialCoast()
			setYawDegrees(previousYaw =>
				quantizeShowcaseYawDegrees(previousYaw + STEP_DEGREES),
			)
		} else if (event.key === 'ArrowRight') {
			event.preventDefault()
			stopInertialCoast()
			setYawDegrees(previousYaw =>
				quantizeShowcaseYawDegrees(previousYaw - STEP_DEGREES),
			)
		}
	}

	const formattedAngle = `${String(Math.round(quantizedYaw)).padStart(3, '0')}°`
	const tickOffsetPercent = ((yawDegrees % 360) / 360) * 100

	return (
		<section
			data-testid="loadout-live-preview"
			className={`relative flex w-full flex-col overflow-hidden border-b border-white/10 ${className ?? ''}`}
			style={{
				background: `radial-gradient(ellipse 68% 58% at 50% 46%, ${theme.starColors[5]}22 0%, ${theme.starColors[3]}10 42%, rgba(9, 11, 18, 0.72) 100%)`,
			}}
		>
			<div
				aria-hidden="true"
				className="pointer-events-none absolute inset-0 opacity-40"
				style={{
					backgroundImage:
						'linear-gradient(to right, rgba(148, 163, 184, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.08) 1px, transparent 1px)',
					backgroundSize: '40px 40px',
					maskImage:
						'radial-gradient(ellipse 75% 70% at 50% 48%, black 35%, transparent 100%)',
				}}
			/>

			<div
				role="slider"
				tabIndex={0}
				aria-label={`${shipManifest.name} 360 degree turntable preview`}
				aria-valuemin={0}
				aria-valuemax={345}
				aria-valuenow={Math.round(quantizedYaw)}
				aria-valuetext={formattedAngle}
				data-testid="loadout-hero-turntable"
				data-hull-archetype={archetypeId}
				data-yaw-degrees={Math.round(quantizedYaw)}
				data-dragging={String(isDragging)}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerEnd}
				onPointerCancel={handlePointerEnd}
				onKeyDown={handleKeyDown}
				className={`relative flex w-full flex-1 flex-col items-center justify-center px-4 pt-3 pb-3 outline-none touch-pan-y select-none ${
					isDragging ? 'cursor-grabbing' : 'cursor-grab'
				}`}
			>
				{/* Subtle perspective circular turntable ring */}
				<div
					aria-hidden="true"
					className="pointer-events-none absolute top-[45%] left-1/2 h-20 w-64 -translate-x-1/2 -translate-y-1/2 rounded-[50%] border border-white/[0.08] sm:h-28 sm:w-96"
					style={{
						background: `radial-gradient(ellipse at center, ${theme.starColors[3]}22 0%, transparent 72%)`,
						boxShadow: `0 0 42px ${theme.starColors[5]}18`,
					}}
				/>

				{/* High-detail 16-bit starship showcase canvas */}
				<div className="relative z-[2] flex min-h-0 w-full flex-1 items-center justify-center">
					<canvas
						ref={canvasReference}
						data-testid="loadout-hero-ship-canvas"
						width={HERO_SHOWCASE_WIDTH}
						height={HERO_SHOWCASE_HEIGHT}
						className="max-h-[240px] h-full w-auto max-w-full sm:max-h-[300px]"
						style={{
							imageRendering: 'pixelated',
							filter: 'drop-shadow(0 16px 24px rgba(4, 3, 14, 0.72))',
						}}
						aria-label={`${shipManifest.name} pixel art turntable`}
					/>
				</div>

				{/* Minimal turntable compass ticks */}
				<div className="relative z-[3] mt-1 flex w-full max-w-md shrink-0 flex-col items-center">
					<div className="relative h-2.5 w-44 overflow-hidden">
						<div
							aria-hidden="true"
							className="absolute inset-y-0 left-0 right-0 opacity-45"
							style={{
								backgroundImage:
									'repeating-linear-gradient(to right, rgba(226, 232, 240, 0.65) 0px, rgba(226, 232, 240, 0.65) 1px, transparent 1px, transparent 12px)',
								backgroundPosition: `${-tickOffsetPercent * 2.4}px 0px`,
								maskImage:
									'linear-gradient(to right, transparent, black 25%, black 75%, transparent)',
							}}
						/>
						<div
							aria-hidden="true"
							className="absolute top-0 left-1/2 h-2.5 w-0.5 -translate-x-1/2 rounded-full"
							style={{ backgroundColor: theme.starColors[3] }}
						/>
					</div>
				</div>

				{/* Ship name */}
				<div className="relative z-[3] mt-2 shrink-0 text-center">
					<h2 className="text-lg font-bold tracking-tight text-white sm:text-2xl">
						{shipManifest.name}
					</h2>
				</div>
			</div>
		</section>
	)
}
