import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Redirect, Route, Switch } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { Analytics } from '@vercel/analytics/react'
import { mountVercelToolbar } from '@vercel/toolbar'
import Landing from './pages/Landing'
import Privacy from './pages/Privacy'
import AccountDelete from './pages/AccountDelete'
import OpenGraph from './pages/OpenGraph'
import DocsRouter from './docs/DocsRouter'
import ErrorBoundary from './components/ErrorBoundary'
import { readEnvironment } from './readEnvironment'

const IonicApp = lazy(() => import('./components/App'))

const isNotProduction =
	readEnvironment(
		() =>
			process.env.NODE_ENV === 'development' ||
			process.env.PUBLIC_VERCEL_ENV === 'preview',
	) ?? false

const RootRoute = () =>
	Capacitor.isNativePlatform() ? <Redirect to="/home" /> : <Landing />

function AppLoadFailure() {
	return (
		<p className="mx-auto my-4 text-xl text-center max-w-prose">
			Starfocus failed to load. Please refresh the page, and if the problem
			continues let us know.
		</p>
	)
}

export default function App() {
	useEffect(() => {
		if (!isNotProduction) return
		return mountVercelToolbar()
	}, [])

	return (
		<BrowserRouter>
			<Switch>
				<Route
					exact
					path="/"
					component={RootRoute}
				/>
				<Route
					path="/docs"
					component={DocsRouter}
				/>
				<Route
					exact
					path="/privacy"
					component={Privacy}
				/>
				<Route
					exact
					path="/account/delete"
					component={AccountDelete}
				/>
				<Route
					exact
					path="/open-graph"
					component={OpenGraph}
				/>
				<Route>
					<ErrorBoundary fallback={<AppLoadFailure />}>
						<Suspense fallback={null}>
							<IonicApp />
						</Suspense>
					</ErrorBoundary>
				</Route>
			</Switch>
			<Analytics />
		</BrowserRouter>
	)
}
