export function assertValidDatabaseUrl(
	databaseUrl: string | undefined,
	errorMessage = 'PUBLIC_DATABASE_URL must be a valid http(s) URL',
): string {
	const trimmedDatabaseUrl = databaseUrl?.trim() ?? ''
	if (!isHttpUrl(trimmedDatabaseUrl)) {
		throw new Error(errorMessage)
	}
	return trimmedDatabaseUrl
}

// `new URL` rather than `URL.canParse` because this ships in the browser bundle
// and canParse is missing from Safari < 17.
function isHttpUrl(candidate: string): boolean {
	try {
		const { protocol } = new URL(candidate)
		return protocol === 'http:' || protocol === 'https:'
	} catch {
		return false
	}
}
