import { ComponentProps } from 'react'
import StarRoleModal from './Modal'

export function EditStarRoleModal({
	...props
}: ComponentProps<typeof StarRoleModal>) {
	return (
		<StarRoleModal
			id="create-star-role-modal"
			{...props}
		/>
	)
}
