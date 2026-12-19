import { expect, it } from 'bun:test'
import { IonIcon } from '@ionic/react'
import { render } from '@testing-library/react'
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
	const { container: pickedPlanningCardContainer } = render(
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
	const pickedPlanningCard =
		pickedPlanningCardContainer.querySelector('ion-card')
	expect(pickedPlanningCard?.className).toContain('border-amber-400')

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
	const { container: normalContainer } = render(
		<TodoCard
			isPlanningMode={false}
			todo={normalTodo}
		/>,
	)
	const normalCardElement = normalContainer.querySelector('ion-card')
	expect(normalCardElement?.className).toContain('w-fit')
	expect(normalCardElement?.className).toContain('max-w-full')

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

	const { container: normalCardContainer } = render(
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
	const normalCard = normalCardContainer.querySelector('ion-card')
	const cardHeader = normalCardContainer.querySelector('ion-card-header')
	const cardTitle = normalCardContainer.querySelector('ion-card-title')
	const titleChildren = Array.from(cardTitle?.children ?? [])

	expect(normalCard?.className).toContain('w-fit')
	expect(normalCard?.className).toContain('max-w-full')
	expect(cardHeader?.className).toContain('px-3')
	expect(cardHeader?.className).toContain('py-2')
	expect(cardTitle?.className).toContain('flex')
	expect(cardTitle?.className).toContain('h-5')
	expect(cardTitle?.className).toContain('items-center')
	expect(cardTitle?.className).toContain('gap-2')
	expect(cardTitle?.className).toContain('text-sm')
	expect(cardTitle?.className).toContain('leading-5')
	expect(cardTitle?.className).not.toContain('justify-between')
	expect(titleChildren).toHaveLength(4)

	const planetElement = titleChildren[0] as HTMLElement
	const pointsElement = titleChildren[1] as HTMLElement
	const titleElement = titleChildren[2] as HTMLElement
	const roleElement = titleChildren[3] as HTMLElement

	expect(planetElement.getAttribute('data-testid')).toBe('planet-asset')
	expect(pointsElement.getAttribute('data-star-points')).toBe('5')
	expect(pointsElement.className).toContain('h-5')
	expect(pointsElement.className).toContain('shrink-0')
	expect(titleElement.getAttribute('data-class')).toBe('title')
	expect(titleElement.className).toContain('min-w-0')
	expect(titleElement.className).toContain('truncate')
	expect(titleElement.className).toContain('leading-5')
	expect(roleElement.getAttribute('data-class')).toBe('star-role-icon')
	expect(roleElement.className).toContain('h-5')
	expect(roleElement.className).toContain('w-5')
	expect(roleElement.className).toContain('shrink-0')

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
		normalHtml.indexOf('data-class="title"'),
	)
	expect(normalHtml.indexOf('data-class="title"')).toBeLessThan(
		normalHtml.indexOf('data-class="star-role-icon"'),
	)

	const { container: pickedPlanningContainer } = render(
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
	const pickedPlanningTitle =
		pickedPlanningContainer.querySelector('ion-card-title')
	expect(Array.from(pickedPlanningTitle?.children ?? [])).toHaveLength(4)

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
		pickedPlanningHtml.indexOf('data-class="title"'),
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

	const { container: databaseContainer } = render(
		<DatabaseCards
			isPlanningMode={false}
			isTodayScopedView={false}
			onTodoClick={() => {}}
			starRoleById={starRoleById}
			todayPickedTodoIdSet={new Set(['db-father'])}
			todos={todos}
		/>,
	)
	const databaseRow = databaseContainer.querySelector('ion-row')
	expect(databaseRow?.className).toContain('flex-wrap')
	expect(databaseRow?.className).toContain('gap-2')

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
		normalViewHtml.indexOf('>Database father task<'),
	)
	expect(normalViewHtml.indexOf('>Database father task<')).toBeLessThan(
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
	const { container: titleOnlyContainer } = render(
		<TodoCard
			isPlanningMode={false}
			todo={{
				id: 'card-title-only',
				title: 'Title only card',
			}}
		/>,
	)
	const titleOnlyRow = titleOnlyContainer.querySelector('ion-card-title')
	expect(Array.from(titleOnlyRow?.children ?? [])).toHaveLength(2)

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

	const { container: roleOnlyContainer } = render(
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
	const roleOnlyRow = roleOnlyContainer.querySelector('ion-card-title')
	expect(Array.from(roleOnlyRow?.children ?? [])).toHaveLength(3)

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
	expect(roleOnlyHtml.indexOf('data-class="title"')).toBeLessThan(
		roleOnlyHtml.indexOf('data-class="star-role-icon"'),
	)

	const { container: pointsOnlyContainer } = render(
		<TodoCard
			isPlanningMode={false}
			todo={{
				id: 'card-points-only',
				title: 'Points only card',
				starPoints: 3,
			}}
		/>,
	)
	const pointsOnlyRow = pointsOnlyContainer.querySelector('ion-card-title')
	expect(Array.from(pointsOnlyRow?.children ?? [])).toHaveLength(3)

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
