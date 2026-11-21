# Handoff: Enable all 26 remaining core species

## Context
The MVP builder (see `HANDOFF.md`) enables only Human, Twi'lek, Wookiee and Zabrak. The user wants every other **core** species enabled (Expanded Content species stay out of scope). Species mechanics come from the hand-written overlay `src/data/overlay/species.ts`, since the API gives traits only as prose. Surveying the 26 remaining species showed several mechanics the overlay can't express yet. Class restrictions (Droid: no Force-casting classes; Tusken: no tech-casting classes) are a **hard block**, as the user decided.

Decisions so far: **scope = the 26 core species only**; **Droid/Tusken class restrictions = hard block** (disabled cards both ways, plus a validation backstop).

## Prerequisite
The git repo (`main`) and initial commit are already in place.

## Step 1: Extend `SpeciesMechanics` (`src/data/overlay/species.ts`)
New optional fields:
- `swimSpeed?: number`, `tremorsense?: number` (darkvision already numeric; Chiss = 120)
- `armor?: string[]`: Chiss, Gungan, Droid IV ("Light armor", "medium armor")
- `creatureType?: 'humanoid' | 'droid'` (default humanoid)
- `forbiddenCasters?: ('Force' | 'Tech')[]`: Droids → `['Force']`, Tusken → `['Tech']`
- `innatePowers?: { name: string; ability: Ability; usage: string }[]`: Jawa *Ion Blast* (INT, at-will), Sith Pureblood *Denounce* (CHA, at-will), Tusken *Fear* (CHA, 1/day). Only the level-1 grants.
- `languageChoices?: { label: string; options?: string[] }[]` replaces the plain `extraLanguages` count where options exist (Chiss: Minnisiat or Sy Bisti). Keep `extraLanguages` for free choice.
- `weaponChoices` already exists (free text). Weequay and Droid IV get 2 entries each.
- Reuse the existing `naturalArmor` (Nautolan 12, Trandoshan 12, Weequay "Tanned" 13), `hpPerLevel` (Gamorrean), `skillChoices` (Droid I: 2 from INT/WIS/CHA skills; Droid II: 2 any; Cerean/Devaronian picks), `toolChoices` (instruments, specialist's kit, artisan's implements).

Then add the 26 entries, transcribed from `src/data/raw/species.json` traits (already surveyed; e.g. Bith INT+2/DEX+1, 1 instrument, +1 language; Droid II Small 25 ft, INT+2 / DEX or WIS +1).

## Step 2: Rules wiring
- `src/rules/slots.ts`: species language slots use `options` when given (renders as chips via the existing `ChipSlot`). Free-text ones are unchanged.
- `src/rules/derive.ts`:
  - Add `swimSpeed`, `tremorsense`, `creatureType` and `speciesPowers` (resolved `RawPower` + ability + usage, with the save DC/attack computed from that ability) to `Derived`.
  - Merge species `armor` into `armor`.
- `src/rules/validate.ts`:
  - New error on the class step when `cls.caster?.type` is in `species.forbiddenCasters` (a backstop for imported JSON).
  - The power-prerequisite check treats innate species powers as known (Sith + Consular picking *Curse* is valid).
  - `featPrereqProblem` resolves "Type humanoid / droid / beast or humanoid" against `creatureType` instead of "Check prerequisite".
- `src/components/steps/PowersStep.tsx`: innate species powers show as "Known (species)" and are excluded from the picker.

## Step 3: UI hard block
- `ClassStep.tsx`: disable class cards whose caster type is forbidden by the chosen species, with a subtitle reason ("Droids can't use the Force").
- `SpeciesStep.tsx`: disable species whose `forbiddenCasters` conflicts with the chosen class, with the reason shown, so the block holds whichever is picked first. Existing `CardGrid` `disabled` support covers this.
- Species detail panel: show swim, tremorsense, creature type and innate powers. `SummarySidebar` and `Sheet.tsx`: show the swim/tremorsense in the speed sub-line, and a "Species powers" block on the sheet (reuse the power `<details>` markup).
- Disabled-species "Coming soon" badge logic stays as is; it will simply no longer apply to any core species.

## Step 4: Tests (`src/rules/rules.test.ts`)
- Update the overlay-integrity test: all 30 core species enabled.
- **Prose cross-check test**: for every species, regex-parse the "Ability Score Increase" trait (fixed "+2"/"+1" and "X or Y" choices), the "Speed" trait and the "Size" trait, and assert they match the overlay. This catches transcription typos across all 26.
- Golden cases:
  - Droid Class II Engineer: Small, 25 ft, Skill Protocol picks, tech casting allowed.
  - Droid + Consular → class-step error.
  - Sith Pureblood Consular: *Curse* without picking *Denounce* is valid, and the species power DC uses CHA.
  - Nautolan: AC 12 + DEX, swim 30.
  - Gamorrean: +1 HP.
  - Feat "Customized Droid" has no prereq warning for a droid, but does for a human.

## Verification
- `npm test`, `npm run build`.
- Headless Chrome driver (scratchpad `drv/` with playwright-core + `/usr/bin/google-chrome`, as before):
  - Pick a Droid → Consular/Guardian/Sentinel are disabled.
  - Pick Consular first → the Droid species are disabled.
  - Build a Chiss (language chips) and a Jawa (Ion Blast shown on the sheet).
  - Screenshot the species grid (no "Coming soon") and check `console --errors`.
- Commit the species work as a second commit after verification (only if the user asks).
- Update the `HANDOFF.md` status section.

## Status (2026-11-21): implemented
- All 30 core species are enabled (`src/data/overlay/species.ts`, now using a `define()` helper with defaults).
- New mechanics: swim speed, tremorsense, creature type, species armor, innate powers (with DC/attack per species ability), pick-one language choices, and `forbiddenCasters`.
- Hard block works both ways (disabled cards with a reason) plus a class-step validation error. The check uses the class's `casterType`, so Scout (no level-1 powers, but a techcaster) is blocked for Tuskens.
- Innate powers count as known for power prerequisites, are hidden from the picker, and are flagged if picked again.
- "Type droid/humanoid/beast" feat prerequisites are now evaluated.
- Tests: 115 pass, including a per-species prose cross-check (ASI, speed, size, darkvision, natural armor) against the API trait text.
- Verified in headless Chrome: no "Coming soon" cards; Droid blocks Consular/Guardian/Sentinel; Scout blocks Tusken; Chiss language chips; Jawa sheet shows Ion Blast (INT DC); no console errors.
