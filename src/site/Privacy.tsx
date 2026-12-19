export default function Privacy() {
	return (
		<div className="min-h-screen bg-[radial-gradient(circle_700px_at_50%_250px,#4453a9,#000000)]">
			<header>
				<h1 className="mb-12 pt-4 text-center font-display text-9xl font-bold uppercase text-white [font-palette:--redshift]">
					Privacy
				</h1>
			</header>
			<main className="mx-auto max-w-prose space-y-4 pt-4 font-sans text-lg text-white">
				<p>We collect anonymised usage data such as page views.</p>
				<p>
					We store your data locally and sync it to Dexie Cloud servers if you
					opt-in to it.
				</p>
			</main>
		</div>
	)
}
