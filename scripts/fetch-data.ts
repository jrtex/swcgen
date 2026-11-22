/**
 * Downloads SW5e rules data from the public API into src/data/raw/*.json.
 * Run with: npm run fetch-data
 */
import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const API = 'https://sw5eapi.azurewebsites.net/api';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/data/raw');

const STRIP = new Set(['partitionKey', 'rowKey', 'timestamp', 'eTag', 'imageUrls', 'imageUrlsJson']);

// endpoint -> fields to keep (undefined = keep all non-stripped, non-*Json fields)
const ENDPOINTS: Record<string, string[] | undefined> = {
  species: ['name', 'skinColorOptions', 'hairColorOptions', 'eyeColorOptions', 'distinctions', 'heightAverage', 'heightRollMod', 'weightAverage', 'weightRollMod', 'homeworld', 'language', 'traits', 'contentType', 'contentSource'],
  class: ['name', 'summary', 'primaryAbility', 'levelChanges', 'hitDiceDieType', 'hitPointsAtFirstLevel', 'hitPointsAtFirstLevelNumber', 'armorProficiencies', 'weaponProficiencies', 'toolProficiencies', 'savingThrows', 'skillChoices', 'numSkillChoices', 'skillChoicesList', 'classFeatureText', 'casterType', 'contentType', 'contentSource'],
  background: ['name', 'flavorText', 'skillProficiencies', 'toolProficiencies', 'languages', 'suggestedCharacteristics', 'featureName', 'featureText', 'featOptions', 'personalityTraitOptions', 'idealOptions', 'bondOptions', 'flawOptions', 'contentType', 'contentSource'],
  feat: ['name', 'prerequisite', 'text', 'attributesIncreased', 'contentType', 'contentSource'],
  power: ['name', 'powerType', 'prerequisite', 'level', 'castingPeriodText', 'range', 'duration', 'concentration', 'forceAlignment', 'description', 'contentType', 'contentSource'],
  maneuvers: undefined,
  fightingStyle: undefined,
  fightingMastery: ['name', 'text', 'contentType', 'contentSource'],
  lightsaberForm: ['name', 'description', 'contentType', 'contentSource'],
  archetype: ['name', 'className', 'text', 'text2', 'leveledTable', 'casterRatio', 'casterType', 'contentType', 'contentSource'],
  skills: ['name', 'baseAttribute'],
};

// Only core species/backgrounds/archetypes are ever enabled; keep the bundle small.
const CORE_ONLY = new Set(['species', 'background', 'archetype']);

function clean(rec: Record<string, unknown>, keep?: string[]) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (STRIP.has(k) || k.endsWith('Json') || k.endsWith('Enum')) continue;
    if (keep && !keep.includes(k)) continue;
    out[k] = v;
  }
  return out;
}

await mkdir(OUT, { recursive: true });
for (const [ep, keep] of Object.entries(ENDPOINTS)) {
  const res = await fetch(`${API}/${ep}`);
  if (!res.ok) throw new Error(`${ep}: HTTP ${res.status}`);
  const data = (await res.json()) as Record<string, unknown>[];
  const filtered = CORE_ONLY.has(ep) ? data.filter((r) => r.contentType === 'Core') : data;
  const cleaned = filtered.map((r) => clean(r, keep)).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  await writeFile(path.join(OUT, `${ep}.json`), JSON.stringify(cleaned, null, 1) + '\n');
  console.log(`${ep}: ${cleaned.length}`);
}
