import {
	IonCard,
	IonCardContent,
	IonCardHeader,
	IonCardSubtitle,
	IonCardTitle,
	IonContent,
	IonIcon,
	IonPage,
	IonBadge,
	IonButton,
	IonList,
	IonItem,
	IonLabel,
} from '@ionic/react'
import {
	colorPaletteSharp,
	cubeSharp,
	arrowForwardSharp,
	syncSharp,
	bookOutline,
	sparklesSharp,
	flaskSharp,
	trashSharp,
	planetSharp,
	rocketSharp,
	layersOutline,
} from 'ionicons/icons'
import { useState } from 'react'
import { Header } from '../common/Header'
import type { SeedDevDataSummary } from '../dev/seedDevData'
import { PLANET_TRANSITION_MODES } from '../starship/motion'
import {
	STAR_POINTS_THEMES,
	STAR_POINT_TIERS,
} from '../theme/starPointsThemes'

export default function DevHub() {
	const isLocalDevSeederEnabled = process.env.NODE_ENV === 'development'
	const [isSeeding, setIsSeeding] = useState(false)
	const [seedStatusMessage, setSeedStatusMessage] = useState<string | null>(
		null,
	)

	const handleSeedDevData = async () => {
		if (process.env.NODE_ENV !== 'development') return
		setIsSeeding(true)
		try {
			const { seedDevData } = await import('../dev/seedDevData')
			const summary: SeedDevDataSummary = await seedDevData()
			setSeedStatusMessage(
				`Seeded ${summary.starRolesCount} star roles and ${summary.todosCount} todos (${summary.todayCount} for Today, ${summary.completedCount} completed).`,
			)
		} catch (error) {
			setSeedStatusMessage(
				error instanceof Error ? error.message : 'Failed to seed dev data.',
			)
		} finally {
			setIsSeeding(false)
		}
	}

	const handleClearLocalData = async () => {
		if (process.env.NODE_ENV !== 'development') return
		setIsSeeding(true)
		try {
			const { clearLocalDatabase } = await import('../dev/seedDevData')
			await clearLocalDatabase()
			setSeedStatusMessage('Cleared local todos, star roles, and order tables.')
		} catch (error) {
			setSeedStatusMessage(
				error instanceof Error ? error.message : 'Failed to clear local data.',
			)
		} finally {
			setIsSeeding(false)
		}
	}

	return (
		<IonPage id="main-content">
			<Header
				title="Developer Hub"
				backHref="/home"
				hideActions
			/>
			<IonContent>
				<div className="mx-auto max-w-4xl px-4 py-8">
					{/* Welcome Banner */}
					<IonCard className="m-0 mb-8 border border-neutral-800 bg-neutral-900/60 backdrop-blur">
						<IonCardContent className="p-6">
							<div className="flex flex-wrap items-center justify-between gap-4">
								<div>
									<div className="mb-2 flex items-center gap-2">
										<span className="font-display [font-palette:--redshift] text-2xl font-bold">
											StarFocus
										</span>
										<IonBadge color="primary">Dev Portal</IonBadge>
									</div>
									<h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
										Developer Tools & Design System
									</h1>
									<p className="mt-1 text-sm text-neutral-400">
										Explore and test isolated components, inspect design tokens,
										and review application architecture.
									</p>
								</div>
								<div className="flex flex-wrap items-center gap-2">
									<IonButton
										routerLink="/dev/transitions"
										color="tertiary"
										fill="solid"
										size="small"
									>
										<IonIcon
											slot="start"
											icon={layersOutline}
										/>
										Transitions
									</IonButton>
									<IonButton
										routerLink="/dev/components"
										color="primary"
										fill="solid"
										size="small"
									>
										<IonIcon
											slot="start"
											icon={cubeSharp}
										/>
										Workbench
									</IonButton>
									<IonButton
										routerLink="/dev/theme"
										color="medium"
										fill="outline"
										size="small"
									>
										<IonIcon
											slot="start"
											icon={colorPaletteSharp}
										/>
										Theme
									</IonButton>
								</div>
							</div>
						</IonCardContent>
					</IonCard>

					{/* Demo Data Seeder Card */}
					{isLocalDevSeederEnabled && (
						<IonCard className="m-0 mb-8 border border-neutral-800 bg-neutral-900/90">
							<IonCardHeader>
								<div className="mb-2 flex items-center justify-between">
									<div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
										<IonIcon
											icon={flaskSharp}
											className="text-xl"
										/>
									</div>
									<IonBadge color="success">Local IndexedDB</IonBadge>
								</div>
								<IonCardTitle className="text-lg font-bold text-white">
									Dev Data Seeder
								</IonCardTitle>
								<IonCardSubtitle className="text-xs text-neutral-400">
									Populate local Dexie with Star Roles, Wayfinder items, and
									Today picks
								</IonCardSubtitle>
							</IonCardHeader>
							<IonCardContent>
								<p className="mb-4 text-sm text-neutral-300">
									Seeds 5 ordered Star Roles across groups, unassigned tasks,
									Today picks, and completed items for local development and
									demos. Also callable via{' '}
									<code className="rounded bg-neutral-800 px-1.5 py-0.5 text-xs text-emerald-300">
										window.seedDevData()
									</code>{' '}
									or{' '}
									<code className="rounded bg-neutral-800 px-1.5 py-0.5 text-xs text-emerald-300">
										?seedDevData=1
									</code>
									.
								</p>
								<div className="flex flex-wrap items-center gap-2">
									<IonButton
										color="success"
										disabled={isSeeding}
										fill="solid"
										onClick={handleSeedDevData}
										size="small"
									>
										<IonIcon
											slot="start"
											icon={flaskSharp}
										/>
										Seed Dev Data
									</IonButton>
									<IonButton
										color="danger"
										disabled={isSeeding}
										fill="outline"
										onClick={handleClearLocalData}
										size="small"
									>
										<IonIcon
											slot="start"
											icon={trashSharp}
										/>
										Clear Local Data
									</IonButton>
									<IonButton
										color="primary"
										fill="clear"
										routerLink="/home"
										size="small"
									>
										Open Home
										<IonIcon
											slot="end"
											icon={arrowForwardSharp}
										/>
									</IonButton>
								</div>
								{seedStatusMessage && (
									<p
										className="mt-3 text-xs text-emerald-300"
										data-testid="seed-status-message"
									>
										{seedStatusMessage}
									</p>
								)}
							</IonCardContent>
						</IonCard>
					)}

					{/* Primary Feature Sections */}
					<div className="grid gap-6 md:grid-cols-2">
						{/* Component Library Card */}
						<IonCard className="m-0 flex flex-col justify-between border border-neutral-800 bg-neutral-900/90 transition hover:border-neutral-700">
							<div>
								<IonCardHeader>
									<div className="mb-3 flex items-center justify-between">
										<div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
											<IonIcon
												icon={cubeSharp}
												className="text-xl"
											/>
										</div>
										<IonBadge color="primary">14 Components</IonBadge>
									</div>
									<IonCardTitle className="text-lg font-bold text-white">
										Component Library
									</IonCardTitle>
									<IonCardSubtitle className="text-xs text-neutral-400">
										Interactive workbench & state simulator
									</IonCardSubtitle>
								</IonCardHeader>
								<IonCardContent>
									<p className="mb-4 text-sm text-neutral-300">
										Inspect and interact with StarFocus components in isolation.
										Test upload phases, network failures, procedural celestial
										bodies, starships, and responsive layouts with dedicated
										controls.
									</p>
									<div className="border-t border-neutral-800/80 pt-3">
										<IonList
											lines="none"
											className="bg-transparent space-y-1 p-0"
										>
											<IonItem
												routerLink="/dev/components/celestial-body"
												button
												detail={false}
												className="[--background:transparent] hover:[--background:rgba(255,255,255,0.05)] rounded-lg text-xs"
											>
												<IonIcon
													slot="start"
													icon={planetSharp}
													className="text-cyan-400 text-sm"
												/>
												<IonLabel className="text-xs text-neutral-300">
													Celestial Body
												</IonLabel>
												<IonIcon
													slot="end"
													icon={arrowForwardSharp}
													className="text-neutral-500 text-xs"
												/>
											</IonItem>
											<IonItem
												routerLink="/dev/components/starship"
												button
												detail={false}
												className="[--background:transparent] hover:[--background:rgba(255,255,255,0.05)] rounded-lg text-xs"
											>
												<IonIcon
													slot="start"
													icon={rocketSharp}
													className="text-amber-400 text-sm"
												/>
												<IonLabel className="text-xs text-neutral-300">
													Starship
												</IonLabel>
												<IonIcon
													slot="end"
													icon={arrowForwardSharp}
													className="text-neutral-500 text-xs"
												/>
											</IonItem>
											<IonItem
												routerLink="/dev/components/sync-icon"
												button
												detail={false}
												className="[--background:transparent] hover:[--background:rgba(255,255,255,0.05)] rounded-lg text-xs"
											>
												<IonIcon
													slot="start"
													icon={syncSharp}
													className="text-sky-400 text-sm"
												/>
												<IonLabel className="text-xs text-neutral-300">
													Momentum & Inertia Sync Icon
												</IonLabel>
												<IonIcon
													slot="end"
													icon={arrowForwardSharp}
													className="text-neutral-500 text-xs"
												/>
											</IonItem>
											<IonItem
												routerLink="/dev/components/sync-status"
												button
												detail={false}
												className="[--background:transparent] hover:[--background:rgba(255,255,255,0.05)] rounded-lg text-xs"
											>
												<IonIcon
													slot="start"
													icon={syncSharp}
													className="text-blue-400 text-sm"
												/>
												<IonLabel className="text-xs text-neutral-300">
													Unified Sync Status Popover
												</IonLabel>
												<IonIcon
													slot="end"
													icon={arrowForwardSharp}
													className="text-neutral-500 text-xs"
												/>
											</IonItem>
											<IonItem
												routerLink="/dev/components/starship-trajectory"
												button
												detail={false}
												className="[--background:transparent] hover:[--background:rgba(255,255,255,0.05)] rounded-lg text-xs"
											>
												<IonIcon
													slot="start"
													icon={cubeSharp}
													className="text-cyan-400 text-sm"
												/>
												<IonLabel className="text-xs text-neutral-300">
													Starship & Trajectory
												</IonLabel>
												<IonIcon
													slot="end"
													icon={arrowForwardSharp}
													className="text-neutral-500 text-xs"
												/>
											</IonItem>
											<IonItem
												routerLink="/dev/components/pulse-graph"
												button
												detail={false}
												className="[--background:transparent] hover:[--background:rgba(255,255,255,0.05)] rounded-lg text-xs"
											>
												<IonIcon
													slot="start"
													icon={sparklesSharp}
													className="text-rose-400 text-sm"
												/>
												<IonLabel className="text-xs text-neutral-300">
													Activity Pulse Graph
												</IonLabel>
												<IonIcon
													slot="end"
													icon={arrowForwardSharp}
													className="text-neutral-500 text-xs"
												/>
											</IonItem>
										</IonList>
									</div>
								</IonCardContent>
							</div>
							<div className="border-t border-neutral-800/80 p-4">
								<IonButton
									routerLink="/dev/components"
									expand="block"
									fill="outline"
									color="primary"
									size="small"
								>
									<span>View All Components</span>
									<IonIcon
										slot="end"
										icon={arrowForwardSharp}
									/>
								</IonButton>
							</div>
						</IonCard>

						{/* Theme & Design System Card */}
						<IonCard className="m-0 flex flex-col justify-between border border-neutral-800 bg-neutral-900/90 transition hover:border-neutral-700">
							<div>
								<IonCardHeader>
									<div className="mb-3 flex items-center justify-between">
										<div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-500/10 text-purple-400 border border-purple-500/20">
											<IonIcon
												icon={colorPaletteSharp}
												className="text-xl"
											/>
										</div>
										<IonBadge color="secondary">Design Tokens</IonBadge>
									</div>
									<IonCardTitle className="text-lg font-bold text-white">
										Theme & Tokens
									</IonCardTitle>
									<IonCardSubtitle className="text-xs text-neutral-400">
										Palettes, typography & space atmosphere
									</IonCardSubtitle>
								</IonCardHeader>
								<IonCardContent>
									<p className="mb-4 text-sm text-neutral-300">
										Browse the color hierarchy for Star Points progression,
										Ionic semantic states, custom font-palette variations, and
										cosmic display backgrounds.
									</p>
									{/* Color Preview Swatches */}
									<div className="mb-4 flex items-center gap-2 rounded-lg border border-neutral-800 bg-neutral-950 p-3">
										{STAR_POINT_TIERS.map(tier => {
											const hex = STAR_POINTS_THEMES.redshift.starColors[tier]
											return (
												<div
													key={tier}
													className="h-6 w-6 rounded-full"
													style={{ backgroundColor: hex }}
													title={`${tier} ${tier === 1 ? 'Point' : 'Points'} (${hex})`}
												/>
											)
										})}
									</div>
									<div className="space-y-1 text-xs text-neutral-400">
										<p>• Star Point Progression Colors (Fibonacci 1-13)</p>
										<p>• Honk Font Palettes (--redshift, --blue, --purple)</p>
										<p>
											• Ionic Semantic Palette (Primary, Secondary, Success)
										</p>
									</div>
								</IonCardContent>
							</div>
							<div className="border-t border-neutral-800/80 p-4">
								<IonButton
									routerLink="/dev/theme"
									expand="block"
									fill="outline"
									color="secondary"
									size="small"
								>
									<span>Explore Theme Showcase</span>
									<IonIcon
										slot="end"
										icon={arrowForwardSharp}
									/>
								</IonButton>
							</div>
						</IonCard>

						{/* Planet Transitions Study Card */}
						<IonCard className="m-0 flex flex-col justify-between border border-neutral-800 bg-neutral-900/90 transition hover:border-neutral-700 md:col-span-2">
							<div>
								<IonCardHeader>
									<div className="mb-3 flex items-center justify-between">
										<div className="flex h-10 w-10 items-center justify-center rounded-lg border border-fuchsia-500/20 bg-fuchsia-500/10 text-fuchsia-400">
											<IonIcon
												icon={layersOutline}
												className="text-xl"
											/>
										</div>
										<IonBadge color="tertiary">
											{PLANET_TRANSITION_MODES.length} Modes
										</IonBadge>
									</div>
									<IonCardTitle className="text-lg font-bold text-white">
										Planet-to-Planet Transitions
									</IonCardTitle>
									<IonCardSubtitle className="text-xs text-neutral-400">
										Interactive gutter choreography study
									</IonCardSubtitle>
								</IonCardHeader>
								<IonCardContent>
									<p className="mb-4 text-sm text-neutral-300">
										Compare Hohmann Transfer, Retro Micro-Warp, and Gravity
										Assist side-by-side inside the 56px Journey gutter with any
										starship and theme.
									</p>
								</IonCardContent>
							</div>
							<div className="border-t border-neutral-800/80 p-4">
								<IonButton
									routerLink="/dev/transitions"
									expand="block"
									fill="outline"
									color="tertiary"
									size="small"
								>
									<span>Open Transitions Study</span>
									<IonIcon
										slot="end"
										icon={arrowForwardSharp}
									/>
								</IonButton>
							</div>
						</IonCard>
					</div>

					{/* Quick Feedback Note */}
					<IonCard className="m-0 mt-8 border border-neutral-800 bg-neutral-950/60">
						<IonCardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs text-neutral-400">
							<div className="flex items-center gap-2">
								<IonIcon
									icon={bookOutline}
									className="text-base text-neutral-400 shrink-0"
								/>
								<span>
									Vercel Toolbar is active in development and preview
									environments for direct comments and feedback.
								</span>
							</div>
							<IonButton
								routerLink="/home"
								fill="clear"
								size="small"
								color="primary"
								className="m-0"
							>
								Back to App →
							</IonButton>
						</IonCardContent>
					</IonCard>
				</div>
			</IonContent>
		</IonPage>
	)
}
