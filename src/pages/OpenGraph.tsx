import Starship from '../components/common/Starship'

export default function OpenGraph() {
	return (
		<div className="flex h-[630px] w-[1200px] flex-col items-center justify-center gap-8 bg-[radial-gradient(circle_700px_at_50%_250px,#4453a9,#000000)]">
			<div className="space-y-4">
				<h1 className="font-display text-6xl font-bold uppercase [font-palette:--redshift] lg:text-9xl">
					Starfocus
				</h1>
				<h2 className="text-center font-mono text-xl font-bold text-white lg:text-4xl">
					Self-defined productivity
				</h2>
			</div>
			<div className="relative h-[56px] w-[56px] shrink-0">
				<Starship className="rotate-90" />
			</div>
		</div>
	)
}
