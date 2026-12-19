import React, { forwardRef, useMemo } from 'react'
import ModularStarship from '../visuals/StarshipCanvas'
import type { ShipLoadoutConfig } from '../visuals/ships'
import { useStarPointsTheme } from '../theme/starPointsThemes'
import { useStarshipCustomization } from '../starship/customization'
import { cn } from './cn'

const Starship = forwardRef<
	HTMLDivElement,
	{
		className?: string
		size?: number
		rotationDegrees?: number
		turntableYawDegrees?: number
		turntablePitchDegrees?: number
		thrusterFrame?: number
		thrusterActive?: boolean
		loadout?: Partial<ShipLoadoutConfig>
		onDoubleClick?: React.MouseEventHandler<HTMLDivElement>
	}
>(function Starship(
	{
		className,
		size = 56,
		rotationDegrees = 0,
		turntableYawDegrees,
		turntablePitchDegrees,
		thrusterFrame = 0,
		thrusterActive = true,
		loadout,
		onDoubleClick,
	},
	ref,
) {
	const { themeId } = useStarPointsTheme()
	const { loadout: defaultLoadout } = useStarshipCustomization()
	const effectiveLoadout = useMemo(
		() => ({
			...defaultLoadout,
			...loadout,
		}),
		[defaultLoadout, loadout],
	)

	return (
		<div
			ref={ref}
			role="img"
			aria-label="A starship from a birds-eye view"
			className={cn(
				'starship inline-flex h-full w-full items-center justify-center',
				className,
			)}
		>
			<ModularStarship
				loadout={effectiveLoadout}
				themeId={themeId}
				size={size}
				rotationDegrees={rotationDegrees}
				turntableYawDegrees={turntableYawDegrees}
				turntablePitchDegrees={turntablePitchDegrees}
				thrusterFrame={thrusterFrame}
				thrusterActive={thrusterActive}
				onDoubleClick={onDoubleClick}
			/>
		</div>
	)
})

export default Starship
