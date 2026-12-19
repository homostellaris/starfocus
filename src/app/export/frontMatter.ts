import { dump, load } from 'js-yaml'

export interface ParsedFrontMatter {
	data: Record<string, unknown>
	content: string
}

const FRONT_MATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n([\s\S]*)|$)/

export function parseFrontMatter(input: string): ParsedFrontMatter {
	if (!input) {
		return { data: {}, content: input }
	}

	const match = input.match(FRONT_MATTER_PATTERN)
	if (!match) {
		return { data: {}, content: input }
	}

	const rawYaml = match[1]
	const content = match[2] ?? ''
	const parsed = load(rawYaml)

	return {
		data: isRecord(parsed) ? parsed : {},
		content,
	}
}

export function stringifyFrontMatter(
	body: string,
	data: Record<string, unknown>,
): string {
	const normalizedBody = body.endsWith('\n') ? body : `${body}\n`
	const serialized = dump(data).trim()

	if (serialized === '{}') {
		return normalizedBody
	}

	return `---\n${serialized}\n---\n${normalizedBody}`
}

export function extractFrontMatterBody(content: string): string {
	const match = content.match(FRONT_MATTER_PATTERN)
	return match ? (match[2] ?? '') : ''
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}
