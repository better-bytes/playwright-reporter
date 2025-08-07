# Publishing Better Bytes Playwright Reporter to NPM

This guide explains how to publish the Better Bytes Playwright Reporter to npm.

## Prerequisites

1. **NPM Account**: You need an npm account. Create one at [npmjs.com](https://www.npmjs.com/signup)

2. **Authentication**: Login to npm from your terminal:
   ```bash
   npm login
   ```

3. **Build Tools**: Ensure TypeScript is installed and the package builds correctly.

## Package Configuration

The package is configured with:
- **Package name**: `better-bytes-playwright-reporter`
- **Public access**: The package will be publicly available
- **Version**: Currently at 1.0.0 (follows semantic versioning)

## Publishing Steps

### Method 1: Using the Publish Script (Recommended)

```bash
./publish.sh
```

This script will:
1. Check npm login status
2. Clean previous builds
3. Build the TypeScript code
4. Show what files will be published
5. Ask for confirmation
6. Publish to npm

### Method 2: Manual Publishing

1. **Build the package**:
   ```bash
   npm run clean
   npm run build
   ```

2. **Test locally** (optional):
   ```bash
   npm pack
   # This creates a .tgz file you can install locally for testing
   ```

3. **Publish to npm**:
   ```bash
   npm publish
   ```

### Method 3: Version and Publish

To bump version and publish:

```bash
# For patch release (1.0.0 -> 1.0.1)
npm version patch

# For minor release (1.0.0 -> 1.1.0)
npm version minor

# For major release (1.0.0 -> 2.0.0)
npm version major

# Then publish
npm publish
```

## Version Management

The package.json includes scripts for version management:
- `prepublishOnly`: Runs before publishing to ensure clean build
- `version`: Rebuilds after version bump
- `postversion`: Pushes tags to git (if using git)

## Testing Before Publishing

1. **Pack the package locally**:
   ```bash
   npm pack
   ```

2. **Install in a test project**:
   ```bash
   npm install ../path-to/better-bytes-playwright-reporter-1.0.0.tgz
   ```

3. **Test the integration**:
   ```javascript
   // playwright.config.ts
   export default defineConfig({
     reporter: [
       ['better-bytes-playwright-reporter', { 
         outputFile: 'test-results.json'
       }]
     ]
   });
   ```

## Post-Publishing

After successful publication:

1. **Verify on npm**: Visit https://www.npmjs.com/package/better-bytes-playwright-reporter

2. **Install and test**:
   ```bash
   npm install better-bytes-playwright-reporter
   ```

3. **Update documentation**: Update README with the correct installation command

## Troubleshooting

### Error: "You do not have permission to publish"
- Make sure you're logged in: `npm whoami`
- For scoped packages, ensure you have access to the organization

### Error: "Package name too similar to existing packages"
- Consider using a scoped name like `@your-org/package-name`

### Error: "Cannot publish over previously published version"
- Bump the version number: `npm version patch`

## Continuous Integration

For automated publishing via CI/CD:

1. **Generate npm token**:
   - Go to npmjs.com → Access Tokens → Generate New Token
   - Choose "Automation" type

2. **Add to CI secrets**:
   ```yaml
   # GitHub Actions example
   - name: Publish to npm
     env:
       NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}
     run: |
       echo "//registry.npmjs.org/:_authToken=${NODE_AUTH_TOKEN}" > ~/.npmrc
       npm publish
   ```

## Best Practices

1. **Test thoroughly** before publishing
2. **Use semantic versioning** (major.minor.patch)
3. **Update CHANGELOG** for each release
4. **Tag releases** in git
5. **Never publish sensitive data** (check .npmignore)

## Package Usage After Publishing

Users can install the package with:

```bash
npm install better-bytes-playwright-reporter
# or
yarn add better-bytes-playwright-reporter
# or
pnpm add better-bytes-playwright-reporter
```

Then use in their Playwright config:

```typescript
import { defineConfig } from '@playwright/test';

export default defineConfig({
  reporter: [
    ['better-bytes-playwright-reporter', { 
      outputFile: 'test-results.json',
      verbose: true
    }]
  ]
});
```