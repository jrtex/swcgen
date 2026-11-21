# SW5e Character Builder — MVP Plan

## Context
The user wants a web app that walks a player through building a **level-1 Star Wars 5e (SW5e)** character: species, class, ability scores, background, feat, powers and details, ending in a character sheet. `swcgen/` is currently empty. Rules content comes from the public SW5e API (`https://sw5eapi.azurewebsites.net/api/*`, verified live). It has class data with structured fields, but **species traits and background choices are prose only**, so their mechanics must be hand-encoded in an overlay.

## Decisions (from grilling)
| Topic | Decision |
|---|---|
| Architecture | Static SPA, no backend. localStorage **roster of multiple characters** (autosave, new/duplicate/delete) + JSON export/import |
| Data | **Snapshot + overlay**: build-time script downloads the API into committed JSON; hand-written TS overlay adds structured mechanics |
| Level | **Level 1 only** (model kept extensible) |
| Species | Enabled: **Human, Twi'lek, Wookiee, Zabrak**. Other core species show as disabled "coming soon" |
| Classes | All 10 (Berserker, Consular, Engineer, Fighter, Guardian, Monk, Operative, Scholar, Scout, Sentinel) |
| Backgrounds | All **core (PHB)** backgrounds |
| Ability scores | **Manual entry only** (validate 3–18 base; show species bonuses + modifiers live) |
| Equipment | **Ignored entirely.** AC shown as unarmored (10 + Dex, or class Unarmored Defense for Berserker/Monk), labeled as such |
| Class L1 choices | Real pickers: skills, Fighter **Fighting Style**, Operative **Expertise** (2 skills), Scholar **1 maneuver** (`/api/maneuvers`) |
| Powers | Full picker for L1 casters: Consular (9 Force known), Guardian (5), Sentinel (7), Engineer (6 Tech). Counts and Force/Tech points come from `levelChanges["1"]`. Levels 0 (at-will) and 1, Force alignment filter. Scout has no L1 powers |
| Feat | One L1 feat, **any feat freely**. The background's feat table is shown as a suggestion. Prerequisites show as a warning badge, not a block. Feats that grant an ability increase choice get a sub-picker |
| Sources | PHB by default. Global **"Include Expanded Content"** toggle widens feat and power lists |
| Details | Free text: name, personality traits/ideal/bond/flaw, appearance (age/height/weight/skin/hair/eyes), alignment, backstory. Background suggested characteristics and species appearance options appear as read-only hints |
| Output | On-screen sheet, print stylesheet (Save as PDF), JSON export/import |
| UX | Stepped wizard with free navigation and a "needs attention" marker on each step, plus a live summary sidebar (drawer on mobile) |
| Stack | React 18 + TypeScript + Vite, Zustand (persist), Tailwind, Vitest |
| Theme | Dark sci-fi "datapad" look with a light toggle and original styling (no official SW branding or fonts) |
| Repo/deploy | **Nothing.** No git init, no deploy config |

## Project layout
```
swcgen/
  scripts/fetch-data.ts        # downloads API → src/data/raw/*.json (species, class, background, feat, power, maneuvers, fightingStyle, skills); strips partitionKey/eTag/etc.
  src/data/raw/*.json          # committed snapshot
  src/data/overlay/
    species.ts                 # Human, Twi'lek, Wookiee, Zabrak: ASI (fixed or choice), speed, size, languages, skill/tool/weapon choices, traits list
    backgrounds.ts             # per core background: skill picks {choose n from [...]}/fixed, tool picks, language count
    feats.ts                   # ASI-granting feats: {choose 1 of [Str, Dex], +1}; parsed from attributesIncreased where possible
  src/data/index.ts            # merges raw + overlay into typed catalogs; `enabled` flag per species/background
  src/rules/                   # pure functions, no React
    abilities.ts               # final scores = base + species + feat; modifiers
    proficiencies.ts           # merge saves/skills/tools/weapons/armor/languages from class+species+bg+feat; dedupe; expertise
    derived.ts                 # HP (hitPointsAtFirstLevelNumber + Con), prof bonus +2, initiative, unarmored AC, passive Perception, speed, power save DC/attack (Force: Wis or Cha per alignment, Tech: Int), Force/Tech points
    powers.ts                  # known counts per class at L1, eligible list (type, level ≤ 1, alignment, source toggle)
    validation.ts              # per-step completeness → "needs attention" + sheet warnings
  src/model/character.ts       # Character type (stores choices only; everything else is derived) + schemaVersion
  src/store/                   # Zustand: roster, activeId, settings (EC toggle, theme); persist middleware; import/export helpers
  src/components/
    steps/  SpeciesStep, ClassStep, AbilitiesStep, BackgroundStep, FeatStep, PowersStep, DetailsStep
    sheet/  CharacterSheet (+ print.css)
    shared/ StepBar, SummarySidebar, ChoicePicker (choose-n with limits), RichText (markdown from API), WarningBadge
  src/pages/  Roster (home), Builder, Sheet
```

## Key design points
- **Store choices, derive everything.** A character holds only `{speciesId, classId, backgroundId, baseScores, choices: {speciesAsi, skills, expertise, fightingStyle, maneuver, featId, featAsi, powers[], languages, tools...}, details}`. Stats are always recomputed through `src/rules`, so changing an earlier step just invalidates the later choices that depended on it (shown as "needs attention").
- **Overlay is typed** (`SpeciesMechanics`, `BackgroundMechanics`) so a missing field fails `tsc`. Enabling another species later means adding one overlay entry.
- Render API markdown prose (trait, feature, feat and power text) with a small markdown renderer (`react-markdown`).
- Proficiency overlaps (e.g. class and background give the same skill) are flagged, letting the user swap per the 5e rule.
- Add a footer attribution to SW5e.com (fan content, non-commercial).

## Implementation order
1. Scaffold Vite React-TS, Tailwind, Zustand, Vitest, react-markdown.
2. `scripts/fetch-data.ts` → snapshot JSON; check that the enabled species/backgrounds exist.
3. Overlay for the 4 species, core backgrounds and ASI feats.
4. `src/rules` + unit tests.
5. Store (roster, persistence, import/export).
6. Wizard steps + sidebar → sheet + print CSS.
7. Theme polish and mobile layout.

## Verification
- `npm run test`: Vitest on `src/rules`. Golden characters, e.g. *Human Consular* (flexible ASI, 9 powers, Force DC) and *Wookiee Fighter* (fighting style, HP 10 + Con), check HP, AC, saves, skill bonuses, power counts and DCs against hand-calculated values. Also an overlay integrity test (every enabled species/background has mechanics; every feat in background tables exists in the feat catalog).
- `npm run build` + `tsc --noEmit` pass.
- Manual run (`npm run dev`, driven via the `run` skill / browser): build one character of each enabled species across several classes; reload to confirm persistence; export JSON → delete → import; print preview; toggle Expanded Content and confirm the feat and power lists grow; change class after picking powers and confirm the powers step is flagged.

## API findings (verified 2026-11-20)
- Base: `https://sw5eapi.azurewebsites.net/api/<endpoint>` returns JSON arrays. Endpoints confirmed: `species` (141, 30 Core), `class` (10), `archetype` (137), `background` (61), `feat` (119), `power` (465), `maneuvers`, `fightingStyle` (32), `skills` (18), `equipment`, `feature`, `conditions`. `maneuver` (singular) returns 404.
- Content is split by `contentType` (Core/ExpandedContent) and `contentSource` (PHB/EC).
- **Species**: `traits[]` is `{name, description}` prose only. Ability increases, speed, languages and choices must be hand-encoded (overlay).
- **Class**: structured `hitPointsAtFirstLevelNumber`, `savingThrows`, `numSkillChoices`, `skillChoicesList`, `armorProficiencies`, `weaponProficiencies`, `casterType`. `levelChanges["1"]` has L1 counts, e.g. Consular `Force Powers Known: 9, Force Points: 4`; Guardian 5/2; Sentinel 7/3; Engineer `Tech Powers Known: 6, Tech Points: 2`; Scholar `Maneuvers Known: 1`. Scout's tech powers start after L1.
- L1 class features: Berserker (Rage, Unarmored Defense), Consular (Forcecasting, Force Recovery), Engineer (Techcasting, Potent Aptitude), Fighter (Fighting Style, Second Wind), Guardian (Forcecasting, Channel the Force), Monk (Martial Arts, Unarmored Defense), Operative (Expertise, Sneak Attack), Scholar (Academic Superiority, Critical Analysis), Scout (Ranger's Quarry, Pathfinder), Sentinel (Forcecasting, Led by the Force).
- **Background**: `skillProficiencies` / `toolProficiencies` / `languages` are prose ("Choose two from …"). `featOptions[]` is the d8 feat table. `suggestedCharacteristics` holds the personality tables.
- **Powers** at L0/L1 (PHB): Force 33 at-will + 37 1st level, Tech 39 + 44. EC adds about 30 more. Fields: `powerType`, `level`, `forceAlignment` (Light/Dark/Universal/None), `prerequisite`.

## Status (2026-11-21): MVP implemented
- Implementation steps 1–7 are done. `npm test` (21 rules tests), `npm run build` (tsc + vite) pass.
- Verified in headless Chrome: full Human Consular build → sheet; reload persistence; roster; class change clears powers; JSON export → delete → import; bad import error; print media; light theme; 390px mobile (no horizontal scroll); no console errors.
- Commands: `npm run dev`, `npm test`, `npm run build`, `npm run fetch-data` (refresh API snapshot).
- Architecture note: every pick is a **choice slot** (`src/rules/slots.ts`) keyed by id in `character.choices`; `derive.ts` computes the sheet and `validate.ts` produces the per-step issues.
- All 30 core species are enabled (see `HANDOFF-species.md`). To add an Expanded Content species: allow it in `scripts/fetch-data.ts` (CORE_ONLY) and add a `define({...})` entry in `src/data/overlay/species.ts`; the prose cross-check test will verify it.

### Known gaps / next ideas
- Feat side-effects beyond +1 ASI and a single "gain proficiency in X skill" are shown as text only (e.g. Linguist languages, tool proficiencies from feats).
- Tool/weapon/language choices are free text (no validation against category lists).
- Force casting points use the better of WIS/CHA automatically; Monk Unarmored Defense likewise.
- No equipment, by decision. AC is the best of the unarmored options.
