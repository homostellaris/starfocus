import { expect, it, mock as createSpy } from 'bun:test'
import { IonApp } from '@ionic/react'
import { fireEvent, render } from '@testing-library/react'
import type { DXCUserInteraction } from 'dexie-cloud-addon'
import { LoginDialogBody, LoginModal } from './dexie'

function renderLoginDialogBody(ui: DXCUserInteraction) {
	if (!document.dir) {
		document.dir = 'ltr'
	}
	return render(
		<IonApp>
			<LoginDialogBody
				key={`${ui.type}:${ui.title}`}
				ui={ui}
			/>
		</IonApp>,
	)
}

it('submits entered email address when ui.type is email', () => {
	const handleSubmit = createSpy(() => {})
	const handleCancel = createSpy(() => {})
	const emailUi = {
		type: 'email',
		title: 'Enter email address',
		alerts: [],
		fields: {
			email: {
				type: 'email',
				placeholder: 'you@somedomain.com',
			},
		},
		submitLabel: 'Send',
		cancelLabel: 'Cancel',
		onSubmit: handleSubmit,
		onCancel: handleCancel,
	} as unknown as DXCUserInteraction

	const { container, getByText } = renderLoginDialogBody(emailUi)
	const emailInput = container.querySelector('ion-input[name="email"]')
	expect(emailInput).toBeTruthy()

	fireEvent(
		emailInput!,
		new CustomEvent('ionInput', {
			detail: { value: 'dan@starfocus.app' },
			bubbles: true,
		}),
	)

	fireEvent.click(getByText('Send'))
	expect(handleSubmit).toHaveBeenCalledTimes(1)
	expect(handleSubmit).toHaveBeenCalledWith({ email: 'dan@starfocus.app' })
})

it('resets stale form params when transitioning from email to otp', () => {
	const handleSubmit = createSpy(() => {})
	const emailUi = {
		type: 'email',
		title: 'Enter email address',
		alerts: [],
		fields: {
			email: {
				type: 'email',
				placeholder: 'you@somedomain.com',
			},
		},
		submitLabel: 'Send',
		cancelLabel: 'Cancel',
		onSubmit: handleSubmit,
		onCancel: () => {},
	} as unknown as DXCUserInteraction

	const otpUi = {
		type: 'otp',
		title: 'Enter OTP',
		alerts: [
			{
				type: 'info',
				messageCode: 'OTP_SENT',
				message: 'A One-Time password has been sent to {email}',
				messageParams: { email: 'dan@starfocus.app' },
			},
		],
		fields: {
			otp: {
				type: 'otp',
				label: 'OTP',
				placeholder: 'OTP',
			},
		},
		submitLabel: 'Verify',
		cancelLabel: 'Cancel',
		onSubmit: handleSubmit,
		onCancel: () => {},
	} as unknown as DXCUserInteraction

	const { container, getByText, rerender } = renderLoginDialogBody(emailUi)
	const emailInput = container.querySelector('ion-input[name="email"]')!
	fireEvent(
		emailInput,
		new CustomEvent('ionChange', {
			detail: { value: 'dan@starfocus.app' },
			bubbles: true,
		}),
	)

	rerender(
		<IonApp>
			<LoginDialogBody
				key={`${otpUi.type}:${otpUi.title}`}
				ui={otpUi}
			/>
		</IonApp>,
	)

	const otpInput = container.querySelector('ion-input-otp')
	expect(otpInput).toBeTruthy()
	fireEvent(
		otpInput!,
		new CustomEvent('ionInput', {
			detail: { value: '12345678' },
			bubbles: true,
		}),
	)

	fireEvent.click(getByText('Verify'))
	expect(handleSubmit).toHaveBeenCalledWith({ otp: '12345678' })
})

it('preserves connection error alerts without hiding them and triggers onCancel when cancelled', () => {
	const handleCancel = createSpy(() => {})
	const errorUi: DXCUserInteraction = {
		type: 'message-alert',
		title: 'Authentication Failed',
		alerts: [
			{
				type: 'error',
				messageCode: 'GENERIC_ERROR',
				message: 'Could not connect to server. Please verify the connection.',
				messageParams: {},
			},
		],
		fields: {},
		submitLabel: 'OK',
		cancelLabel: null,
		onSubmit: () => {},
		onCancel: handleCancel,
	}

	const { container, rerender, getByText } = renderLoginDialogBody(errorUi)
	expect(container.textContent).toContain(
		'Could not connect to server. Please verify the connection.',
	)
	expect(container.querySelector('ion-button[role="cancel"]')).toBeNull()

	const cancelableUi = {
		...errorUi,
		type: 'generic',
		cancelLabel: 'Cancel',
	} as DXCUserInteraction
	rerender(
		<IonApp>
			<LoginDialogBody
				key={`${cancelableUi.type}:${cancelableUi.title}`}
				ui={cancelableUi}
			/>
		</IonApp>,
	)
	fireEvent.click(getByText('Cancel'))
	expect(handleCancel).toHaveBeenCalledTimes(1)
})

it('renders LoginModal with is-open reflecting whether ui interaction is present', () => {
	const { container, rerender } = render(
		<IonApp>
			<LoginModal ui={undefined} />
		</IonApp>,
	)

	const closedTemplate = container.querySelector('template')
	const closedModal = closedTemplate?.content.querySelector('ion-modal')
	expect(closedModal).toBeTruthy()
	expect(closedModal?.hasAttribute('is-open')).toBe(false)

	const emailUi = {
		type: 'email',
		title: 'Enter email address',
		alerts: [],
		fields: {
			email: {
				type: 'email',
				placeholder: 'you@somedomain.com',
			},
		},
		submitLabel: 'Send',
		cancelLabel: 'Cancel',
		onSubmit: () => {},
		onCancel: () => {},
	} as unknown as DXCUserInteraction
	rerender(
		<IonApp>
			<LoginModal ui={emailUi} />
		</IonApp>,
	)

	const openTemplate = container.querySelector('template')
	const openModal = openTemplate?.content.querySelector('ion-modal')
	expect(openModal?.hasAttribute('is-open')).toBe(true)
})
