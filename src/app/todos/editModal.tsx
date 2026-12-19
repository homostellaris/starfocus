import { ComponentProps } from 'react'
import TodoModal from './Modal'

export function EditTodoModal({ ...props }: ComponentProps<typeof TodoModal>) {
	return (
		<TodoModal
			id="edit-todo-modal"
			key={props.todo?.id ?? 'edit-todo-modal'}
			{...props}
		/>
	)
}
