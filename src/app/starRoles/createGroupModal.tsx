import { ComponentProps } from 'react'
import StarRoleModal from './GroupModal'

export function CreateStarRoleGroupModal({
	...props
}: ComponentProps<typeof StarRoleModal>) {
	return <StarRoleModal {...props} />
}
