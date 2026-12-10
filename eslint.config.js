import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist', 'public', 'node_modules', 'scripts', 'playwright-report', 'test-results'] },
  ...tseslint.configs.recommended,
)
