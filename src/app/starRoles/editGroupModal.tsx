import { ComponentProps } from 'react'
import StarRoleGroupModal from './GroupModal'

export function EditStarRoleGroupModal({
	...props
}: ComponentProps<typeof StarRoleGroupModal>) {
	return <StarRoleGroupModal {...props} />
}
