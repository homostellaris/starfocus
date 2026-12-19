import { ComponentProps } from 'react'
import StarRoleModal from './Modal'

export function CreateStarRoleModal({
	...props
}: ComponentProps<typeof StarRoleModal>) {
	return (
		<StarRoleModal
			id="create-star-role-modal"
			{...props}
		/>
	)
}
