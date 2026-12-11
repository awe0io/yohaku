import { defineConfig } from 'taze'

export default defineConfig({
  // ignore packages from bumping
  exclude: [
    'tailwindcss',
    'crossbell',
    '@excalidraw/excalidraw',
    'eslint-plugin-react-hooks',
    'eslint-plugin-react-refresh',
    'react-native-gesture-handler',
    'react-native-screens',
    'react-native-safe-area-context',
    // Native modules must match the Expo SDK's bundledNativeModules; bump them
    // together with the expo package (verify with expo-doctor).
    'react-native-reanimated',
    'react-native-worklets',
    // pnpm-workspace.yaml overrides pin the whole lexical stack (0.54.0, the
    // @haklex 0.71 peer floor); update both overrides and manifests together.
    'lexical',
    '/@lexical/',
    // pnpm-workspace.yaml overrides pin @types/react to a single version; bump
    // the override and this entry together.
    '@types/react',
    // Yohaku carries a ~370-line native iOS patch (code-block header strip).
    // Upstream 1.1.x renamed/moved those files, so the patch no longer applies;
    // re-target it by hand before bumping past 1.0.2.
    'react-native-enriched-markdown',
    // pnpm 12.18.0's frozen-lockfile validator rejects this workspace's
    // symlinked members (each of apps/mobile, packages/{design-system,
    // dom-webview,rich-content} is listed both under its symlink path and its
    // real yohaku-oss path) with ERR_PNPM_OUTDATED_LOCKFILE for a "local
    // dependency ... is outdated", even though `pnpm install` reports the
    // lockfile is up to date. Verify `CI=true pnpm install --frozen-lockfile`
    // before bumping past 12.14.0.
    'pnpm',
  ],
  // fetch latest package info from registry without cache
  force: true,
  // write to package.json
  write: true,
  // run `npm install` or `yarn install` right after bumping
  install: true,
  // ignore paths for looking for package.json in monorepo
  // (.build holds read-only SwiftPM checkouts inside yohaku-oss's iOS module)
  ignorePaths: [
    '**/node_modules/**',
    '**/test/**',
    '**/.build/**',
    '**/.pnpm-store/**',
    '**/DerivedData/**',
  ],
  // override with different bumping mode for each package
  packageMode: {
    typescript: 'major',
  },
  // disable checking for "overrides" package.json field
  depFields: {
    overrides: false,
  },
  recursive: true,
  mode: 'latest',
})
