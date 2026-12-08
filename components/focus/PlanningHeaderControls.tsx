import { IonBadge, IonButton, IonButtons, IonIcon } from '@ionic/react'
import { checkmarkSharp } from 'ionicons/icons'

export function PlanningHeaderControls({
	selectedForTodayCount = 0,
	onFinish,
}: {
	selectedForTodayCount?: number
	onFinish?: () => void
}) {
	const resolvedSelectedForTodayCount = normalizeCount(selectedForTodayCount)

	return (
		<div
			className="flex items-center gap-2 pr-2"
			data-no-swipe="true"
			data-testid="planning-mode-header-controls"
		>
			<IonBadge
				aria-live="polite"
				className="px-2 py-1 text-[11px] font-semibold whitespace-nowrap"
				color="warning"
				data-testid="planning-mode-tally"
			>
				{resolvedSelectedForTodayCount} selected
			</IonBadge>
			<IonButtons>
				<IonButton
					aria-label="Finish planning mode"
					color="warning"
					data-testid="finish-planning-mode"
					disabled={!onFinish}
					fill="outline"
					onClick={onFinish}
					size="small"
				>
					<IonIcon
						icon={checkmarkSharp}
						slot="start"
					/>
					Finish
				</IonButton>
			</IonButtons>
		</div>
	)
}

function normalizeCount(count: number): number {
	return Number.isFinite(count) && count > 0 ? Math.trunc(count) : 0
}
