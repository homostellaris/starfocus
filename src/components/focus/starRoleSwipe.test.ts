import { expect, test } from 'bun:test'
import type { StarRole, StarRoleGroup } from '../db'
import {
	buildOrderedStarRoleTargets,
	calculateStarRoleTransitionFrame,
	calculateSwipeProgress,
	classifySwipeAxis,
	resolveAdjacentTarget,
	resolveCurrentTargetIndex,
	resolveHomeHeaderTitle,
	resolveStarRoleEyebrowLabel,
	resolveTargetActiveStarRoles,
	shouldCommitSwipe,
} from './starRoleSwipe'

const sampleRoles: StarRole[] = [
	{
		id: 'role-partner',
		title: 'Partner',
		description: 'Build shared adventures together',
		icon: { type: 'ionicon', name: 'heartSharp' },
	},
	{
		id: 'role-father',
		title: 'Father',
		description: 'Be present and playful',
		icon: { type: 'ionicon', name: 'maleSharp' },
	},
	{
		id: 'role-engineer',
		title: 'Engineer',
		icon: { type: 'ionicon', name: 'rocketSharp' },
	},
]

test('buildOrderedStarRoleTargets starts on Today, steps through No star role and ordered Star Roles, and ends on All', () => {
	const targets = buildOrderedStarRoleTargets(sampleRoles, [
		{ starRoleId: 'role-father', order: 0 },
		{ starRoleId: 'role-engineer', order: 1 },
		{ starRoleId: 'role-partner', order: 2 },
	])

	expect(targets.map(target => target.title)).toEqual([
		'Today',
		'No star role',
		'Father',
		'Engineer',
		'Partner',
		'All',
	])
	expect(targets[0]).toEqual({
		kind: 'today',
		id: 'today',
		title: 'Today',
	})
	expect(targets[1]).toEqual({
		kind: 'no-star-role',
		id: '',
		title: 'No star role',
	})
	expect(targets[2].kind).toBe('role')
	expect(targets[2].id).toBe('role-father')
	expect(targets[5]).toEqual({
		kind: 'all',
		id: null,
		title: 'All',
	})
})

test('resolveCurrentTargetIndex returns 0 for Today, last index for All, 1 for No star role, and matching index for a focused role', () => {
	const targets = buildOrderedStarRoleTargets(sampleRoles, [
		{ starRoleId: 'role-father', order: 0 },
		{ starRoleId: 'role-partner', order: 1 },
	])

	expect(resolveCurrentTargetIndex(targets, ['today'], false)).toBe(0)
	expect(resolveCurrentTargetIndex(targets, [''], false)).toBe(1)
	expect(resolveCurrentTargetIndex(targets, ['role-partner'], false)).toBe(3)
	expect(
		resolveCurrentTargetIndex(
			targets,
			['role-father', 'role-partner', 'role-engineer', ''],
			true,
		),
	).toBe(5)
})

test('resolveAdjacentTarget steps forward and backward with circular wrapping across Today, No star role, roles, and All', () => {
	const targets = buildOrderedStarRoleTargets(sampleRoles, [
		{ starRoleId: 'role-father', order: 0 },
		{ starRoleId: 'role-partner', order: 1 },
		{ starRoleId: 'role-engineer', order: 2 },
	])

	expect(resolveAdjacentTarget(targets, 0, 'next')?.target.title).toBe(
		'No star role',
	)
	expect(resolveAdjacentTarget(targets, 1, 'next')?.target.title).toBe('Father')
	expect(resolveAdjacentTarget(targets, 4, 'next')?.target.title).toBe('All')
	expect(resolveAdjacentTarget(targets, 5, 'next')?.target.title).toBe('Today')
	expect(resolveAdjacentTarget(targets, 0, 'previous')?.target.title).toBe(
		'All',
	)
	expect(resolveAdjacentTarget(targets, 5, 'previous')?.target.title).toBe(
		'Engineer',
	)
	expect(resolveAdjacentTarget(targets, 2, 'previous')?.target.title).toBe(
		'No star role',
	)
	expect(resolveAdjacentTarget(targets, 1, 'previous')?.target.title).toBe(
		'Today',
	)
})

test('resolveTargetActiveStarRoles returns today sentinel for Today, all role identifiers plus unassigned for All, empty string for No star role, and single identifier for a role', () => {
	const targets = buildOrderedStarRoleTargets(sampleRoles, [])

	expect(resolveTargetActiveStarRoles(targets[0], sampleRoles)).toEqual([
		'today',
	])
	expect(resolveTargetActiveStarRoles(targets[1], sampleRoles)).toEqual([''])
	expect(resolveTargetActiveStarRoles(targets[3], sampleRoles)).toEqual([
		'role-father',
	])
	expect(resolveTargetActiveStarRoles(targets[5], sampleRoles)).toEqual([
		'role-partner',
		'role-father',
		'role-engineer',
		'',
	])
})

test('buildOrderedStarRoleTargets iterates Today, No star role, individual star roles, and All, skipping star role groups', () => {
	const groupedRoles: StarRole[] = [
		{
			id: 'role-father',
			title: 'Father',
			starRoleGroupId: 'group-family',
			icon: { type: 'ionicon', name: 'maleSharp' },
		},
		{
			id: 'role-partner',
			title: 'Partner',
			starRoleGroupId: 'group-family',
			icon: { type: 'ionicon', name: 'heartSharp' },
		},
		{
			id: 'role-engineer',
			title: 'Engineer',
			starRoleGroupId: 'group-craft',
			icon: { type: 'ionicon', name: 'rocketSharp' },
		},
	]

	const targets = buildOrderedStarRoleTargets(groupedRoles, [
		{ starRoleId: 'role-father', order: 0 },
		{ starRoleId: 'role-partner', order: 1 },
		{ starRoleId: 'role-engineer', order: 2 },
	])

	expect(targets.map(target => target.title)).toEqual([
		'Today',
		'No star role',
		'Father',
		'Partner',
		'Engineer',
		'All',
	])
	expect(
		targets.every(
			target =>
				target.kind === 'today' ||
				target.kind === 'all' ||
				target.kind === 'no-star-role' ||
				target.kind === 'role',
		),
	).toBe(true)
})

test('resolveStarRoleEyebrowLabel returns View for Today, All, and No star role, group title for grouped roles, and Star Role for ungrouped roles', () => {
	const starRoleGroups: StarRoleGroup[] = [
		{ id: 'group-family', title: 'Family' },
		{ id: 'group-craft', title: 'Craft' },
	]
	const roles: StarRole[] = [
		{
			id: 'role-father',
			title: 'Father',
			starRoleGroupId: 'group-family',
			icon: { type: 'ionicon', name: 'maleSharp' },
		},
		{
			id: 'role-explorer',
			title: 'Explorer',
			icon: { type: 'ionicon', name: 'compassSharp' },
		},
	]
	const targets = buildOrderedStarRoleTargets(
		roles,
		[
			{ starRoleId: 'role-father', order: 0 },
			{ starRoleId: 'role-explorer', order: 1 },
		],
		starRoleGroups,
	)

	expect(resolveStarRoleEyebrowLabel(targets[0], starRoleGroups)).toBe('View')
	expect(resolveStarRoleEyebrowLabel(targets[1], starRoleGroups)).toBe('View')
	expect(resolveStarRoleEyebrowLabel(targets[2], starRoleGroups)).toBe('Family')
	expect(resolveStarRoleEyebrowLabel(targets[2])).toBe('Family')
	expect(resolveStarRoleEyebrowLabel(targets[3], starRoleGroups)).toBe(
		'Star Role',
	)
	expect(resolveStarRoleEyebrowLabel(targets[4], starRoleGroups)).toBe('View')
})

test('resolveHomeHeaderTitle returns Today, All, No star role, or current star role title', () => {
	const targets = buildOrderedStarRoleTargets(sampleRoles, [
		{ starRoleId: 'role-father', order: 0 },
		{ starRoleId: 'role-partner', order: 1 },
		{ starRoleId: 'role-engineer', order: 2 },
	])

	expect(resolveHomeHeaderTitle(targets, ['today'], false)).toBe('Today')
	expect(
		resolveHomeHeaderTitle(
			targets,
			['role-father', 'role-partner', 'role-engineer', ''],
			true,
		),
	).toBe('All')
	expect(resolveHomeHeaderTitle(targets, [''], false)).toBe('No star role')
	expect(resolveHomeHeaderTitle(targets, ['role-partner'], false)).toBe(
		'Partner',
	)
	expect(
		resolveHomeHeaderTitle(targets, ['role-father', 'role-partner'], false),
	).toBe('Home')
	expect(resolveHomeHeaderTitle(targets, ['missing-role'], false)).toBe('Home')
})

test('classifySwipeAxis identifies horizontal swipes, vertical scrolls, and pending dead zone', () => {
	expect(classifySwipeAxis(4, 3, 10)).toBe('pending')
	expect(classifySwipeAxis(-28, 6, 10)).toBe('horizontal')
	expect(classifySwipeAxis(32, -8, 10)).toBe('horizontal')
	expect(classifySwipeAxis(5, 24, 10)).toBe('vertical')
})

test('calculateSwipeProgress maps horizontal delta to direction and clamped progress', () => {
	expect(calculateSwipeProgress(-90, 180)).toEqual({
		direction: 'next',
		progress: 0.5,
	})
	expect(calculateSwipeProgress(135, 180)).toEqual({
		direction: 'previous',
		progress: 0.75,
	})
	expect(calculateSwipeProgress(-400, 180)).toEqual({
		direction: 'next',
		progress: 1,
	})
})

test('shouldCommitSwipe commits when drag passes threshold or on a fast directional flick', () => {
	expect(shouldCommitSwipe(0.5, -0.05, 'next', -90)).toBe(true)
	expect(shouldCommitSwipe(0.2, -0.6, 'next', -40)).toBe(true)
	expect(shouldCommitSwipe(0.2, 0.55, 'previous', 36)).toBe(true)
})

test('calculateStarRoleTransitionFrame keeps outgoing centered at 0 and blasts incoming into center at 1', () => {
	const startFrame = calculateStarRoleTransitionFrame(0, 'next', 400)
	expect(startFrame.backdropOpacity).toBe(0)
	expect(startFrame.outgoing.translateXPixels).toBe(0)
	expect(startFrame.outgoing.opacity).toBe(1)
	expect(startFrame.incoming.opacity).toBe(0)

	const earlyFrame = calculateStarRoleTransitionFrame(0.1, 'next', 400)
	expect(earlyFrame.backdropOpacity).toBeGreaterThan(0.35)
	expect(earlyFrame.outgoing.translateXPixels).toBeLessThan(0)
	expect(earlyFrame.incoming.translateXPixels).toBeGreaterThan(0)
	expect(earlyFrame.incoming.opacity).toBeGreaterThan(0.35)

	const midFrame = calculateStarRoleTransitionFrame(0.55, 'next', 400)
	expect(midFrame.incoming.translateXPixels).toBeLessThan(
		earlyFrame.incoming.translateXPixels,
	)
	expect(midFrame.incoming.translateXPixels).toBeGreaterThan(0)

	const endFrame = calculateStarRoleTransitionFrame(1, 'next', 400)
	expect(endFrame.backdropOpacity).toBeGreaterThan(0.75)
	expect(endFrame.outgoing.opacity).toBe(0)
	expect(endFrame.incoming.translateXPixels).toBe(0)
	expect(endFrame.incoming.scale).toBe(1)
	expect(endFrame.incoming.opacity).toBe(1)
})

test('calculateStarRoleTransitionFrame mirrors travel direction for previous swipes and accelerates toward the end', () => {
	const earlyPrevious = calculateStarRoleTransitionFrame(0.2, 'previous', 400)
	const midPrevious = calculateStarRoleTransitionFrame(0.55, 'previous', 400)
	const latePrevious = calculateStarRoleTransitionFrame(0.9, 'previous', 400)

	expect(earlyPrevious.outgoing.translateXPixels).toBeGreaterThan(0)
	expect(earlyPrevious.incoming.translateXPixels).toBeLessThan(0)
	expect(midPrevious.incoming.translateXPixels).toBeGreaterThan(
		earlyPrevious.incoming.translateXPixels,
	)
	expect(latePrevious.incoming.translateXPixels).toBeGreaterThan(
		midPrevious.incoming.translateXPixels,
	)
	expect(latePrevious.incoming.streakLengthPixels).toBeGreaterThan(
		earlyPrevious.incoming.streakLengthPixels,
	)
})

test('buildOrderedStarRoleTargets returns Today and All when there are no star roles, and resolveAdjacentTarget returns null for a single-element target array', () => {
	const targets = buildOrderedStarRoleTargets([], [])

	expect(targets.map(target => target.title)).toEqual(['Today', 'All'])
	expect(resolveAdjacentTarget(targets, 0, 'next')?.target.title).toBe('All')
	expect(resolveAdjacentTarget([targets[0]], 0, 'next')).toBeNull()
	expect(resolveAdjacentTarget([targets[0]], 0, 'previous')).toBeNull()
})

test('resolveCurrentTargetIndex falls back to 0 when custom multi-selection is active or role is missing', () => {
	const targets = buildOrderedStarRoleTargets(sampleRoles, [])

	expect(
		resolveCurrentTargetIndex(targets, ['role-father', 'role-partner'], false),
	).toBe(0)
	expect(resolveCurrentTargetIndex(targets, ['unknown-role'], false)).toBe(0)
})

test('shouldCommitSwipe returns false for short slow drags, zero movement, or opposing velocity', () => {
	expect(shouldCommitSwipe(0.25, -0.1, 'next', -45)).toBe(false)
	expect(shouldCommitSwipe(0, 0, 'next', 0)).toBe(false)
	expect(shouldCommitSwipe(0.15, 0.8, 'next', -28)).toBe(false)
})

test('classifySwipeAxis treats diagonal motion favoring Y as vertical scroll', () => {
	expect(classifySwipeAxis(18, 20, 10)).toBe('vertical')
})

test('resolveStarRoleEyebrowLabel falls back to Star Role when a role references a missing group', () => {
	const targets = buildOrderedStarRoleTargets(
		[
			{
				id: 'role-father',
				title: 'Father',
				starRoleGroupId: 'missing-group',
				icon: { type: 'ionicon', name: 'maleSharp' },
			},
		],
		[{ starRoleId: 'role-father', order: 0 }],
		[{ id: 'group-family', title: 'Family' }],
	)

	expect(
		resolveStarRoleEyebrowLabel(targets[2], [
			{ id: 'group-family', title: 'Family' },
		]),
	).toBe('Star Role')
})

test('functions handle bad or out-of-bounds inputs safely without NaN or throwing', () => {
	expect(calculateSwipeProgress(-50, 0)).toEqual({
		direction: 'next',
		progress: 0,
	})
	expect(calculateSwipeProgress(Number.NaN, 180)).toEqual({
		direction: 'next',
		progress: 0,
	})

	const clampedLow = calculateStarRoleTransitionFrame(-2, 'next', 0)
	const clampedHigh = calculateStarRoleTransitionFrame(5, 'previous', -100)
	expect(Number.isNaN(clampedLow.incoming.translateXPixels)).toBe(false)
	expect(Number.isNaN(clampedHigh.incoming.translateXPixels)).toBe(false)
	expect(clampedHigh.incoming.translateXPixels).toBe(0)
	expect(clampedHigh.incoming.opacity).toBe(1)

	expect(resolveAdjacentTarget([], 0, 'next')).toBeNull()
	expect(
		resolveAdjacentTarget(
			buildOrderedStarRoleTargets(sampleRoles, []),
			-1,
			'next',
		),
	).not.toBeNull()

	const blankGroupTargets = buildOrderedStarRoleTargets(
		[
			{
				id: 'role-father',
				title: 'Father',
				starRoleGroupId: 'group-blank',
				icon: { type: 'ionicon', name: 'maleSharp' },
			},
			{
				id: 'role-empty-group-id',
				title: 'Explorer',
				starRoleGroupId: '',
				icon: { type: 'ionicon', name: 'compassSharp' },
			},
		],
		[],
		[{ id: 'group-blank', title: '   ' }],
	)
	expect(
		resolveStarRoleEyebrowLabel(blankGroupTargets[2], [
			{ id: 'group-blank', title: '   ' },
		]),
	).toBe('Star Role')
	expect(resolveStarRoleEyebrowLabel(blankGroupTargets[3])).toBe('Star Role')
})

test('buildOrderedStarRoleTargets keeps unordered roles after ordered ones in their original order before All', () => {
	const targets = buildOrderedStarRoleTargets(sampleRoles, [
		{ starRoleId: 'role-engineer', order: 0 },
	])

	expect(targets.map(target => target.id)).toEqual([
		'today',
		'',
		'role-engineer',
		'role-partner',
		'role-father',
		null,
	])
})
