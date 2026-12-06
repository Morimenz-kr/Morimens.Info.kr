import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createReleaseBundle, readDatasets, releaseSummary } from './firebase-data-core.mjs';
import { validateDzoneContent } from './validate-dzone-content.mjs';
import { buildAccountClient } from './build-account-client.mjs';
import { readStoryPublication, STORY_UI_FILES } from './story-publication.mjs';

const ROOT_FILES = Object.freeze([
  '.nojekyll',
  'covenant_simulator.html',
  'detail.html',
  'dzone_info.html',
  'story_info.html',
  'dzone_clears.html',
  'index.html',
  'inventory_checker.html',
  'links.html',
  'list.html',
  'party_builder.html',
  'payment_efficiency.html',
  'relic_info.html',
  'rerun_schedule.html'
]);
const SITE_DIRECTORIES = Object.freeze(['config', 'css', 'data', 'images', 'js']);
const DEPLOY_EXCLUDED_EXTENSIONS = new Set(['.zip', '.7z', '.rar']);

function getArgument(name, fallback = null) {
  const index = process.argv.indexOf(name);
  if (index === -1) return fallback;
  const value = process.argv[index + 1];
  if (!value || value.startsWith('--')) throw new Error(`${name} 값이 필요합니다.`);
  return value;
}

export function assertArtifactPath(rootDirectory, targetDirectory, artifactRootDirectory = null) {
  const generatedRoot = path.resolve(rootDirectory, '.generated');
  const allowedRoot = artifactRootDirectory ? path.resolve(artifactRootDirectory) : generatedRoot;
  if (artifactRootDirectory) {
    if (!path.isAbsolute(artifactRootDirectory) || allowedRoot === path.parse(allowedRoot).root) {
      throw new Error('외부 아티팩트 루트는 드라이브 루트가 아닌 절대 경로여야 합니다.');
    }
    const insideSource = path.relative(rootDirectory, allowedRoot);
    const containsSource = path.relative(allowedRoot, rootDirectory);
    if (allowedRoot !== generatedRoot && ((!insideSource.startsWith('..') && !path.isAbsolute(insideSource)) || (!containsSource.startsWith('..') && !path.isAbsolute(containsSource)))) {
      throw new Error('외부 아티팩트 루트는 소스 저장소와 겹칠 수 없습니다.');
    }
  }
  const resolvedTarget = path.resolve(targetDirectory);
  const relative = path.relative(allowedRoot, resolvedTarget);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`Pages 출력 경로는 ${artifactRootDirectory ? '명시한 아티팩트 루트' : '.generated'} 내부여야 합니다: ${resolvedTarget}`);
  }
}

async function pathExists(filePath) {
  return fs.access(filePath).then(() => true, () => false);
}

export async function validateDzoneSnapshots(dataDirectory) {
  const files = (await fs.readdir(dataDirectory)).filter(name => /^dzone_(?:current|season\d+)\.json$/.test(name)).sort();
  for (const name of files) {
    try {
      validateDzoneContent(JSON.parse(await fs.readFile(path.join(dataDirectory, name), 'utf8')));
    } catch (error) {
      throw new Error(`${name}: ${error.message}`, { cause: error });
    }
  }
  return files;
}

export async function preparePagesArtifact(options = {}) {
  const rootDirectory = path.resolve(options.rootDirectory ?? path.join(import.meta.dirname, '..'));
  const outputDirectory = path.resolve(options.outputDirectory ?? path.join(rootDirectory, '.generated/site'));
  const dataSource = options.dataSource ?? process.env.SITE_DATA_SOURCE ?? 'repository';
  if (!['repository', 'firestore'].includes(dataSource)) {
    throw new Error(`지원하지 않는 SITE_DATA_SOURCE입니다: ${dataSource}`);
  }
  const artifactRootDirectory = options.artifactRootDirectory ?? null;
  assertArtifactPath(rootDirectory, outputDirectory, artifactRootDirectory);
  const sourceDataDirectory = path.join(rootDirectory, 'data');
  const story = await readStoryPublication(path.join(sourceDataDirectory, 'story'), options.storyNow);
  // Preview sources are validated locally but must not become public files.
  await validateDzoneSnapshots(sourceDataDirectory);
  const publishedPeriod = Number(JSON.parse(await fs.readFile(path.join(sourceDataDirectory, 'dzone_current.json'), 'utf8')).period);
  if (!Number.isSafeInteger(publishedPeriod) || publishedPeriod <= 0) throw new Error('현재 공개 융재금구 기수를 확인할 수 없습니다.');

  const tempDirectory = path.join(
    path.dirname(outputDirectory),
    `.site-build-${process.pid}-${Date.now()}`
  );
  await fs.rm(tempDirectory, { recursive: true, force: true });
  await fs.mkdir(tempDirectory, { recursive: true });

  try {
    for (const fileName of ROOT_FILES) {
      const source = path.join(rootDirectory, fileName);
      if (await pathExists(source)) await fs.copyFile(source, path.join(tempDirectory, fileName));
    }
    for (const directory of SITE_DIRECTORIES) {
      await fs.cp(
        path.join(rootDirectory, directory),
        path.join(tempDirectory, directory),
        {
          recursive: true,
          filter: source => {
            const relative = path.relative(rootDirectory, source).split(path.sep).join('/');
            if (relative === 'data/story') return false;
            const season = relative.match(/^data\/dzone_(?:maps_)?season(\d+)\.json$/);
            return !(season && Number(season[1]) > publishedPeriod)
              && !source.endsWith('.test.cjs') && !DEPLOY_EXCLUDED_EXTENSIONS.has(path.extname(source).toLowerCase());
          }
        }
      );
    }

    const outputStory = path.join(tempDirectory, 'data/story');
    await fs.mkdir(path.join(outputStory, 'stages'), { recursive: true });
    await Promise.all([
      ...['index', 'maps', 'release'].map(name => fs.writeFile(path.join(outputStory, `${name}.json`), JSON.stringify(story[name]))),
      ...STORY_UI_FILES.map(name => fs.copyFile(path.join(sourceDataDirectory, 'story', name), path.join(outputStory, name))),
      ...[...story.stageIds].map(id => fs.copyFile(path.join(sourceDataDirectory, 'story/stages', `${id}.json`), path.join(outputStory, 'stages', `${id}.json`))),
    ]);

    await buildAccountClient(rootDirectory, path.join(tempDirectory, 'js/firebase-sdk.generated.mjs'));
    let summary;
    if (dataSource === 'firestore') {
      const firestore = await import('./firebase-data.mjs');
      const context = firestore.initializeFirestore({ projectId: options.projectId });
      try {
        summary = await firestore.exportRelease(
          context.db,
          path.join(tempDirectory, 'data'),
          options.releaseId ?? null
        );
      } finally {
        const { deleteApp } = await import('firebase-admin/app');
        await deleteApp(context.app);
      }
    } else {
      const source = await readDatasets(path.join(rootDirectory, 'data'));
      summary = releaseSummary(createReleaseBundle(source));
    }

    const catalogPath = path.join(tempDirectory, 'data/dzone_season_catalog.json');
    if (await pathExists(catalogPath)) {
      const catalog = JSON.parse(await fs.readFile(catalogPath, 'utf8'));
      if (Array.isArray(catalog.seasons)) catalog.seasons = catalog.seasons.filter(season => Number(season.period) <= publishedPeriod);
      await fs.writeFile(catalogPath, JSON.stringify(catalog, null, 2) + '\n');
    }
    await validateDzoneSnapshots(path.join(tempDirectory, 'data'));
    const outputData = await readDatasets(path.join(tempDirectory, 'data'));
    const outputBundle = createReleaseBundle(outputData);
    if (outputBundle.checksum !== summary.checksum) {
      throw new Error('Pages 아티팩트 데이터 체크섬이 선택한 릴리스와 일치하지 않습니다.');
    }

    await fs.writeFile(path.join(tempDirectory, '.data-release.json'), `${JSON.stringify({
      dataSource,
      releaseId: outputBundle.releaseId,
      schemaVersion: outputBundle.schemaVersion,
      checksum: outputBundle.checksum,
      generatedAt: new Date().toISOString()
    }, null, 2)}\n`, 'utf8');

    assertArtifactPath(rootDirectory, outputDirectory, artifactRootDirectory);
    await fs.rm(outputDirectory, { recursive: true, force: true });
    try {
      await fs.rename(tempDirectory, outputDirectory);
    } catch (error) {
      if (process.platform !== 'win32' || error.code !== 'EPERM') throw error;
      // OneDrive can reject directory renames even when copying the validated
      // artifact succeeds. Both paths stay inside the validated artifact root.
      await fs.cp(tempDirectory, outputDirectory, { recursive: true });
      await fs.rm(tempDirectory, { recursive: true, force: true });
    }
    return { dataSource, outputDirectory, ...releaseSummary(outputBundle) };
  } catch (error) {
    await fs.rm(tempDirectory, { recursive: true, force: true });
    throw error;
  }
}

async function runCommand() {
  const rootDirectory = path.resolve(getArgument('--root', path.join(import.meta.dirname, '..')));
  const outputDirectory = path.resolve(getArgument('--out', path.join(rootDirectory, '.generated/site')));
  const dataSource = getArgument('--data-source', process.env.SITE_DATA_SOURCE ?? 'repository');
  const projectId = getArgument('--project', process.env.FIREBASE_PROJECT_ID ?? null);
  const releaseId = getArgument('--release');
  const artifactRootDirectory = getArgument('--artifact-root');
  const result = await preparePagesArtifact({
    rootDirectory,
    outputDirectory,
    dataSource,
    projectId,
    releaseId,
    artifactRootDirectory
  });
  console.log(JSON.stringify(result, null, 2));
}

const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  runCommand().catch(error => {
    console.error(error.stack || error.message || error);
    process.exitCode = 1;
  });
}
