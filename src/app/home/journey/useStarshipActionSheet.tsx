'use client'

import {
	type ActionSheetButton,
	type ActionSheetOptions,
	useIonActionSheet,
} from '@ionic/react'
import type { HookOverlayOptions } from '@ionic/react/dist/types/hooks/HookOverlayOptions'
import {
	colorPaletteSharp,
	gameControllerSharp,
	rocketSharp,
} from 'ionicons/icons'
import React, { useEffect, useRef } from 'react'
import { type Root, createRoot } from 'react-dom/client'
import { useHistory } from 'react-router-dom'
import ErrorBoundary from '../../ErrorBoundary'
import StarshipCanvas from '../../renderer/StarshipCanvas'
import { SHIP_SOCKET_MANIFESTS, type ShipArchetypeId } from '../../renderer/ships'
import {
	STAR_POINT_TIERS,
	type StarPointsThemeId,
	getActiveStarPointsThemeId,
	getStarPointsTheme,
	useStarPointsTheme,
} from '../../theme/starPointsThemes'
import { useStarshipCustomization } from '../../loadout/customization'

export function buildStarshipActionSheetButtons({
	onChangeShip,
	onChangeTheme,
	onLaunchArcade,
}: {
	onChangeShip: () => void
	onChangeTheme: () => void
	onLaunchArcade?: () => void
}): ActionSheetButton[] {
	const buttons: ActionSheetButton[] = [
		{
			icon: rocketSharp,
			text: 'Change starship',
			data: { action: 'change-starship' },
			handler: onChangeShip,
		},
		{
			icon: colorPaletteSharp,
			text: 'Change theme',
			data: { action: 'change-theme' },
			handler: onChangeTheme,
		},
	]

	if (onLaunchArcade) {
		buttons.push({
			icon: gameControllerSharp,
			text: 'Launch arcade mode',
			data: { action: 'launch-arcade' },
			handler: onLaunchArcade,
		})
	}

	buttons.push({
		text: 'Cancel',
		role: 'cancel',
		data: { action: 'cancel' },
	})

	return buttons
}

export function useStarshipActionSheet() {
	const history = useHistory()
	const { themeId } = useStarPointsTheme()
	const { archetypeId } = useStarshipCustomization()
	const [presentActionSheet, dismissActionSheet] = useIonActionSheet()
	const activeHeaderRootRef = useRef<Root | null>(null)

	useEffect(() => {
		return () => {
			const rootToUnmount = activeHeaderRootRef.current
			activeHeaderRootRef.current = null
			if (rootToUnmount) {
				// Defer unmount so React does not warn about synchronously unmounting a nested root during commit.
				queueMicrotask(() => rootToUnmount.unmount())
			}
		}
	}, [])

	return [
		(options?: {
			onLaunchArcade?: () => void
			sheetOptions?: ActionSheetOptions & HookOverlayOptions
		}) => {
			if (activeHeaderRootRef.current) {
				activeHeaderRootRef.current.unmount()
				activeHeaderRootRef.current = null
			}

			const shipName =
				SHIP_SOCKET_MANIFESTS[archetypeId]?.name ?? 'Starship'
			let headerRoot: Root | null = null

			const mountRichHeader = (actionSheetElement: Element | null) => {
				if (!actionSheetElement || headerRoot) return
				const titleElement =
					actionSheetElement.querySelector('.action-sheet-title')
				if (!titleElement) return
				titleElement.textContent = ''
				headerRoot = createRoot(titleElement)
				activeHeaderRootRef.current = headerRoot
				headerRoot.render(
					<ErrorBoundary fallback={<span>{shipName}</span>}>
						{createStarshipActionSheetHeaderElement({
							archetypeId,
							themeId,
						})}
					</ErrorBoundary>,
				)
			}

			const buttons = buildStarshipActionSheetButtons({
				onChangeShip: () => history?.push('/loadout?focus=ship'),
				onChangeTheme: () => history?.push('/loadout?focus=theme'),
				onLaunchArcade: options?.onLaunchArcade,
			})

			presentActionSheet({
				...options?.sheetOptions,
				buttons: [...buttons, ...(options?.sheetOptions?.buttons ?? [])],
				header: shipName,
				cssClass: `todo-rich-action-sheet starship-rich-action-sheet ${options?.sheetOptions?.cssClass ?? ''}`.trim(),
				id: 'starship-action-sheet',
				onWillPresent: event => {
					mountRichHeader(
						event.target instanceof Element ? event.target : null,
					)
					options?.sheetOptions?.onWillPresent?.(event)
				},
				onDidPresent: event => {
					mountRichHeader(
						event.target instanceof Element ? event.target : null,
					)
					options?.sheetOptions?.onDidPresent?.(event)
				},
				onDidDismiss: event => {
					if (headerRoot) {
						headerRoot.unmount()
						if (activeHeaderRootRef.current === headerRoot) {
							activeHeaderRootRef.current = null
						}
						headerRoot = null
					}
					options?.sheetOptions?.onDidDismiss?.(event)
				},
			})
		},
		dismissActionSheet,
	] as const
}

export function createStarshipActionSheetHeaderElement({
	archetypeId,
	themeId,
}: {
	archetypeId: ShipArchetypeId
	themeId?: StarPointsThemeId
}) {
	const resolvedThemeId = themeId ?? getActiveStarPointsThemeId()
	const theme = getStarPointsTheme(resolvedThemeId)
	const shipManifest =
		SHIP_SOCKET_MANIFESTS[archetypeId] ??
		SHIP_SOCKET_MANIFESTS.interceptor_vanguard_mk1

	return (
		<div
			data-testid="starship-action-sheet-header"
			className="flex w-full items-center gap-2.5 overflow-hidden py-1 text-left select-none"
		>
			<div className="flex shrink-0 items-center justify-center">
				<StarshipCanvas
					loadout={{ hullArchetype: shipManifest.hull_id }}
					themeId={resolvedThemeId}
					size={40}
					turntableYawDegrees={330}
					turntablePitchDegrees={34}
					thrusterFrame={1}
				/>
			</div>

			<div className="min-w-0 flex-1">
				<div
					data-testid="starship-action-sheet-ship-name"
					className="truncate text-base leading-snug font-medium text-neutral-100"
				>
					{shipManifest.name}
				</div>
				<div
					data-testid="starship-action-sheet-theme-name"
					className="truncate text-xs text-neutral-400"
				>
					{theme.name}
				</div>
			</div>

			<div
				data-testid="starship-action-sheet-theme-swatches"
				className="ml-auto flex shrink-0 items-center gap-1"
				aria-label={`${theme.name} palette`}
			>
				{STAR_POINT_TIERS.map(tier => (
					<span
						key={tier}
						className="h-3 w-3 rounded-[3px] border border-white/15"
						style={{ backgroundColor: theme.starColors[tier] }}
					/>
				))}
			</div>
		</div>
	)
}
