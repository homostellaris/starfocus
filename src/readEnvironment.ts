/**
 * The bundler replaces literal `process.env.NAME` expressions at build time, so
 * callers must pass the full expression inside the reader. Guarding with
 * `typeof process` instead would stop the replacement from applying in the
 * browser, where `process` is not defined.
 */
export function readEnvironment<Value>(read: () => Value): Value | undefined {
	try {
		return read()
	} catch {
		return undefined
	}
}
