import reactPlugin from 'eslint-plugin-react'
import hooksPlugin from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default [
	{
		ignores: [
			'public/',
			'node_modules/',
			'android/',
			'.worktrees/',
			'src/docs/registry.generated.ts',
			'*.config.js',
			'*.config.mjs',
		],
	},
	...tseslint.configs.recommended,
	{
		files: ['**/*.{js,jsx,ts,tsx}'],
		plugins: {
			react: reactPlugin,
			'react-hooks': hooksPlugin,
		},
		rules: {
			...reactPlugin.configs.recommended.rules,
			...hooksPlugin.configs.recommended.rules,
			'react/react-in-jsx-scope': 'off',
			'@typescript-eslint/no-explicit-any': 'off',
			'@typescript-eslint/no-unused-vars': [
				'warn',
				{ argsIgnorePattern: '^_' },
			],
			'@typescript-eslint/no-unused-expressions': 'off',
			'@typescript-eslint/no-non-null-asserted-optional-chain': 'warn',
			'react-hooks/refs': 'warn',
			'react-hooks/set-state-in-effect': 'warn',
			'prefer-const': 'warn',
		},
		settings: {
			react: {
				version: 'detect',
			},
		},
	},
]
