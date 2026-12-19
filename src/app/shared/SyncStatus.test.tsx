import { expect, it, mock as createSpy } from 'bun:test'
import { fireEvent, render } from '@testing-library/react'
import { IonApp } from '@ionic/react'
import SyncStatus, { type SyncStatusProps } from './SyncStatus'
import type { ExportStatus } from '../export/useMarkdownExport'

const defaultExportStatus: ExportStatus = {
	isSupported: true,
	isEnabled: true,
	directoryName: 'starfocus-notes',
	lastSyncAt: null,
	lastSyncResult: null,
	isSyncing: false,
	error: null,
	needsReconnect: false,
	fullSync: { phase: 'idle', progress: null, error: null },
	totalFiles: 12,
}

const signedInUser = { isLoggedIn: true, userId: 'pilot@starfocus.app' }

function renderSyncStatus(overrides: SyncStatusProps = {}) {
	return render(
		<IonApp>
			<SyncStatus
				inline={true}
				user={signedInUser}
				syncState={{ phase: 'in-sync' }}
				exportStatus={defaultExportStatus}
				enableMomentum={false}
				{...overrides}
			/>
		</IonApp>,
	)
}

it('displays cloud and local markdown sync sections with incremental and full sync rows when connected', () => {
	const handleRunFullSync = createSpy(() => {})
	const { container, getByTestId } = renderSyncStatus({
		onRunFullSync: handleRunFullSync,
	})

	expect(container.textContent).toContain('Cloud database sync')
	expect(container.textContent).toContain('Local markdown sync')
	expect(getByTestId('cloud-sync-icon')).toBeTruthy()
	expect(getByTestId('markdown-sync-icon')).toBeTruthy()
	expect(getByTestId('cloud-sync-row').textContent).toContain('Synced')
	expect(getByTestId('incremental-sync-row').textContent).toContain(
		'Incremental sync',
	)
	expect(getByTestId('full-sync-row').textContent).toContain('12 files')

	const fullSyncButton = getByTestId('full-sync-btn')
	fireEvent.click(fullSyncButton)
	expect(handleRunFullSync).toHaveBeenCalledTimes(1)
})

it('hides the full sync button and displays progress while a full sync is running', () => {
	const { queryByTestId, getByTestId } = renderSyncStatus({
		exportStatus: {
			...defaultExportStatus,
			isSyncing: true,
			fullSync: {
				phase: 'in-progress',
				progress: { completed: 4, total: 10 },
				error: null,
			},
		},
	})

	expect(queryByTestId('full-sync-btn')).toBeNull()
	expect(getByTestId('full-sync-row').textContent).toContain('4 of 10 files')
})

it('spins the header sync icon whenever cloud or markdown syncing is active', () => {
	const { getByTestId, rerender } = render(
		<IonApp>
			<SyncStatus
				id="test-sync-btn"
				user={signedInUser}
				syncState={{ phase: 'in-sync' }}
				exportStatus={defaultExportStatus}
				enableMomentum={false}
			/>
		</IonApp>,
	)

	expect(getByTestId('sync-icon').getAttribute('data-spinning')).toBe('false')
	expect(getByTestId('sync-icon').className).not.toContain('animate-spin')

	rerender(
		<IonApp>
			<SyncStatus
				id="test-sync-btn"
				user={signedInUser}
				syncState={{ phase: 'pushing' }}
				exportStatus={defaultExportStatus}
				enableMomentum={false}
			/>
		</IonApp>,
	)

	expect(getByTestId('sync-icon').getAttribute('data-spinning')).toBe('true')
	expect(getByTestId('sync-icon').className).toContain('animate-spin')

	rerender(
		<IonApp>
			<SyncStatus
				id="test-sync-btn"
				user={signedInUser}
				syncState={{ phase: 'in-sync' }}
				exportStatus={{
					...defaultExportStatus,
					isSyncing: true,
					fullSync: { phase: 'in-progress', progress: null, error: null },
				}}
				enableMomentum={false}
			/>
		</IonApp>,
	)

	expect(getByTestId('sync-icon').getAttribute('data-spinning')).toBe('true')
})

it('displays a single reconnect row and hides sync rows when folder reconnect is needed', () => {
	const handleReconnect = createSpy(() => {})
	const { getByTestId, queryByTestId } = renderSyncStatus({
		exportStatus: {
			...defaultExportStatus,
			needsReconnect: true,
		},
		onReconnect: handleReconnect,
	})

	expect(getByTestId('reconnect-row').textContent).toContain(
		'Folder reconnect needed',
	)
	expect(queryByTestId('incremental-sync-row')).toBeNull()
	expect(queryByTestId('full-sync-row')).toBeNull()

	fireEvent.click(getByTestId('reconnect-btn'))
	expect(handleReconnect).toHaveBeenCalledTimes(1)
})

it('displays a dedicated Sync button when not connected to cloud', () => {
	const handleLogin = createSpy(() => {})
	const { getByTestId, queryByTestId } = renderSyncStatus({
		user: { isLoggedIn: false },
		onLogin: handleLogin,
	})

	expect(getByTestId('cloud-disconnected-row').textContent).toContain(
		'Not connected to cloud',
	)
	expect(queryByTestId('cloud-sync-row')).toBeNull()

	fireEvent.click(getByTestId('cloud-login-btn'))
	expect(handleLogin).toHaveBeenCalledTimes(1)
})

it('displays a dedicated Set Up button when markdown export is disabled', () => {
	const handleOpenSettings = createSpy(() => {})
	const { getByTestId, queryByTestId } = renderSyncStatus({
		exportStatus: {
			...defaultExportStatus,
			isEnabled: false,
		},
		onOpenSettings: handleOpenSettings,
	})

	expect(getByTestId('markdown-disabled-row').textContent).toContain(
		'Not enabled',
	)
	expect(queryByTestId('incremental-sync-row')).toBeNull()

	fireEvent.click(getByTestId('markdown-setup-btn'))
	expect(handleOpenSettings).toHaveBeenCalledTimes(1)
})

it('renders cloud and markdown error messages when sync fails', () => {
	const { container, queryByTestId } = renderSyncStatus({
		syncState: {
			phase: 'error',
			error: new Error('WebSocket connection closed unexpectedly'),
		},
		exportStatus: {
			...defaultExportStatus,
			error: 'Directory write failed',
		},
	})

	expect(container.textContent).toContain(
		'WebSocket connection closed unexpectedly',
	)
	expect(container.textContent).toContain('Directory write failed')
	expect(queryByTestId('cloud-sync-row')).toBeNull()
})
