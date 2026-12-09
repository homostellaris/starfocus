import Nav from '../components/common/Nav'

export default function AccountDelete() {
	return (
		<div className="min-h-screen bg-[radial-gradient(circle_700px_at_50%_250px,#4453a9,#000000)]">
			<header>
				<h1 className="mb-12 pt-4 text-center font-display text-9xl font-bold uppercase text-white [font-palette:--redshift]">
					Account deletion
				</h1>
			</header>
			<main className="mx-auto max-w-prose space-y-4 pt-4 font-sans text-lg text-white">
				<p>
					Email{' '}
					<a
						className="text-blue-300 underline"
						href="mailto:mrdanielmetcalfe+starfocus@gmail.com"
					>
						mrdanielmetcalfe+starfocus@gmail.com
					</a>{' '}
					from the email of the account you wish to be deleted and it will be
					processed promptly.
				</p>
			</main>
			<footer>
				<Nav />
			</footer>
		</div>
	)
}
