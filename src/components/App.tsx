import '@ionic/react/css/structure.css'
import { IonApp, IonRouterOutlet, setupIonicReact } from '@ionic/react'
import { StatusBar, Style } from '@capacitor/status-bar'
import { IonReactRouter } from '@ionic/react-router'
import { Redirect, Route, Switch } from 'react-router-dom'
import Home from './pages/Home'
import Loadout from './pages/Loadout'
import Constellation from './pages/Constellation'
import Duplicates from './pages/Duplicates'
import ErrorBoundary from './ErrorBoundary'
import Test from './pages/Test'
import Workbench from './pages/Workbench'
import DevHub from './pages/DevHub'
import DevComponentsList from './pages/DevComponentsList'
import DevTheme from './pages/DevTheme'
import DevThemeBuilder from './pages/DevThemeBuilder'
import DevTransitions from './pages/DevTransitions'
import { db } from './db'
import { useEffect } from 'react'
import todoRepository from './todos/repository'
import { HelpProvider } from './common/HelpContext'
import { useLoadoutSync } from './starship/customization'
import { applyStarPointsThemeToDocument } from './theme/starPointsThemes'

const isCypressEnvironment =
	typeof window !== 'undefined' &&
	Boolean((window as Window & { Cypress?: unknown }).Cypress)

setupIonicReact({
	animated: !isCypressEnvironment,
})

window
	.matchMedia('(prefers-color-scheme: dark)')
	.addEventListener('change', async status => {
		try {
			await StatusBar.setStyle({
				style: status.matches ? Style.Dark : Style.Light,
			})
		} catch {}
	})

const App = () => {
	useLoadoutSync()

	useEffect(() => {
		window.db = db
		window.todoRepository = todoRepository
		applyStarPointsThemeToDocument()
		if (process.env.NODE_ENV === 'development') {
			void import('./dev/seedDevData').then(
				async ({
					clearLocalDatabase,
					isDevelopmentEnvironment,
					seedDevData,
				}) => {
					if (!isDevelopmentEnvironment()) return
					window.seedDevData = seedDevData
					window.clearLocalDatabase = clearLocalDatabase

					const searchParameters = new URLSearchParams(window.location.search)
					if (searchParameters.get('seedDevData') === '1') {
						await seedDevData()
						searchParameters.delete('seedDevData')
						const remainingSearch = searchParameters.toString()
						const cleanUrl = `${window.location.pathname}${remainingSearch ? `?${remainingSearch}` : ''}${window.location.hash}`
						window.history.replaceState({}, '', cleanUrl)
					}
				},
			)
		}
	}, [])
	return (
		<HelpProvider>
			<IonApp>
				<IonReactRouter>
					<IonRouterOutlet id="main">
						<ErrorBoundary>
							<Switch>
								<Route
									exact
									path="/"
								>
									<Redirect to="/home" />
								</Route>
								<Route
									path="/constellation"
									render={() => <Constellation />}
								/>
								<Route
									path="/home"
									render={() => <Home />}
								/>
								<Route
									path="/loadout"
									render={() => <Loadout />}
								/>
								<Route
									exact
									path="/shipyard"
								>
									<Redirect to="/loadout" />
								</Route>
								<Route
									path="/duplicates"
									render={() => <Duplicates />}
								/>
								<Route
									path="/test"
									render={() => <Test />}
								/>
								<Route
									exact
									path="/workbench"
								>
									<Redirect to="/dev/components/sync-status" />
								</Route>
								<Route
									exact
									path="/dev"
									render={() => <DevHub />}
								/>
								<Route
									exact
									path="/dev/components"
									render={() => <DevComponentsList />}
								/>
								<Route
									path="/dev/components/:component"
									render={() => <Workbench />}
								/>
								<Route
									exact
									path="/dev/theme"
									render={() => <DevTheme />}
								/>
								<Route
									exact
									path="/dev/themes/builder"
									render={() => <DevThemeBuilder />}
								/>
								<Route
									exact
									path="/dev/theme/builder"
								>
									<Redirect to="/dev/themes/builder" />
								</Route>
								<Route
									exact
									path="/dev/transitions"
									render={() => <DevTransitions />}
								/>
								<Route
									exact
									path="/dev/assets"
								>
									<Redirect to="/dev/components/celestial-body" />
								</Route>
								<Route
									render={params => {
										console.warn('Rendering fallback route', params)
										return <p>Fallback route</p>
									}}
								/>
							</Switch>
						</ErrorBoundary>
					</IonRouterOutlet>
				</IonReactRouter>
			</IonApp>
		</HelpProvider>
	)
}

export default App
