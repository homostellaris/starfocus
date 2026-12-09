import { Redirect, useLocation } from 'react-router-dom'
import { MDXProvider } from '@mdx-js/react'
import Nav from '../components/common/Nav'
import { DocsSidebar } from './DocsSidebar'
import { useMDXComponents } from './mdx-components'
import { docPages, docRouteComponents } from './registry.generated'

export default function DocsRouter() {
	const location = useLocation()
	const normalizedPath = location.pathname.replace(/\/+$/, '')
	const mdxComponents = useMDXComponents({})

	if (normalizedPath === '/docs') {
		return <Redirect to="/docs/get-started/quickstart" />
	}

	const DocComponent = docRouteComponents[normalizedPath]

	return (
		<div className="min-h-screen bg-[radial-gradient(circle_700px_at_50%_250px,#4453a9,#000000)]">
			<div className="mx-auto max-w-7xl px-4 py-2">
				<header className="mb-6 flex items-center md:mb-12">
					<h1 className="ml-auto mr-auto text-center font-display text-5xl font-bold uppercase text-white [font-palette:--redshift] md:text-9xl">
						Documentation
					</h1>
				</header>
				<div className="flex flex-col gap-4 md:flex-row md:gap-8">
					<DocsSidebar pages={docPages} />

					<main className="min-w-0 flex-1 pb-16 font-sans text-lg text-white">
						<div className="prose prose-invert max-w-none">
							{DocComponent ? (
								<MDXProvider components={mdxComponents}>
									<DocComponent />
								</MDXProvider>
							) : (
								<p>Documentation page not found.</p>
							)}
						</div>
					</main>
				</div>
				<footer className="mt-auto pb-8">
					<Nav />
				</footer>
			</div>
		</div>
	)
}
