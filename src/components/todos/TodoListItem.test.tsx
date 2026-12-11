import { expect, it } from 'bun:test'
import { IonCardHeader, IonCardTitle, IonIcon, IonRow } from '@ionic/react'
import { sunnyOutline, sunnySharp } from 'ionicons/icons'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { StarRoleIcon } from '../common/StarRoleIcon'
import type { StarRole } from '../db'
import { DatabaseCards, TodoCard, TodoListItem } from './index'

function renderIconAttribute(icon: string): string {
	const markup = renderToStaticMarkup(<IonIcon icon={icon} />)
	const match = markup.match(/icon="[^"]+"/)
	return match?.[0] ?? ''
}

const sunnySharpIconAttribute = renderIconAttribute(sunnySharp)
const sunnyOutlineIconAttribute = renderIconAttribute(sunnyOutline)

function findElementByType(
	node: React.ReactNode,
	targetType: unknown,
):
	| React.ReactElement<{ className?: string; children?: React.ReactNode }>
	| undefined {
	if (!React.isValidElement(node)) return undefined
	if (node.type === targetType) {
		return node as React.ReactElement<{
			className?: string
			children?: React.ReactNode
		}>
	}
	const children = React.Children.toArray(
		(node.props as { children?: React.ReactNode }).children,
	)
	for (const child of children) {
		const match = findElementByType(child, targetType)
		if (match) return match
	}
	return undefined
}

const fatherRole: StarRole = {
	id: 'role-father',
	title: 'Father',
	icon: { type: 'ionicon', name: 'maleSharp' },
}

const engineerRole: StarRole = {
	id: 'role-engineer',
	title: 'Engineer',
	icon: { type: 'ionicon', name: 'rocketSharp' },
}

it('displays picked visual state without a sun icon when todo is picked for Today', () => {
	const normalHtml = renderToStaticMarkup(
		<TodoListItem
			isPickedForToday={true}
			onClick={() => {}}
			onCompletionChange={() => {}}
			todo={{
				id: 'todo-today',
				title: 'Launch orbital probe',
				starPoints: 3,
			}}
		/>,
	)

	expect(normalHtml).toContain('data-picked-for-today="true"')
	expect(normalHtml).not.toContain('data-testid="today-picked-indicator"')
	expect(normalHtml).not.toContain('data-testid="today-unpicked-indicator"')
	expect(normalHtml).not.toContain(sunnySharpIconAttribute)
	expect(normalHtml).not.toContain(sunnyOutlineIconAttribute)
	expect(normalHtml).toContain('Launch orbital probe')

	const planningHtml = renderToStaticMarkup(
		<TodoListItem
			isPickedForToday={true}
			isPlanningMode={true}
			onClick={() => {}}
			onCompletionChange={() => {}}
			todo={{
				id: 'todo-today-planning',
				title: 'Launch orbital probe',
				starPoints: 3,
			}}
		/>,
	)

	expect(planningHtml).toContain('data-picked-for-today="true"')
	expect(planningHtml).not.toContain('data-testid="today-picked-indicator"')
	expect(planningHtml).not.toContain('data-testid="today-unpicked-indicator"')
	expect(planningHtml).not.toContain(sunnySharpIconAttribute)
	expect(planningHtml).not.toContain(sunnyOutlineIconAttribute)
})

it('does not render a sun icon on unpicked items while planning mode is active', () => {
	const html = renderToStaticMarkup(
		<TodoListItem
			isPickedForToday={false}
			isPlanningMode={true}
			onClick={() => {}}
			onCompletionChange={() => {}}
			todo={{
				id: 'todo-selectable',
				title: 'Pick me for today',
			}}
		/>,
	)

	expect(html).toContain('data-picked-for-today="false"')
	expect(html).not.toContain('data-testid="today-unpicked-indicator"')
	expect(html).not.toContain('data-testid="today-picked-indicator"')
	expect(html).not.toContain(sunnySharpIconAttribute)
	expect(html).not.toContain(sunnyOutlineIconAttribute)
})

it('shows Today selection state without a sun icon on TodoCard across planning and normal modes', () => {
	const pickedPlanningElement = TodoCard({
		isPickedForToday: true,
		isPlanningMode: true,
		todo: {
			id: 'card-picked',
			title: 'Picked database card',
			starPoints: 3,
		},
	})
	expect(pickedPlanningElement.props.className).toContain('border-amber-400')

	const pickedPlanningHtml = renderToStaticMarkup(
		<TodoCard
			isPickedForToday={true}
			isPlanningMode={true}
			todo={{
				id: 'card-picked',
				title: 'Picked database card',
				starPoints: 3,
			}}
		/>,
	)
	expect(pickedPlanningHtml).toContain('data-picked-for-today="true"')
	expect(pickedPlanningHtml).not.toContain(
		'data-testid="today-picked-indicator"',
	)
	expect(pickedPlanningHtml).not.toContain(
		'data-testid="today-unpicked-indicator"',
	)
	expect(pickedPlanningHtml).not.toContain(sunnySharpIconAttribute)
	expect(pickedPlanningHtml).not.toContain(sunnyOutlineIconAttribute)

	const pickedNormalHtml = renderToStaticMarkup(
		<TodoCard
			isPickedForToday={true}
			isPlanningMode={false}
			todo={{
				id: 'card-picked-normal',
				title: 'Picked database card outside planning',
			}}
		/>,
	)
	expect(pickedNormalHtml).toContain('data-picked-for-today="true"')
	expect(pickedNormalHtml).not.toContain('data-testid="today-picked-indicator"')
	expect(pickedNormalHtml).not.toContain(
		'data-testid="today-unpicked-indicator"',
	)
	expect(pickedNormalHtml).not.toContain(sunnySharpIconAttribute)
	expect(pickedNormalHtml).not.toContain(sunnyOutlineIconAttribute)

	const planningHtml = renderToStaticMarkup(
		<TodoCard
			isPickedForToday={false}
			isPlanningMode={true}
			todo={{
				id: 'card-1',
				title: 'Database candidate',
				starPoints: 3,
			}}
		/>,
	)
	expect(planningHtml).toContain('data-picked-for-today="false"')
	expect(planningHtml).not.toContain('data-testid="today-unpicked-indicator"')
	expect(planningHtml).not.toContain('data-testid="today-picked-indicator"')
	expect(planningHtml).not.toContain(sunnySharpIconAttribute)
	expect(planningHtml).not.toContain(sunnyOutlineIconAttribute)

	const normalTodo = {
		id: 'card-2',
		title: 'Normal card',
	}
	const normalElement = TodoCard({
		isPlanningMode: false,
		todo: normalTodo,
	})
	expect(normalElement.props.className).toContain('w-fit')
	expect(normalElement.props.className).toContain('max-w-full')

	const normalHtml = renderToStaticMarkup(
		<TodoCard
			isPlanningMode={false}
			todo={normalTodo}
		/>,
	)
	expect(normalHtml).not.toContain('data-testid="today-unpicked-indicator"')
	expect(normalHtml).not.toContain('data-testid="today-picked-indicator"')
	expect(normalHtml).not.toContain(sunnySharpIconAttribute)
	expect(normalHtml).not.toContain(sunnyOutlineIconAttribute)
	expect(normalHtml).not.toContain('data-star-points')
	expect(normalHtml).not.toContain('min-w-[2ch]')
	expect(normalHtml).not.toContain('me-4')
	expect(normalHtml).not.toContain('data-class="star-role-icon"')
})

it('renders star points on the left and StarRoleIcon on the right in a single-line equal-gap TodoCard row', () => {
	const expectedFatherIcon = renderToStaticMarkup(
		<StarRoleIcon
			className="h-5 w-5 shrink-0"
			starRole={fatherRole}
		/>,
	)

	const normalCard = TodoCard({
		isPlanningMode: false,
		starRole: fatherRole,
		todo: {
			id: 'card-role-normal',
			title: 'Read bedtime story',
			starPoints: 5,
		},
	})
	const cardHeader = findElementByType(normalCard, IonCardHeader)
	const cardTitle = findElementByType(normalCard, IonCardTitle)
	const titleChildren = React.Children.toArray(cardTitle?.props.children)

	expect(normalCard.props.className).toContain('w-fit')
	expect(normalCard.props.className).toContain('max-w-full')
	expect(cardHeader?.props.className).toContain('px-3')
	expect(cardHeader?.props.className).toContain('py-2')
	expect(cardTitle?.props.className).toContain('flex')
	expect(cardTitle?.props.className).toContain('h-5')
	expect(cardTitle?.props.className).toContain('items-center')
	expect(cardTitle?.props.className).toContain('gap-2')
	expect(cardTitle?.props.className).toContain('text-sm')
	expect(cardTitle?.props.className).toContain('leading-5')
	expect(cardTitle?.props.className).not.toContain('justify-between')
	expect(titleChildren).toHaveLength(3)

	const pointsElement = titleChildren[0] as React.ReactElement<{
		className?: string
		'data-star-points'?: number
	}>
	const titleElement = titleChildren[1] as React.ReactElement<{
		className?: string
		'data-class'?: string
	}>
	const roleElement = titleChildren[2] as React.ReactElement<{
		className?: string
		starRole?: StarRole
	}>

	expect(pointsElement.props['data-star-points']).toBe(5)
	expect(pointsElement.props.className).toContain('h-5')
	expect(pointsElement.props.className).toContain('shrink-0')
	expect(titleElement.props['data-class']).toBe('title')
	expect(titleElement.props.className).toContain('min-w-0')
	expect(titleElement.props.className).toContain('truncate')
	expect(titleElement.props.className).toContain('leading-5')
	expect(roleElement.type).toBe(StarRoleIcon)
	expect(roleElement.props.className).toContain('h-5')
	expect(roleElement.props.className).toContain('w-5')
	expect(roleElement.props.className).toContain('shrink-0')

	const normalHtml = renderToStaticMarkup(
		<TodoCard
			isPlanningMode={false}
			starRole={fatherRole}
			todo={{
				id: 'card-role-normal',
				title: 'Read bedtime story',
				starPoints: 5,
			}}
		/>,
	)

	expect(normalHtml).toContain(expectedFatherIcon)
	expect(normalHtml).toContain('data-star-points="5"')
	expect(normalHtml).toContain('data-star-role="Father"')
	expect(normalHtml).not.toContain('justify-between')
	expect(normalHtml).not.toContain('min-w-[2ch]')
	expect(normalHtml).not.toContain('me-4')
	expect(normalHtml).not.toContain('data-testid="today-picked-indicator"')
	expect(normalHtml).not.toContain('data-testid="today-unpicked-indicator"')
	expect(normalHtml.indexOf('>5<')).toBeLessThan(
		normalHtml.indexOf('Read bedtime story'),
	)
	expect(normalHtml.indexOf('Read bedtime story')).toBeLessThan(
		normalHtml.indexOf('data-class="star-role-icon"'),
	)

	const pickedPlanningCard = TodoCard({
		isPickedForToday: true,
		isPlanningMode: true,
		starRole: fatherRole,
		todo: {
			id: 'card-role-planning',
			title: 'Plan family trip',
			starPoints: 8,
		},
	})
	const pickedPlanningTitle = findElementByType(
		pickedPlanningCard,
		IonCardTitle,
	)
	expect(
		React.Children.toArray(pickedPlanningTitle?.props.children),
	).toHaveLength(3)

	const pickedPlanningHtml = renderToStaticMarkup(
		<TodoCard
			isPickedForToday={true}
			isPlanningMode={true}
			starRole={fatherRole}
			todo={{
				id: 'card-role-planning',
				title: 'Plan family trip',
				starPoints: 8,
			}}
		/>,
	)

	expect(pickedPlanningHtml).toContain(expectedFatherIcon)
	expect(pickedPlanningHtml).toContain('data-star-points="8"')
	expect(pickedPlanningHtml).not.toContain(
		'data-testid="today-picked-indicator"',
	)
	expect(pickedPlanningHtml).not.toContain(
		'data-testid="today-unpicked-indicator"',
	)
	expect(pickedPlanningHtml).not.toContain(sunnySharpIconAttribute)
	expect(pickedPlanningHtml).not.toContain(sunnyOutlineIconAttribute)
	expect(pickedPlanningHtml.indexOf('>8<')).toBeLessThan(
		pickedPlanningHtml.indexOf('Plan family trip'),
	)
	expect(pickedPlanningHtml.indexOf('Plan family trip')).toBeLessThan(
		pickedPlanningHtml.indexOf('data-class="star-role-icon"'),
	)
})

it('renders StarRoleIcon on every DatabaseCards todo with a star role and wraps shrink-to-fit cards in both normal and planning modes', () => {
	const starRoleById = new Map<string, StarRole>([
		[fatherRole.id, fatherRole],
		[engineerRole.id, engineerRole],
	])
	const todos = [
		{
			id: 'db-father',
			title: 'Database father task',
			starPoints: 5,
			starRole: fatherRole.id,
		},
		{
			id: 'db-engineer',
			title: 'Database engineer task',
			starPoints: 3,
			starRole: engineerRole.id,
		},
		{
			id: 'db-none',
			title: 'Database unroled task',
			starPoints: 1,
		},
	]

	const databaseElement = DatabaseCards({
		isPlanningMode: false,
		isTodayScopedView: false,
		onTodoClick: () => {},
		starRoleById,
		todayPickedTodoIdSet: new Set(['db-father']),
		todos,
	})
	const databaseRow = findElementByType(databaseElement, IonRow)
	expect(databaseRow?.props.className).toContain('flex-wrap')
	expect(databaseRow?.props.className).toContain('gap-2')

	const normalViewHtml = renderToStaticMarkup(
		<DatabaseCards
			isPlanningMode={false}
			isTodayScopedView={false}
			onTodoClick={() => {}}
			starRoleById={starRoleById}
			todayPickedTodoIdSet={new Set(['db-father'])}
			todos={todos}
		/>,
	)

	expect(normalViewHtml).toContain('data-star-role="Father"')
	expect(normalViewHtml).toContain('data-star-role="Engineer"')
	expect(normalViewHtml.match(/data-class="star-role-icon"/g)).toHaveLength(2)
	expect(normalViewHtml.indexOf('>5<')).toBeLessThan(
		normalViewHtml.indexOf('Database father task'),
	)
	expect(normalViewHtml.indexOf('Database father task')).toBeLessThan(
		normalViewHtml.indexOf('data-star-role="Father"'),
	)

	const planningViewHtml = renderToStaticMarkup(
		<DatabaseCards
			isPlanningMode={true}
			isTodayScopedView={true}
			onTodoClick={() => {}}
			starRoleById={starRoleById}
			todos={todos}
		/>,
	)

	expect(planningViewHtml).toContain('data-star-role="Father"')
	expect(planningViewHtml).toContain('data-star-role="Engineer"')
	expect(planningViewHtml.match(/data-class="star-role-icon"/g)).toHaveLength(2)
	expect(planningViewHtml).not.toContain('data-testid="today-picked-indicator"')
	expect(planningViewHtml).not.toContain(
		'data-testid="today-unpicked-indicator"',
	)
	expect(planningViewHtml).not.toContain(sunnySharpIconAttribute)
	expect(planningViewHtml).not.toContain(sunnyOutlineIconAttribute)
})

it('omits star points markup, zero, and reserved gaps when TodoCard has no points or no star role', () => {
	const titleOnlyCard = TodoCard({
		isPlanningMode: false,
		todo: {
			id: 'card-title-only',
			title: 'Title only card',
		},
	})
	const titleOnlyRow = findElementByType(titleOnlyCard, IonCardTitle)
	expect(React.Children.toArray(titleOnlyRow?.props.children)).toHaveLength(1)

	const titleOnlyHtml = renderToStaticMarkup(
		<TodoCard
			isPlanningMode={false}
			todo={{
				id: 'card-title-only',
				title: 'Title only card',
			}}
		/>,
	)

	expect(titleOnlyHtml).toContain(
		'<span class="min-w-0 truncate leading-5" data-class="title">Title only card</span>',
	)
	expect(titleOnlyHtml).not.toContain('data-star-points')
	expect(titleOnlyHtml).not.toContain('min-w-[2ch]')
	expect(titleOnlyHtml).not.toContain('me-4')
	expect(titleOnlyHtml).not.toContain('>0<')
	expect(titleOnlyHtml).not.toContain('data-class="star-role-icon"')
	expect(titleOnlyHtml).not.toContain('data-testid="today-picked-indicator"')
	expect(titleOnlyHtml).not.toContain('data-testid="today-unpicked-indicator"')

	const roleOnlyCard = TodoCard({
		isPlanningMode: false,
		starRole: engineerRole,
		todo: {
			id: 'card-role-only',
			title: 'Role only card',
			starPoints: 0,
		},
	})
	const roleOnlyRow = findElementByType(roleOnlyCard, IonCardTitle)
	expect(React.Children.toArray(roleOnlyRow?.props.children)).toHaveLength(2)

	const roleOnlyHtml = renderToStaticMarkup(
		<TodoCard
			isPlanningMode={false}
			starRole={engineerRole}
			todo={{
				id: 'card-role-only',
				title: 'Role only card',
				starPoints: 0,
			}}
		/>,
	)

	expect(roleOnlyHtml).not.toContain('data-star-points')
	expect(roleOnlyHtml).not.toContain('>0<')
	expect(roleOnlyHtml).not.toContain('min-w-[2ch]')
	expect(roleOnlyHtml).not.toContain('me-4')
	expect(roleOnlyHtml).toContain('data-star-role="Engineer"')
	expect(roleOnlyHtml.indexOf('Role only card')).toBeLessThan(
		roleOnlyHtml.indexOf('data-class="star-role-icon"'),
	)

	const pointsOnlyCard = TodoCard({
		isPlanningMode: false,
		todo: {
			id: 'card-points-only',
			title: 'Points only card',
			starPoints: 3,
		},
	})
	const pointsOnlyRow = findElementByType(pointsOnlyCard, IonCardTitle)
	expect(React.Children.toArray(pointsOnlyRow?.props.children)).toHaveLength(2)

	const invalidPointsHtml = renderToStaticMarkup(
		<TodoCard
			isPlanningMode={false}
			todo={{
				id: 'card-invalid-points',
				title: 'Invalid points card',
				starPoints: -3,
			}}
		/>,
	)

	expect(invalidPointsHtml).not.toContain('data-star-points')
	expect(invalidPointsHtml).not.toContain('>-3<')
	expect(invalidPointsHtml).toContain('Invalid points card')
})

it('does not invent a star role icon on TodoCard or DatabaseCards when todo has no star role or unknown role', () => {
	const withoutRoleHtml = renderToStaticMarkup(
		<TodoCard
			isPlanningMode={false}
			todo={{
				id: 'card-no-role',
				title: 'Plain database task',
				starPoints: 2,
			}}
		/>,
	)

	expect(withoutRoleHtml).not.toContain('data-class="star-role-icon"')
	expect(withoutRoleHtml).toContain('data-star-points="2"')
	expect(withoutRoleHtml).toContain('>2<')
	expect(withoutRoleHtml).toContain('Plain database task')

	const unknownRoleDatabaseHtml = renderToStaticMarkup(
		<DatabaseCards
			isPlanningMode={false}
			onTodoClick={() => {}}
			starRoleById={new Map([[fatherRole.id, fatherRole]])}
			todos={[
				{
					id: 'db-missing-role',
					title: 'Task with deleted role',
					starRole: 'missing-role-id',
				},
				{
					id: 'db-empty-role',
					title: 'Task without role',
				},
			]}
		/>,
	)

	expect(unknownRoleDatabaseHtml).not.toContain('data-class="star-role-icon"')
	expect(unknownRoleDatabaseHtml).not.toContain('data-star-points')
	expect(unknownRoleDatabaseHtml).not.toContain('min-w-[2ch]')
	expect(unknownRoleDatabaseHtml).not.toContain('me-4')

	const emptyDatabaseHtml = renderToStaticMarkup(
		<DatabaseCards
			onTodoClick={() => {}}
			todos={[]}
		/>,
	)

	expect(emptyDatabaseHtml).toContain('id="database"')
	expect(emptyDatabaseHtml).not.toContain('data-class="todo"')
})

it('renders unselected state without Today indicator when todo is not picked for Today', () => {
	const html = renderToStaticMarkup(
		<TodoListItem
			isPickedForToday={false}
			onClick={() => {}}
			onCompletionChange={() => {}}
			todo={{
				id: 'todo-backlog',
				title: 'Calibrate star tracker',
				starPoints: 2,
			}}
		/>,
	)

	expect(html).toContain('data-picked-for-today="false"')
	expect(html).not.toContain('data-testid="today-picked-indicator"')
	expect(html).toContain('Calibrate star tracker')
})

it('defaults to unselected state when isPickedForToday is omitted', () => {
	const html = renderToStaticMarkup(
		<TodoListItem
			onClick={() => {}}
			onCompletionChange={() => {}}
			todo={{
				id: 'todo-default',
				title: 'Default item',
			}}
		/>,
	)

	expect(html).toContain('data-picked-for-today="false"')
	expect(html).not.toContain('data-testid="today-picked-indicator"')
	expect(html).not.toContain('data-testid="today-unpicked-indicator"')
})
