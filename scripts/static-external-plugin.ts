import type { BunPlugin } from 'bun'

const staticExternalPlugin: BunPlugin = {
	name: 'static-external-assets',
	setup(build) {
		build.onResolve(
			{ filter: /^\/.*\.(svg|png|jpg|jpeg|webp|json|mp3|ico|ttf|woff2?)$/i },
			argumentsObject => ({
				path: argumentsObject.path,
				external: true,
			}),
		)
	},
}

export default staticExternalPlugin
