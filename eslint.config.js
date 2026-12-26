import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import sonarjs from 'eslint-plugin-sonarjs';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Rules that protect playback and the layers of the app. Each one is proven to
 * work in architecture/architecture.test.ts.
 */
const NO_OTHER_AUDIO = [
  {
    selector: "NewExpression:matches([callee.name='Audio'], [callee.property.name='Audio'])",
    message: 'Background playback on iOS needs the single <audio> of PlayerContext.',
  },
  {
    selector: "CallExpression[callee.property.name='createElement'] > Literal[value='audio']",
    message: 'Background playback on iOS needs the single <audio> of PlayerContext.',
  },
  {
    selector: "MemberExpression[property.name='serviceWorker']",
    message: 'A service worker breaks the Range requests of the audio in Safari.',
  },
];
const NO_CLOCK = {
  selector: "NewExpression[callee.name='Date'][arguments.length=0]",
  message: 'The current time comes from outside the domain.',
};
const NO_AUDIO_ELEMENT = {
  selector: "JSXOpeningElement[name.name='audio']",
  message: 'There must be exactly one <audio>, in PlayerContext.',
};

const useLayer = (name, layer) => ({ name, message: `Use ${layer} instead.` });
const NO_WEB_AUDIO = ['AudioContext', 'webkitAudioContext'].map((name) => ({
  name,
  message: 'Web Audio stops in background on iOS.',
}));
const NO_STORAGE = ['localStorage', 'sessionStorage', 'indexedDB'].map((name) =>
  useLayer(name, 'platform/storage'),
);
const NO_NETWORK = ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource'].map((name) =>
  useLayer(name, 'the api layer'),
);

/** The same globals, written as window.x or globalThis.x. */
const viaWindow = (rules) =>
  ['window', 'globalThis', 'self'].flatMap((object) =>
    rules.map(({ name, message }) => ({ object, property: name, message })),
  );
/** @param {{ name: string; message: string }[]} rules */
const forbidGlobals = (...rules) => ({
  'no-restricted-globals': ['error', ...rules],
  'no-restricted-properties': ['error', ...viaWindow(rules)],
});

export default tseslint.config(
  { ignores: ['dist', 'coverage'] },
  js.configs.recommended,
  sonarjs.configs.recommended,
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      complexity: ['error', 12],
      'max-depth': ['error', 3],
      'max-params': ['error', 4],
      eqeqeq: 'error',
      'no-console': 'error',
      'no-warning-comments': 'error',
      'sonarjs/cognitive-complexity': ['error', 12],
      // Shuffling songs is not cryptography
      'sonarjs/pseudo-random': 'off',
      // Types already say it, and `void promise` marks what is deliberately not awaited
      'sonarjs/void-use': 'off',
      // TypeScript and the React compiler rules already prevent changing props
      'sonarjs/prefer-read-only-props': 'off',
      // Return types are checked by TypeScript, unions included
      'sonarjs/function-return-type': 'off',
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      // An empty name or a year 0 mean the same as a missing one
      '@typescript-eslint/prefer-nullish-coalescing': [
        'error',
        { ignorePrimitives: { string: true, number: true } },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [
      jsxA11y.flatConfigs.strict,
      // Includes the rules of the React compiler
      reactHooks.configs.flat['recommended-latest'],
    ],
    languageOptions: { globals: globals.browser },
    rules: {
      'max-lines': ['error', { max: 350, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 110, skipBlankLines: true, skipComments: true }],
      'react-hooks/exhaustive-deps': 'error',
      'jsx-a11y/label-has-associated-control': ['error', { depth: 3 }],
      ...forbidGlobals(...NO_WEB_AUDIO, ...NO_STORAGE, ...NO_NETWORK),
      'no-restricted-syntax': ['error', ...NO_OTHER_AUDIO, NO_AUDIO_ELEMENT],
    },
  },
  {
    files: ['src/api/**'],
    rules: forbidGlobals(...NO_WEB_AUDIO, ...NO_STORAGE),
  },
  {
    files: ['src/platform/**'],
    rules: forbidGlobals(...NO_WEB_AUDIO, ...NO_NETWORK),
  },
  {
    files: ['src/domain/**'],
    ignores: ['**/*.test.ts'],
    rules: {
      // Pure code: same input, same output. Time and browser come from outside.
      'no-restricted-globals': [
        'error',
        ...NO_WEB_AUDIO,
        ...NO_STORAGE,
        ...NO_NETWORK,
        ...['window', 'document', 'navigator', 'globalThis', 'self'],
      ],
      'no-restricted-properties': ['error', { object: 'Date', property: 'now' }],
      'no-restricted-syntax': ['error', ...NO_OTHER_AUDIO, NO_AUDIO_ELEMENT, NO_CLOCK],
    },
  },
  {
    files: ['src/state/PlayerContext.tsx'],
    rules: { 'no-restricted-syntax': ['error', ...NO_OTHER_AUDIO] },
  },
  {
    files: ['**/*.test.{ts,tsx}', 'src/testing/**', 'e2e/**', 'architecture/**'],
    rules: {
      'max-lines': 'off',
      'max-lines-per-function': 'off',
      'no-restricted-globals': 'off',
      'no-restricted-properties': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/require-await': 'off',
      '@typescript-eslint/no-empty-function': 'off',
      '@typescript-eslint/no-misused-spread': 'off',
      // Does not know about expect.poll
      'sonarjs/assertions-in-tests': 'off',
      'sonarjs/no-alphabetical-sort': 'off',
    },
  },
  {
    files: ['e2e/navidrome*.ts', 'scripts/**'],
    rules: { 'no-console': 'off', 'sonarjs/no-os-command-from-path': 'off' },
  },
  {
    files: ['*.{js,ts}', '.*.js', 'scripts/**', 'e2e/**', 'architecture/**'],
    languageOptions: { globals: globals.node },
  },
);
