// Revisor automático de código (ADR 186). Pocas reglas y que marquen errores de verdad: el estilo no se discute acá.
import tseslint from 'typescript-eslint';
import hooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/.next/**', '**/dist/**', '**/.expo/**', '**/android/**', '**/ios/**', '**/next-env.d.ts', '**/test-results/**', '**/playwright-report/**', '.claude/**', 'supabase/functions/**', 'docs/**'] },
  {
    files: ['**/*.{ts,tsx,mts}'],
    extends: [tseslint.configs.base],
    // Las fotos privadas llevan `<img>` a propósito y lo dicen en el código: la regla de Next existe, apagada.
    plugins: { 'react-hooks': hooks, '@next/next': { rules: { 'no-img-element': { create: () => ({}) } } } },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
      '@typescript-eslint/no-non-null-asserted-optional-chain': 'error',
      'no-constant-condition': ['error', { checkLoops: false }],
      'no-debugger': 'error',
      'no-dupe-else-if': 'error',
      'no-duplicate-case': 'error',
      'no-self-compare': 'error',
      'no-unreachable': 'error',
      'no-unsafe-finally': 'error',
      'no-eval': 'error',
      'use-isnan': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      // Los buscadores no miran tildes ni mayúsculas (ADR 200).
      'no-restricted-syntax': ['error', {
        selector: "CallExpression[callee.property.name='includes'][callee.object.callee.property.name=/^to(Locale)?LowerCase$/]",
        message: "Para buscar usá coincideTexto de '@gior/shared': no mira tildes ni mayúsculas (ADR 200).",
      }],
    },
  },
  // En la app, todo texto lleva la letra del sistema (ADR 194).
  {
    files: ['apps/mobile/src/**/*.tsx'],
    rules: { 'no-restricted-imports': ['error', { paths: [{ name: 'react-native', importNames: ['Text', 'TextInput'], message: "Usá Text y TextInput de '@/components/texto' (ADR 194)." }] }] },
  },
  // Filas de la base sin tipos generados: deuda anotada (auditoría del 30/12, punto 9). El resto del código no puede.
  { files: ['apps/web/src/lib/datos/supabase/**/*.ts'], rules: { '@typescript-eslint/no-explicit-any': 'off' } },
);
