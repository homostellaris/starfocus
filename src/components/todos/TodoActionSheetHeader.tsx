'use client'

import React from 'react'
import PlanetAsset from '../visuals/PlanetCanvas'
import { cn } from '../common/cn'
import { StarRoleIcon } from '../common/StarRoleIcon'
import type { StarRole, Todo } from '../db'
import {
	getActiveStarPointsThemeId,
	getStarPointsTheme,
	snapToStarPointTier,
	StarPointsThemeId,
} from '../theme/starPointsThemes'

export interface TodoActionSheetHeaderProps {
	todo: Todo
	starRole?: StarRole
	themeId?: StarPointsThemeId
}

export function TodoActionSheetHeader({
	todo,
	starRole,
	themeId,
}: TodoActionSheetHeaderProps) {
	const resolvedThemeId = themeId ?? getActiveStarPointsThemeId()
	const theme = getStarPointsTheme(resolvedThemeId)
	const starPoints =
		typeof todo.starPoints === 'number' && Number.isFinite(todo.starPoints)
			? Math.max(0, Math.round(todo.starPoints))
			: 0

	const snappedTier = starPoints > 0 ? snapToStarPointTier(starPoints) : undefined

	const customPointColor = snappedTier
		? theme.starColors[snappedTier]
		: undefined

	return (
		<div
			data-testid="todo-action-sheet-header"
			className="flex items-center gap-2.5 w-full py-1 text-left select-none overflow-hidden"
		>
			<div className="shrink-0 flex items-center justify-center">
				<PlanetAsset
					size={36}
					todo={todo}
					starRole={starRole}
					themeId={resolvedThemeId}
					className="drop-shadow-md"
				/>
			</div>

			<span
				data-testid="todo-action-sheet-star-points"
				className={cn(
					'!font-mono shrink-0 min-w-[2ch] text-base font-semibold',
					!customPointColor && 'text-neutral-400',
				)}
				style={customPointColor ? { color: customPointColor } : undefined}
			>
				{starPoints}
			</span>

			<span
				data-testid="todo-action-sheet-title"
				className="text-base font-medium leading-snug text-neutral-100 flex-1 min-w-0 truncate"
			>
				{todo.title}
			</span>

			{starRole ? (
				<div className="shrink-0 ml-auto flex items-center justify-center">
					<StarRoleIcon
						data-testid="todo-action-sheet-star-role"
						starRole={starRole}
						className="text-base shrink-0 opacity-90"
						style={{
							margin: 0,
							marginInlineStart: 0,
							marginInlineEnd: 0,
						}}
					/>
				</div>
			) : null}
		</div>
	)
}

export default TodoActionSheetHeader
