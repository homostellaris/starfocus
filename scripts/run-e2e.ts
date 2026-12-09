import { Glob } from 'bun'

const glob = new Glob('cypress/e2e/**/*.cy.ts')
const specFiles: string[] = []

for await (const specFile of glob.scan()) {
	specFiles.push(specFile)
}
specFiles.sort()

const failedSpecs: string[] = []

for (const specFile of specFiles) {
	console.log(`\nRunning E2E spec: ${specFile}`)
	const subprocess = Bun.spawn(
		['bunx', 'cypress', 'run', '--browser', 'chromium', '--spec', specFile],
		{
			stdio: ['inherit', 'inherit', 'inherit'],
			env: process.env,
		},
	)
	const exitCode = await subprocess.exited
	if (exitCode !== 0) {
		failedSpecs.push(specFile)
	}
}

if (failedSpecs.length > 0) {
	console.error(`\nFailed E2E specs (${failedSpecs.length}):`)
	for (const failedSpec of failedSpecs) {
		console.error(`  - ${failedSpec}`)
	}
	process.exit(1)
}

console.log(`\nAll ${specFiles.length} E2E specs passed!`)
