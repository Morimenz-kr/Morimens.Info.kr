import fs from 'node:fs/promises';
import path from 'node:path';

export const STORY_UI_FILES = ['resonance-ui.json'];

function chapterHasReleaseRules(stage) {
  return stage.arc === '성신편' && stage.chapter === 7;
}

export function storyPublication({ index, maps, release }, now = Date.now()) {
  const stages = index.stages.filter(stage => {
    if (stage.combatCount <= 0 || !Number.isSafeInteger(stage.combatCount)) return false;
    const rule = release.stages?.[stage.id];
    if (!rule) return !chapterHasReleaseRules(stage);
    return Number.isSafeInteger(rule.opensAt) && rule.opensAt > 0 && now >= rule.opensAt * 1000;
  });
  const stageIds = new Set(stages.map(stage => String(stage.id)));
  const visibleEntries = entries => Object.fromEntries(Object.entries(entries ?? {}).filter(([id]) => stageIds.has(id)));
  return {
    stageIds,
    index: { ...index, stages },
    maps: { ...maps, stages: visibleEntries(maps.stages) },
    release: { ...release, stages: visibleEntries(release.stages) },
  };
}

export async function readStoryPublication(directory, now = Date.now()) {
  const read = async name => JSON.parse(await fs.readFile(path.join(directory, `${name}.json`), 'utf8'));
  const [index, maps, release] = await Promise.all(['index', 'maps', 'release'].map(read));
  return storyPublication({ index, maps, release }, now);
}
