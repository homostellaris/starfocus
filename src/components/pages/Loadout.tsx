'use client'

import {
	IonButton,
	IonContent,
	IonFooter,
	IonPage,
	IonToolbar,
	useIonToast,
} from '@ionic/react'
import React, { useEffect, useRef, useState } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import ErrorBoundary from '../ErrorBoundary'
import ModularStarship from '../visuals/StarshipCanvas'
import PlanetAsset from '../visuals/PlanetCanvas'
import {
	SHIP_ARCHETYPE_IDS,
	SHIP_SOCKET_MANIFESTS,
} from '../visuals/ships'
import type { ShipArchetypeId } from '../visuals/ships'
import { Header } from '../common/Header'
import { PixelStarfieldBackdrop } from '../visuals/StarfieldBackdrop'
import { LoadoutStage } from '../starship/LoadoutStage'
import {
	CELESTIAL_SHOWCASE_TIERS,
	type LoadoutPickerTab,
	resolveInitialLoadoutTab,
	useStarshipCustomization,
} from '../starship/customization'
import {
	STAR_POINTS_THEME_IDS,
	STAR_POINT_TIERS,
	type StarPointsThemeId,
	getStarPointsTheme,
	useStarPointsTheme,
} from '../theme/starPointsThemes'

export function Loadout() {
	const history = useHistory()
	const location = useLocation()
	const [presentToast] = useIonToast()
	const { themeId: activeThemeId, setThemeId } = useStarPointsTheme()
	const { archetypeId: activeArchetypeId, setArchetypeId } =
		useStarshipCustomization()

	const [tabOverride, setTabOverride] = useState<{
		search: string
		tab: LoadoutPickerTab
	} | null>(null)
	const [draftThemeId, setDraftThemeId] = useState<StarPointsThemeId | null>(
		null,
	)
	const [draftShipId, setDraftShipId] = useState<ShipArchetypeId | null>(null)
	const carouselRef = useRef<HTMLDivElement | null>(null)

	const activeTab: LoadoutPickerTab =
		tabOverride?.search === location.search
			? tabOverride.tab
			: resolveInitialLoadoutTab(location.search)
	const setActiveTab = (nextTab: LoadoutPickerTab) => {
		setTabOverride({ search: location.search, tab: nextTab })
	}

	const selectedThemeId = draftThemeId ?? activeThemeId
	const selectedShipId = draftShipId ?? activeArchetypeId
	const previewTheme = getStarPointsTheme(selectedThemeId)
	const selectedShipManifest = SHIP_SOCKET_MANIFESTS[selectedShipId]
	const hasUnsavedChanges =
		selectedThemeId !== activeThemeId || selectedShipId !== activeArchetypeId

	useEffect(() => {
		const container = carouselRef.current
		if (!container) {
			return
		}
		const selectedButton = container.querySelector<HTMLElement>(
			'[data-selected="true"]',
		)
		if (
			selectedButton &&
			typeof selectedButton.scrollIntoView === 'function'
		) {
			selectedButton.scrollIntoView({
				behavior: 'smooth',
				inline: 'center',
				block: 'nearest',
			})
		}
	}, [activeTab, selectedShipId, selectedThemeId])

	const handleSave = () => {
		setThemeId(selectedThemeId)
		setArchetypeId(selectedShipId)
		setDraftThemeId(null)
		setDraftShipId(null)

		presentToast({
			message: `Saved ${selectedShipManifest?.name ?? 'Starship'} · ${previewTheme.name}`,
			duration: 1800,
			position: 'bottom',
			color: 'dark',
		})

		history.push('/home')
	}

	return (
		<IonPage
			id="loadout-page"
			data-testid="loadout-page"
			className="bg-[#09090d]"
		>
			<PixelStarfieldBackdrop />
			<Header
				title="Loadout"
				backHref="/home"
				hideActions
			/>

			<IonContent
				scrollY={false}
				className="relative z-[1] select-none [--background:transparent]"
			>
				<div className="flex h-full w-full flex-col overflow-hidden">
					<ErrorBoundary fallback={null}>
						<LoadoutStage
							archetypeId={selectedShipId}
							themeId={selectedThemeId}
							className="min-h-[220px] flex-1"
						/>
					</ErrorBoundary>

					<section
						data-testid="loadout-celestial-row"
						className="w-full shrink-0 border-b border-white/[0.08] bg-[#090b12]/80 px-4 py-3"
					>
						<div className="mx-auto grid max-w-xl grid-cols-6 gap-2">
							{CELESTIAL_SHOWCASE_TIERS.map(celestial => (
								<div
									key={celestial.tier}
									data-testid={`celestial-marquee-item-${celestial.tier}`}
									className="flex flex-col items-center gap-1"
								>
									<div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.06] bg-[#060911]">
										<ErrorBoundary fallback={null}>
											<PlanetAsset
												size={30}
												themeId={selectedThemeId}
												enableAtmosphereGlow={false}
												todo={{
													id: `loadout-tier-${celestial.tier}`,
													title: celestial.name,
													starPoints: celestial.tier,
												}}
											/>
										</ErrorBoundary>
									</div>
									<span
										className="font-mono text-[10px] font-semibold leading-none"
										style={{ color: previewTheme.starColors[celestial.tier] }}
									>
										{celestial.tier}
									</span>
								</div>
							))}
						</div>
					</section>

					<section
						data-testid="loadout-picker-dock"
						className="flex w-full shrink-0 flex-col gap-3 bg-[#090b12]/90 pt-3 pb-4"
					>
						<div className="flex justify-center px-4">
							<div
								role="tablist"
								aria-label="Loadout category"
								className="inline-flex rounded-full border border-white/10 bg-[#0d101b] p-0.5"
							>
								<button
									type="button"
									role="tab"
									aria-selected={activeTab === 'ship'}
									data-testid="loadout-picker-tab-ship"
									onClick={() => setActiveTab('ship')}
									className={`rounded-full px-5 py-1.5 font-mono text-xs font-semibold tracking-wider uppercase transition ${
										activeTab === 'ship'
											? 'bg-white text-neutral-950 shadow-sm'
											: 'bg-transparent text-neutral-400 hover:text-white'
									}`}
								>
									Starship
								</button>
								<button
									type="button"
									role="tab"
									aria-selected={activeTab === 'theme'}
									data-testid="loadout-picker-tab-theme"
									onClick={() => setActiveTab('theme')}
									className={`rounded-full px-5 py-1.5 font-mono text-xs font-semibold tracking-wider uppercase transition ${
										activeTab === 'theme'
											? 'bg-white text-neutral-950 shadow-sm'
											: 'bg-transparent text-neutral-400 hover:text-white'
									}`}
								>
									Theme
								</button>
							</div>
						</div>

						{/* Fixed height prevents layout shift when switching between ship and theme tabs. */}
						<div className="h-[112px] w-full">
							{activeTab === 'ship' ? (
								<div
									ref={carouselRef}
									data-testid="ship-card-carousel"
									className="no-scrollbar flex h-full w-full snap-x snap-mandatory items-center gap-2.5 overflow-x-auto px-4"
								>
									{SHIP_ARCHETYPE_IDS.map(shipIdentifier => {
										const shipDefinition = SHIP_SOCKET_MANIFESTS[shipIdentifier]
										const isSelected = selectedShipId === shipIdentifier

										return (
											<button
												key={shipIdentifier}
												type="button"
												data-testid={`ship-card-${shipIdentifier}`}
												data-selected={String(isSelected)}
												onClick={() => setDraftShipId(shipIdentifier)}
												className={`flex h-[104px] w-32 shrink-0 snap-center flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-center transition first:ml-auto last:mr-auto ${
													isSelected
														? 'border-white/80 bg-white/[0.1] shadow-lg'
														: 'border-white/[0.08] bg-[#0b0e16]/85 hover:border-white/25 hover:bg-white/[0.04]'
												}`}
											>
												<div className="flex h-14 w-14 shrink-0 items-center justify-center">
													<ErrorBoundary fallback={null}>
														<ModularStarship
															loadout={{ hullArchetype: shipIdentifier }}
															themeId={selectedThemeId}
															size={56}
															turntableYawDegrees={30}
															turntablePitchDegrees={34}
															thrusterFrame={1}
														/>
													</ErrorBoundary>
												</div>
												<span className="w-full text-[11px] font-semibold leading-tight text-white">
													{shipDefinition.name}
												</span>
											</button>
										)
									})}
								</div>
							) : (
								<div
									ref={carouselRef}
									data-testid="theme-card-carousel"
									className="no-scrollbar flex h-full w-full snap-x snap-mandatory items-center gap-2.5 overflow-x-auto px-4"
								>
									{STAR_POINTS_THEME_IDS.map(themeIdentifier => {
										const themeDefinition = getStarPointsTheme(themeIdentifier)
										const isSelected = selectedThemeId === themeIdentifier

										return (
											<button
												key={themeIdentifier}
												type="button"
												data-testid={`theme-card-${themeIdentifier}`}
												data-selected={String(isSelected)}
												onClick={() => setDraftThemeId(themeIdentifier)}
												className={`flex h-[104px] w-44 shrink-0 snap-center flex-col items-center justify-center gap-3 rounded-xl border px-3 py-2 text-center transition first:ml-auto last:mr-auto ${
													isSelected
														? 'border-white/80 bg-white/[0.1] shadow-lg'
														: 'border-white/[0.08] bg-[#0b0e16]/85 hover:border-white/25 hover:bg-white/[0.04]'
												}`}
											>
												<span className="line-clamp-1 w-full text-xs font-semibold text-white">
													{themeDefinition.name}
												</span>
												<div className="flex items-center gap-1.5">
													{STAR_POINT_TIERS.map(starTier => (
														<span
															key={starTier}
															className="h-4 w-4 rounded-sm border border-white/15"
															style={{
																backgroundColor:
																	themeDefinition.starColors[starTier],
															}}
														/>
													))}
												</div>
											</button>
										)
									})}
								</div>
							)}
						</div>
					</section>
				</div>
			</IonContent>

			<IonFooter className="ion-no-border border-t border-white/10 bg-[#090b12]">
				<IonToolbar className="[--background:#090b12] px-4 py-1">
					<div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3">
						<IonButton
							routerLink="/home"
							routerDirection="back"
							fill="clear"
							color="medium"
							size="small"
						>
							Cancel
						</IonButton>

						<IonButton
							data-testid="loadout-save-button"
							color="light"
							size="small"
							onClick={handleSave}
							className="font-semibold"
						>
							{hasUnsavedChanges ? 'Save Changes' : 'Done'}
						</IonButton>
					</div>
				</IonToolbar>
			</IonFooter>
		</IonPage>
	)
}

export default Loadout
