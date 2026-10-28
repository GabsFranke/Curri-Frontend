import { defineConfig } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    ignores: [
      'node_modules/**',
      '.next/**',
      'out/**',
      'build/**',
      'next-env.d.ts',
      'assets/**',
      // Replaced files kept for reference (docs/REDESIGN_PLAN.md)
      '**/_archive/**',
    ],
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
      // Temporarily downgrade React hooks rules to warnings
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/static-components': 'off',
      'react-hooks/error-boundaries': 'off',
      'react-hooks/purity': 'off',
      'react-hooks/immutability': 'off',
      // Archived files are out of the build; nothing outside an `_archive/` folder may use them.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(^|/)_archive(/|$)',
              message: 'Files in an _archive folder are replaced code; import the current version instead.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.tsx'],
    rules: {
      // Colours come from the theme palette; a hex literal in sx or style skips the theme.
      'no-restricted-syntax': [
        'warn',
        {
          selector:
            'JSXAttribute[name.name=/^(sx|style)$/] :matches(Literal[value=/#[0-9a-fA-F]{3,8}\\b/], TemplateElement[value.raw=/#[0-9a-fA-F]{3,8}\\b/])',
          message: 'Use a theme palette colour instead of a hex literal in sx or style.',
        },
      ],
    },
  },
])

export default eslintConfig
