import { forwardRef } from 'react'
import { cn } from './cn'

const Starship = forwardRef<HTMLImageElement, { className?: string }>(
	function Starship({ className }, ref) {
		return (
			<img
				alt="A starship from a birds-eye view"
				className={cn('starship absolute inset-0 h-full w-full', className)}
				src="/starship.png"
				ref={ref}
			/>
		)
	},
)

export default Starship
