declare module '*.mdx' {
	import type { MDXProps } from 'mdx/types'
	export default function MDXContent(props: MDXProps): JSX.Element
}

declare module '*.html' {
	const bundle: unknown
	export default bundle
}

declare module '*.css' {}
