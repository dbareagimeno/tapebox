/**
 * Layers, from the inside out. Each one can only use those before it, so the
 * code that matters most knows nothing about React or the screen.
 */
const LAYERS = ['domain', 'platform', 'api', 'player', 'state', 'components', 'views', 'app'];

const layerRules = LAYERS.map((layer, index) => ({
  name: `layer-${layer}`,
  comment: `${layer} can only depend on: ${LAYERS.slice(0, index + 1).join(', ')}`,
  severity: 'error',
  from: { path: `^src/${layer}/`, pathNot: '\\.test\\.tsx?$' },
  to: { path: '^src/', pathNot: `^src/(${LAYERS.slice(0, index + 1).join('|')})/` },
}));

/** @type {import('dependency-cruiser').IConfiguration} */
export default {
  forbidden: [
    ...layerRules,
    {
      name: 'player-without-network',
      comment: 'The player gets what it needs from the server through PlayerServices.',
      severity: 'error',
      from: { path: '^src/player/' },
      to: { path: '^src/api/' },
    },
    {
      name: 'ui-without-platform',
      comment: 'Components and views use the browser through the state layer.',
      severity: 'error',
      from: { path: '^src/(components|views|app)/' },
      to: { path: '^src/(platform|player)/' },
    },
    {
      name: 'core-without-react',
      comment: 'These layers must work, and be tested, without React.',
      severity: 'error',
      from: { path: '^src/(domain|platform|api|player)/' },
      to: { path: 'node_modules/(react|react-dom|lucide-react|@dnd-kit|@testing-library)/' },
    },
    {
      name: 'core-without-ui',
      comment: 'Not even their tests may need the interface. JSX would need React too.',
      severity: 'error',
      from: { path: '^src/(domain|platform|api|player)/' },
      to: {
        path: '^src/(state|components|views|app)/|^src/(domain|platform|api|player)/.*\\.tsx$',
      },
    },
    {
      name: 'known-folder-used',
      comment: 'Every module belongs to a layer.',
      severity: 'error',
      from: {},
      to: { path: `^src/(?!(${LAYERS.join('|')}|testing)/)` },
    },
    {
      name: 'known-folder',
      comment: 'Every module belongs to a layer.',
      severity: 'error',
      from: { path: `^src/(?!(${LAYERS.join('|')}|testing)/)` },
      to: {},
    },
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
    {
      name: 'no-orphans',
      severity: 'error',
      from: { orphan: true, path: '^src/', pathNot: '\\.d\\.ts$' },
      to: {},
    },
    {
      name: 'no-test-imports',
      severity: 'error',
      from: { path: '^src/', pathNot: '\\.test\\.tsx?$' },
      to: { path: '^src/testing/|\\.test\\.tsx?$' },
    },
    {
      name: 'no-dev-dependencies',
      severity: 'error',
      from: { path: '^src/', pathNot: '\\.test\\.tsx?$' },
      to: { dependencyTypes: ['npm-dev', 'npm-no-pkg', 'npm-unknown'], pathNot: '@types/' },
    },
    { name: 'no-unresolvable', severity: 'error', from: {}, to: { couldNotResolve: true } },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.json' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      extensions: ['.ts', '.tsx', '.js', '.css'],
      exportsFields: ['exports'],
      conditionNames: ['import', 'default'],
    },
  },
};
