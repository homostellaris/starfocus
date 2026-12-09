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

const IonicApp = lazy(() => import('./components/App'))

const isNotProduction =
	typeof process !== 'undefined' &&
	(process.env.NODE_ENV === 'development' ||
		process.env.VERCEL_ENV === 'preview')

const RootRoute = () =>
	Capacitor.isNativePlatform() ? <Redirect to="/home" /> : <Landing />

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
					<Suspense fallback={null}>
						<IonicApp />
					</Suspense>
				</Route>
			</Switch>
			<Analytics />
		</BrowserRouter>
	)
}
