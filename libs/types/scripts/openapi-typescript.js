#!/usr/bin/env node
const fs = require('fs');
const fsPromises = require('fs/promises');
const path = require('path');
const { spawnSync } = require('child_process');
const OpenAPI = require('openapi-typescript-codegen');
const YAML = require('js-yaml');

const { rimraf, copyDir, fixCoreReferences } = require('./openapi-utils');
const { fixConditionType } = require('./fix-condition-type');
const { fixDeviceSystemInfo } = require('./fix-device-system-info');

const CORE_API = 'core';
const ALPHA_CORE_API = 'alphacore';
const IMAGEBUILDER_API = 'imagebuilder';

const DEFAULT_REMOTE = 'flightctl/flightctl';
const DEFAULT_BRANCH = 'main';

// Spec path for each API, used both to preflight the source and to build the config in generateTypes
const SPEC_APIS = {
  [CORE_API]: 'core/v1beta1',
  [ALPHA_CORE_API]: 'core/v1alpha1',
  [IMAGEBUILDER_API]: 'imagebuilder/v1alpha1',
};

const printUsage = () => {
  console.log(`Usage: node ./scripts/openapi-typescript.js [--remote <remote>] [--branch <branch>]

Options:
  --remote  flightctl repo to fetch the OpenAPI spec from. Accepts an
            "owner/repo" slug or a github.com URL (https or SSH).
            Default: ${DEFAULT_REMOTE}
  --branch  Branch, tag, or ref to fetch from (e.g. main, release-1.5,
            feature/my-branch, pull/123/head). Default: ${DEFAULT_BRANCH}
  -h, --help  Show this help.
  --build   Run the tsc build after generating types. Used by gen-types:from.`);
};

const parseArgs = (argv) => {
  const options = { remote: DEFAULT_REMOTE, branch: DEFAULT_BRANCH, build: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const eqIndex = arg.indexOf('=');
    const flag = eqIndex === -1 ? arg : arg.slice(0, eqIndex);
    const readValue = () => {
      if (eqIndex !== -1) {
        return arg.slice(eqIndex + 1);
      }
      i += 1;
      if (i >= argv.length) {
        throw new Error(`Missing value for ${flag}`);
      }
      return argv[i];
    };
    switch (flag) {
      case '--remote':
        options.remote = readValue();
        break;
      case '--branch':
        options.branch = readValue();
        break;
      case '--build':
        options.build = true;
        break;
      case '-h':
      case '--help':
        printUsage();
        process.exit(0);
        break;
      default:
        throw new Error(`Unknown option: ${arg}. Run with --help for usage.`);
    }
  }
  return options;
};

const resolveRepoSlug = (remote) => {
  const patterns = [
    /^git@github\.com:([^/]+)\/(.+?)(\.git)?\/?$/,
    /^https?:\/\/github\.com\/([^/]+)\/(.+?)(\.git)?\/?$/,
    /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/,
  ];
  for (const pattern of patterns) {
    const match = remote.match(pattern);
    if (match) {
      return `${match[1]}/${match[2].replace(/\.git$/, '')}`;
    }
  }
  throw new Error(
    `Unsupported remote: "${remote}". Use an "owner/repo" slug or a github.com URL (https://github.com/owner/repo or git@github.com:owner/repo.git).`,
  );
};

const encodeRef = (ref) => ref.split('/').map(encodeURIComponent).join('/');

const getSwaggerUrl = (api, { remote, branch }) => {
  return `https://raw.githubusercontent.com/${resolveRepoSlug(remote)}/${encodeRef(branch)}/api/${api}/openapi.yaml`;
};

// Verify the remote repo and ref exist and serve all specs before touching the filesystem
const validateSource = async (source) => {
  const slug = resolveRepoSlug(source.remote);
  for (const api of Object.values(SPEC_APIS)) {
    const url = getSwaggerUrl(api, source);
    const response = await fetch(url, { method: 'HEAD' });
    if (!response.ok) {
      throw new Error(
        `Failed to fetch ${api} spec (HTTP ${response.status}). Check that the remote "${slug}" and ref "${source.branch}" exist.`,
      );
    }
  }
  console.log(`✅ Remote ${slug} ref "${source.branch}" verified.`);
};

const processJsonAPI = (jsonString) => {
  const json = YAML.load(jsonString);
  if (json.components) {
    Object.keys(json.components.schemas).forEach((key) => {
      const schema = json.components.schemas[key];
      if (schema && typeof schema.type === 'undefined') {
        schema.type = 'object';
      }
    });
  }
  return json;
};

// Generate types from OpenAPI spec
async function generateTypes(mode, source) {
  const config = {
    [CORE_API]: {
      swaggerUrl: getSwaggerUrl(SPEC_APIS[CORE_API], source),
      output: path.resolve(__dirname, '../tmp-types'),
      finalDir: path.resolve(__dirname, '../models'),
    },
    [ALPHA_CORE_API]: {
      swaggerUrl: getSwaggerUrl(SPEC_APIS[ALPHA_CORE_API], source),
      output: path.resolve(__dirname, '../tmp-alpha-types'),
      finalDir: path.resolve(__dirname, '../alpha/models'),
      coreRef: 'v1beta1_openapi_yaml_components_schemas',
      outputDir: path.resolve(__dirname, '../alpha'),
    },
    [IMAGEBUILDER_API]: {
      swaggerUrl: getSwaggerUrl(SPEC_APIS[IMAGEBUILDER_API], source),
      output: path.resolve(__dirname, '../tmp-imagebuilder-types'),
      finalDir: path.resolve(__dirname, '../imagebuilder/models'),
      coreRef: 'core_v1beta1_openapi_yaml_components_schemas',
      outputDir: path.resolve(__dirname, '../imagebuilder'),
    },
  };

  if (!config[mode]) {
    throw new Error(`Unknown mode: ${mode}. Use 'core' or 'imagebuilder'`);
  }

  const { swaggerUrl, output, finalDir } = config[mode];

  console.log(`Fetching ${mode} OpenAPI spec from ${swaggerUrl} (remote: ${source.remote}, branch: ${source.branch})...`);
  const response = await fetch(swaggerUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${mode} OpenAPI spec from ${swaggerUrl} (HTTP ${response.status})`);
  }
  const data = await response.text();

  console.log(`Generating ${mode} types...`);
  await OpenAPI.generate({
    input: processJsonAPI(data),
    output,
    exportCore: false,
    exportServices: false,
    exportModels: true,
    exportSchemas: false,
    indent: '2',
  });

  if (mode === CORE_API) {
    // Copy the flightctl API types to their final location
    await rimraf(finalDir);
    await copyDir(output, path.resolve(__dirname, '..'));
    await rimraf(output);

    console.log('Fixing ConditionType enum (duplicate OpenAPI enum values)...');
    const conditionType = await fixConditionType(data);
    console.log(`✅ ConditionType fixed (${conditionType.varnames.length} entries)`);

    console.log('Fixing DeviceSystemInfo (named properties + string additionalProperties)...');
    const deviceSystemInfo = await fixDeviceSystemInfo(data);
    console.log(`✅ DeviceSystemInfo fixed (${deviceSystemInfo.properties.length} named properties)`);
  } else {
    // Image builder and alpha types need to be fixed before they can be moved to their final location
    await rimraf(finalDir);
    const modelsDir = path.join(output, 'models');
    if (fs.existsSync(modelsDir)) {
      await copyDir(modelsDir, finalDir);
    }
    console.log(`Fixing references to core API types...`);
    await fixCoreReferences(finalDir, config[mode].coreRef);

    // Copy the generated index.ts to imagebuilder/index.ts
    const indexPath = path.join(output, 'index.ts');
    if (fs.existsSync(indexPath)) {
      if (!fs.existsSync(config[mode].outputDir)) {
        fs.mkdirSync(config[mode].outputDir, { recursive: true });
      }
      await fsPromises.copyFile(indexPath, path.join(config[mode].outputDir, 'index.ts'));
    }
    await rimraf(output);
  }
}

async function main() {
  try {
    const source = parseArgs(process.argv.slice(2));

    // Validate the remote and ref before deleting any existing generated files
    await validateSource(source);

    const rootDir = path.resolve(__dirname, '..');

    // Clean up existing directories
    console.log('Cleaning up existing directories...');
    await Promise.all([
      rimraf(path.join(rootDir, 'models')),
      rimraf(path.join(rootDir, 'imagebuilder')),
      rimraf(path.join(rootDir, 'tmp-types')),
      rimraf(path.join(rootDir, 'tmp-imagebuilder-types')),
    ]);

    console.log('Generating types...');
    await generateTypes(CORE_API, source);
    await generateTypes(ALPHA_CORE_API, source);
    await generateTypes(IMAGEBUILDER_API, source);

    console.log('✅ Type generation complete!');

    if (source.build) {
      console.log('Building types...');
      const result = spawnSync('npm', ['run', 'build'], {
        cwd: path.resolve(__dirname, '..'),
        stdio: 'inherit',
      });
      if (result.status !== 0) {
        throw new Error('Build failed');
      }
    }
  } catch (error) {
    console.error('❌ Error generating types:', error);
    process.exit(1);
  }
}

void main();
