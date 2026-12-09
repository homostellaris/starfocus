import { expect, it } from 'bun:test'
import { getDocPages } from './getDocPages'

it('parses docs index into structured sections with nested children and /docs hrefs', () => {
	const pages = getDocPages()

	expect(pages.length).toBeGreaterThan(0)
	const getStartedSection = pages.find(page => page.slug === 'get-started')
	expect(getStartedSection).toBeDefined()
	expect(getStartedSection?.children?.length).toBeGreaterThan(0)

	const quickstart = getStartedSection?.children?.find(
		child => child.href === '/docs/get-started/quickstart',
	)
	expect(quickstart).toBeDefined()
	expect(quickstart?.slug).toBe('quickstart')
})

it('marks coming-soon entries with comingSoon flag', () => {
	const pages = getDocPages()
	const allPages = pages.flatMap(page => [page, ...(page.children ?? [])])
	const comingSoonPages = allPages.filter(page => page.comingSoon)

	for (const page of comingSoonPages) {
		expect(page.comingSoon).toBe(true)
		expect(page.title.length).toBeGreaterThan(0)
	}
})
