import { defineConfig } from 'eslint/config'
import { builtinRules } from 'eslint/use-at-your-own-risk'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

// A path through an `_archive` folder. esquery regexes cannot contain a slash, so it is written \x2F.
const ARCHIVE_PATH = '(^|\\x2F)_archive(\\x2F|$)'
const ARCHIVE_MESSAGE = 'Files in an _archive folder are replaced code; import the current version instead.'

// Raw design values in sx or style skip the theme (docs/DESIGN.md).
const SX = 'JSXAttribute[name.name=/^(sx|style)$/]'
const NAMED_COLOR = '^(white|black|red|green|blue|yellow|orange|purple|pink|gray|grey)$'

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
    },
  },
  {
    // Archived files are out of the build; nothing outside an `_archive/` folder may use them,
    // whether through import, import() or require().
    files: ['**/*.{ts,tsx,js,jsx,mjs,cjs}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ regex: '(^|/)_archive(/|$)', message: ARCHIVE_MESSAGE }] }],
      'no-restricted-syntax': [
        'error',
        { selector: `ImportExpression[source.value=/${ARCHIVE_PATH}/]`, message: ARCHIVE_MESSAGE },
        { selector: `CallExpression[callee.name="require"][arguments.0.value=/${ARCHIVE_PATH}/]`, message: ARCHIVE_MESSAGE },
      ],
    },
  },
  {
    // no-restricted-syntax again under its own name: in flat config the last setting of a rule
    // replaces earlier ones, so these warnings and the errors above need separate rules.
    files: ['**/*.{tsx,jsx}'],
    plugins: { design: { rules: { 'raw-values-in-sx': builtinRules.get('no-restricted-syntax') } } },
    rules: {
      'design/raw-values-in-sx': [
        'warn',
        {
          selector: `${SX} :matches(Literal[value=/#[0-9a-fA-F]{3,8}\\b/], TemplateElement[value.raw=/#[0-9a-fA-F]{3,8}\\b/])`,
          message: 'Use a theme palette colour instead of a hex literal in sx or style.',
        },
        {
          selector: `${SX} :matches(Literal[value=/\\b(rgba?|hsla?)\\(/], TemplateElement[value.raw=/\\b(rgba?|hsla?)\\(/])`,
          message: 'Use a theme palette colour (or alpha() of one) instead of an rgb or hsl colour in sx or style.',
        },
        {
          // A value, or either branch of a ternary or && / || on it.
          selector: `${SX} Property > Literal.value[value=/${NAMED_COLOR}/i], ${SX} Property > :matches(ConditionalExpression, LogicalExpression) > Literal[value=/${NAMED_COLOR}/i]`,
          message: 'Use a theme palette colour instead of a named colour in sx or style.',
        },
        {
          selector: `${SX} Property[key.name="fontSize"] > Literal.value, ${SX} Property[key.name="fontSize"] > ObjectExpression > Property > Literal.value`,
          message: 'Use a Typography variant (or the typography key in sx) instead of a literal font size in sx or style.',
        },
      ],
    },
  },
])

export default eslintConfig
