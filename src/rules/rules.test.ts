import { describe, expect, it } from 'vitest';
import { createCharacter, parseCharacter, type Character } from '../model/character';
import { BACKGROUNDS, CLASSES, FEATS, SPECIES, parseSkillChoice } from '../data';
import { SPECIES_MECHANICS } from '../data/overlay/species';
import { BACKGROUND_MECHANICS } from '../data/overlay/backgrounds';
import { CLASS_MECHANICS } from '../data/overlay/classes';
import { SLOT, derive, validate } from '.';

function build(patch: Partial<Character> & { scores?: number[] }): Character {
  const c = createCharacter();
  const [str, dex, con, int, wis, cha] = patch.scores ?? [10, 10, 10, 10, 10, 10];
  c.baseScores = { Strength: str, Dexterity: dex, Constitution: con, Intelligence: int, Wisdom: wis, Charisma: cha };
  delete patch.scores;
  return { ...c, ...patch, details: { ...c.details, name: 'Test' } };
}

describe('overlay integrity', () => {
  it('every enabled species has mechanics and exists in the snapshot', () => {
    for (const name of Object.keys(SPECIES_MECHANICS)) {
      const s = SPECIES.find((x) => x.id === name);
      expect(s, name).toBeDefined();
      expect(s!.enabled).toBe(true);
    }
    expect(SPECIES.filter((s) => s.enabled).map((s) => s.id).sort()).toEqual(["Human", "Twi'lek", 'Wookiee', 'Zabrak']);
  });

  it('every core background has mechanics and a parseable skill choice', () => {
    expect(BACKGROUNDS.length).toBe(20);
    for (const b of BACKGROUNDS) {
      expect(BACKGROUND_MECHANICS[b.id], b.id).toBeDefined();
      expect(b.skillChoice, b.id).not.toBeNull();
      expect(b.skillChoice!.from.length, b.id).toBe(4);
    }
  });

  it('every class has mechanics', () => {
    expect(CLASSES.length).toBe(10);
    for (const c of CLASSES) expect(CLASS_MECHANICS[c.id], c.id).toBeDefined();
  });

  it('every background feat-table entry exists in the feat catalog', () => {
    const names = new Set(FEATS.map((f) => f.id));
    for (const b of BACKGROUNDS) for (const f of b.raw.featOptions) expect(names.has(f.name ?? ""), `${b.id}: ${f.name}`).toBe(true);
  });

  it('casters have level-1 power counts', () => {
    const casters = Object.fromEntries(CLASSES.filter((c) => c.caster).map((c) => [c.id, c.caster!.powersKnown]));
    expect(casters).toEqual({ Consular: 9, Engineer: 6, Guardian: 5, Sentinel: 7 });
  });

  it('parses level-1 class features', () => {
    const fighter = CLASSES.find((c) => c.id === 'Fighter')!;
    expect(fighter.level1Features.map((f) => f.name)).toEqual(['Fighting Style', 'Second Wind']);
  });

  it('parses skill choice prose', () => {
    expect(parseSkillChoice('Choose two from Deception, Insight, Persuasion, and Stealth')).toEqual({
      count: 2,
      from: ['Deception', 'Insight', 'Persuasion', 'Stealth'],
    });
  });
});

describe('Human Consular (golden)', () => {
  const powers = ['Denounce', 'Curse', 'Saber Ward', 'Force Push/Pull', 'Mind Trick', 'Force Whisper', 'Burst', 'Shock', 'Feedback'];
  const c = build({
    speciesId: 'Human',
    classId: 'Consular',
    backgroundId: 'Jedi',
    featId: 'Linguist',
    scores: [8, 14, 13, 10, 15, 12],
    choices: {
      [SLOT.speciesAsiVariant]: ['0'],
      [SLOT.speciesAsi(0)]: ['Wisdom'],
      [SLOT.speciesAsi(1)]: ['Constitution'],
      [SLOT.speciesAsi(2)]: ['Charisma'],
      [SLOT.speciesSkill(0)]: ['Perception'],
      [SLOT.speciesTool(0)]: ['Chef’s kit'],
      [SLOT.speciesWeapon(0)]: ['Lightsaber'],
      [SLOT.speciesLanguages]: ['Huttese'],
      [SLOT.classSkills]: ['Insight', 'Medicine'],
      [SLOT.bgSkills]: ['Lore', 'Persuasion'],
      [SLOT.bgLanguages]: ['Bocce'],
      [SLOT.featAbility]: ['Intelligence'],
      [SLOT.powers]: powers,
    },
  });
  const d = derive(c);

  it('applies species and feat ability increases', () => {
    expect(d.abilities.Wisdom.total).toBe(17);
    expect(d.abilities.Constitution.total).toBe(14);
    expect(d.abilities.Charisma.total).toBe(13);
    expect(d.abilities.Intelligence.total).toBe(11);
  });

  it('computes HP, AC, saves, skills', () => {
    expect(d.hp).toBe(6 + 2);
    expect(d.ac.value).toBe(12);
    expect(d.saves.Wisdom.bonus).toBe(3 + 2);
    expect(d.saves.Strength.bonus).toBe(-1);
    expect(d.skills.find((s) => s.name === 'Perception')!.bonus).toBe(5);
    expect(d.passivePerception).toBe(15);
    expect(d.skills.find((s) => s.name === 'Lore')!.proficient).toBe(true);
  });

  it('computes force casting', () => {
    expect(d.casting!.points).toBe(4 + 3);
    expect(d.casting!.dcs[0]).toEqual({ label: 'Light (WIS)', dc: 13, attack: 5 });
    expect(d.casting!.dcs[1].dc).toBe(11);
    expect(d.powers).toHaveLength(9);
  });

  it('is valid', () => {
    expect(validate(c, d).filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('flags a power whose prerequisite is missing', () => {
    const c2 = { ...c, choices: { ...c.choices, [SLOT.powers]: powers.map((p) => (p === 'Denounce' ? 'Battle Insight' : p)) } };
    const issues = validate(c2, derive(c2));
    expect(issues.some((i) => i.step === 'powers' && i.message.includes('requires Denounce'))).toBe(true);
  });
});

describe('Wookiee Fighter (golden)', () => {
  const c = build({
    speciesId: 'Wookiee',
    classId: 'Fighter',
    backgroundId: 'Soldier',
    featId: 'Brawny',
    scores: [15, 12, 14, 8, 13, 10],
    choices: {
      [SLOT.classSkills]: ['Athletics', 'Perception'],
      [SLOT.fightingStyle]: ['Defense Style'],
      [SLOT.bgSkills]: ['Persuasion', 'Piloting'],
      [SLOT.bgTool(0)]: ['Sabacc deck'],
      [SLOT.bgLanguages]: ['Galactic Basic'],
      [SLOT.featAbility]: ['Strength'],
    },
  });
  const d = derive(c);

  it('computes stats', () => {
    expect(d.abilities.Strength.total).toBe(18); // 15 + 2 species + 1 feat
    expect(d.abilities.Constitution.total).toBe(15);
    expect(d.hp).toBe(10 + 2);
    expect(d.ac).toMatchObject({ value: 14, label: 'Hide (13 + DEX)' });
    expect(d.climbSpeed).toBe(30);
    expect(d.casting).toBeNull();
    expect(d.features.some((f) => f.name === 'Defense Style')).toBe(true);
  });

  it('gives expertise when a feat grants an already-proficient skill', () => {
    // Brawny grants Athletics, already proficient from class
    const ath = d.skills.find((s) => s.name === 'Athletics')!;
    expect(ath.expertise).toBe(true);
    expect(ath.bonus).toBe(4 + 4);
  });

  it('is valid', () => {
    expect(validate(c, d).filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('flags a skill granted twice (species Intimidation + background pick)', () => {
    const c2 = { ...c, choices: { ...c.choices, [SLOT.bgSkills]: ['Intimidation', 'Piloting'] } };
    const issues = validate(c2, derive(c2));
    expect(issues.some((i) => i.step === 'background' && i.message.includes('Intimidation'))).toBe(true);
  });
});

describe('other mechanics', () => {
  it('Zabrak Berserker: toughness HP and unarmored defense', () => {
    const c = build({
      speciesId: 'Zabrak',
      classId: 'Berserker',
      scores: [15, 14, 13, 8, 12, 10],
      choices: { [SLOT.speciesAsi(0)]: ['Strength'] },
    });
    const d = derive(c);
    expect(d.abilities.Constitution.total).toBe(15);
    expect(d.abilities.Strength.total).toBe(16);
    expect(d.hp).toBe(12 + 2 + 1);
    expect(d.ac.value).toBe(10 + 2 + 2);
  });

  it('Operative expertise doubles proficiency', () => {
    const c = build({
      speciesId: "Twi'lek",
      classId: 'Operative',
      scores: [8, 15, 12, 13, 10, 14],
      choices: {
        [SLOT.speciesSkill(0)]: ['Deception'],
        [SLOT.classSkills]: ['Stealth', 'Acrobatics', 'Insight', 'Investigation'],
        [SLOT.expertise]: ['Stealth', 'Performance'],
      },
    });
    const d = derive(c);
    expect(d.skills.find((s) => s.name === 'Stealth')!.bonus).toBe(3 + 4);
    expect(d.skills.find((s) => s.name === 'Performance')!.bonus).toBe(3 + 4);
    expect(d.slots.find((s) => s.id === SLOT.expertise)!.options).toContain('Performance');
  });

  it('Engineer tech casting uses INT', () => {
    const c = build({ speciesId: 'Human', classId: 'Engineer', scores: [8, 12, 14, 15, 10, 10] });
    const d = derive(c);
    expect(d.casting).toMatchObject({ type: 'Tech', points: 2 + 2, powersKnown: 6 });
    expect(d.casting!.dcs[0].dc).toBe(12);
  });

  it('changing class invalidates class skill picks', () => {
    const c = build({ speciesId: 'Wookiee', classId: 'Consular', choices: { [SLOT.classSkills]: ['Athletics', 'Lore'] } });
    const issues = validate(c, derive(c));
    expect(issues.some((i) => i.step === 'class' && i.message.includes('"Athletics" is no longer a valid choice'))).toBe(true);
  });

  it('round-trips through JSON import', () => {
    const c = build({ speciesId: 'Human', choices: { a: ['b'] } });
    expect(parseCharacter(JSON.parse(JSON.stringify(c)))).toEqual(c);
    expect(() => parseCharacter({ schemaVersion: 99 })).toThrow();
  });
});
