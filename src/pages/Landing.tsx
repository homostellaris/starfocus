import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import posthog from 'posthog-js'
import Mood from '../components/mood'
import { MoodProvider } from '../components/mood/MoodContext'
import Nav from '../components/common/Nav'

export default function Landing() {
	const [isClient, setIsClient] = useState(false)

	useEffect(() => {
		setIsClient(true)
	}, [])

	return (
		<div className="flex min-h-dvh flex-col bg-[radial-gradient(circle_700px_at_50%_250px,#4453a9,#000000)]">
			<header className="mb-4 space-y-4 pt-4 text-center text-white lg:mb-12">
				<h1 className="font-display text-6xl font-bold uppercase [font-palette:--redshift] lg:text-9xl">
					<span className="cursor-crosshair">Starfocus</span>
				</h1>
				<h2 className="font-mono text-xl font-bold lg:text-4xl">
					Self-defined productivity
				</h2>
			</header>
			<main className="space-y-8 p-4 text-center font-mono font-bold text-white">
				<ol className="mx-auto flex max-w-[900px] flex-wrap justify-center gap-4">
					<li className="grow rounded border-2 border-blue-500 bg-blue-600/15 p-4 text-left font-display text-4xl text-white shadow-lg [font-palette:--blue]">
						Define
						<ul className="font-mono text-xl font-semibold">
							<li>Create star roles</li>
							<li>Assign star points</li>
						</ul>
					</li>
					<li className="grow rounded border-2 border-blue-500 bg-blue-600/15 p-4 text-left font-display text-4xl text-white shadow-lg [font-palette:--purple]">
						Focus
						<ul className="font-mono text-xl font-semibold">
							<li>Categorise</li>
							<li>Order</li>
							<li>Filter</li>
						</ul>
					</li>
					<li className="grow rounded border-2 border-blue-500 bg-blue-600/15 p-4 text-left font-display text-4xl text-white shadow-lg [font-palette:--red]">
						Execute
						<ul className="font-mono text-xl font-semibold">
							<li>Check-in</li>
							<li>Complete</li>
							<li>Earn star points</li>
						</ul>
					</li>
				</ol>
				<p className="mx-auto max-w-prose font-sans font-medium">
					Starfocus is not a todo list, it is a prioritisation engine which
					ensures you are always spending your time &amp; energy on the next
					most important thing.
				</p>
				<div className="space-y-4">
					<Link
						className="inline-block transform rounded border-2 border-violet-500 bg-violet-600/15 px-4 py-2 font-display text-3xl uppercase text-white shadow-lg shadow-violet-500/50 transition-all duration-200 ease-in-out [font-palette:--redshift] hover:scale-105 hover:bg-violet-700/20 active:bg-violet-800/30"
						to="/home"
						onClick={() =>
							posthog.capture('cta_clicked', { cta_name: 'try_it' })
						}
					>
						Try it
					</Link>
					<p className="font-light">Free, private, no signup</p>
				</div>
				<p className="mx-auto max-w-prose font-sans font-medium">
					The aim of Starfocus is to earn as many star points as possible. You
					set the objectives and the number of star points awarded for
					completing them because this is your life and your journey - no-one
					else can chart the course except you.
				</p>
				<div className="bottom-4 left-4 mx-auto block w-fit min-w-screen lg:absolute">
					{isClient && (
						<MoodProvider>
							<Mood />
						</MoodProvider>
					)}
				</div>
			</main>
			<footer className="mb-8 mt-auto">
				<Nav />
			</footer>
		</div>
	)
}
