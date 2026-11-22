import { describe, expect, it } from 'vitest';
import { createCharacter, parseCharacter, type Character } from '../model/character';
import { ARCHETYPES, BACKGROUNDS, CLASSES, FEATS, LIGHTSABER_FORMS, SPECIES, availableOptions, getPower, parseSkillChoice } from '../data';
import { ARCHETYPE_MECHANICS } from '../data/overlay/archetypes';
import { SPECIES_MECHANICS } from '../data/overlay/species';
import { BACKGROUND_MECHANICS } from '../data/overlay/backgrounds';
import { CLASS_MECHANICS } from '../data/overlay/classes';
import { OPTION_MECHANICS } from '../data/overlay/classOptions';
import { SLOT, checkFeatPrereq, derive, featPrereqProblem, proficiencyBonus, slugify, validate } from '.';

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
    expect(SPECIES.length).toBe(30);
    expect(SPECIES.filter((s) => !s.enabled).map((s) => s.id)).toEqual([]);
  });

  it('every innate species power exists in the power catalog', () => {
    for (const [name, m] of Object.entries(SPECIES_MECHANICS)) {
      for (const ip of m.innatePowers) expect(getPower(ip.name), `${name}: ${ip.name}`).not.toBeNull();
    }
  });

  // Cross-check the hand-written overlay against the API prose to catch transcription typos.
  describe.each(SPECIES.filter((s) => s.id !== 'Human').map((s) => [s.id, s] as const))('%s matches its trait text', (_, sp) => {
    const trait = (n: string) => sp.raw.traits.find((t) => t.name === n)?.description ?? '';
    const m = sp.mechanics!;

    it('ability score increases', () => {
      const text = trait('Ability Score Increase');
      const fixed: Record<string, number> = {};
      for (const [, a, n] of text.matchAll(/your (\w+) score increases by (\d)/gi)) fixed[a] = Number(n);
      const choice = [...text.matchAll(/your (\w+) or (\w+) score increases by (\d)/gi)].map(([, a, b, n]) => ({
        amount: Number(n),
        from: [a, b],
      }));
      expect(m.asiFixed).toEqual(fixed);
      expect(m.asiVariants.flatMap((v) => v.picks).map((pk) => ({ amount: pk.amount, from: [...pk.from] }))).toEqual(choice);
    });

    it('speed and size', () => {
      expect(trait('Speed')).toContain(`walking speed is ${m.speed} feet`);
      expect(trait('Size')).toMatch(new RegExp(`your size is ${m.size}`, 'i'));
    });

    it('darkvision and natural armor', () => {
      const all = sp.raw.traits.map((t) => t.description).join('\n');
      const dv = all.match(/dim light within (\d+) feet of you as if it were bright light/);
      expect(m.darkvision ?? null).toBe(dv ? Number(dv[1]) : null);
      const na = all.match(/your AC is (\d+) \+ your Dexterity modifier/);
      expect(m.naturalArmor?.base ?? null).toBe(na ? Number(na[1]) : null);
    });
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

describe('core species mechanics', () => {
  it('Droid Class II Engineer: small, slow, skill protocol, tech allowed', () => {
    const c = build({
      speciesId: 'Droid, Class II',
      classId: 'Engineer',
      scores: [8, 14, 12, 15, 13, 10],
      choices: {
        [SLOT.speciesAsi(0)]: ['Dexterity'],
        [SLOT.speciesSkill(0)]: ['Stealth', 'Acrobatics'],
      },
    });
    const d = derive(c);
    expect(d.size).toBe('Small');
    expect(d.speed).toBe(25);
    expect(d.creatureType).toBe('droid');
    expect(d.abilities.Intelligence.total).toBe(17);
    expect(d.abilities.Dexterity.total).toBe(15);
    expect(d.skills.find((s) => s.name === 'Stealth')!.proficient).toBe(true);
    expect(validate(c, d).some((i) => i.step === 'class' && i.message.includes("can't take"))).toBe(false);
  });

  it('Droid + Consular is a class-step error; Tusken + Scout too', () => {
    for (const [speciesId, classId] of [
      ['Droid, Class I', 'Consular'],
      ['Tusken', 'Scout'],
    ]) {
      const c = build({ speciesId, classId });
      expect(validate(c, derive(c)).some((i) => i.step === 'class' && i.message.includes("can't take")), speciesId).toBe(true);
    }
  });

  it('Sith Pureblood Consular: innate Denounce satisfies Curse, uses CHA', () => {
    const c = build({
      speciesId: 'Sith Pureblood',
      classId: 'Consular',
      scores: [10, 12, 12, 10, 14, 15],
      choices: { [SLOT.powers]: ['Curse'] },
    });
    const d = derive(c);
    expect(d.speciesPowers.map((p) => p.power.name)).toEqual(['Denounce']);
    expect(d.speciesPowers[0].dc).toBe(8 + 2 + 3); // CHA 17
    const issues = validate(c, d);
    expect(issues.some((i) => i.message.includes('requires Denounce'))).toBe(false);

    const dup = { ...c, choices: { [SLOT.powers]: ['Denounce'] } };
    expect(validate(dup, derive(dup)).some((i) => i.message.includes('already known from your species'))).toBe(true);
  });

  it('Nautolan hide AC 12 + DEX, swim 30', () => {
    const d = derive(build({ speciesId: 'Nautolan', scores: [10, 14, 10, 10, 10, 10] }));
    expect(d.abilities.Dexterity.total).toBe(16);
    expect(d.ac).toMatchObject({ value: 15, label: 'Hide (12 + DEX)' });
    expect(d.swimSpeed).toBe(30);
  });

  it('Gamorrean toughness +1 HP; Chiss armor and language choice', () => {
    const g = derive(build({ speciesId: 'Gamorrean', classId: 'Fighter', scores: [15, 10, 14, 8, 10, 8] }));
    expect(g.hp).toBe(10 + 2 + 1);
    const c = build({ speciesId: 'Chiss', choices: { [SLOT.speciesLanguageChoice(0)]: ['Sy Bisti'] } });
    const d = derive(c);
    expect(d.armor).toEqual(['Light armor', 'Medium armor']);
    expect(d.languages).toContain('Sy Bisti');
    expect(d.darkvision).toBe(120);
  });

  it('creature-type feat prerequisites', () => {
    const droid = derive(build({ speciesId: 'Droid, Class III' }));
    const human = derive(build({ speciesId: 'Human' }));
    expect(featPrereqProblem('Type droid', droid)).toBeNull();
    expect(featPrereqProblem('Type droid', human)).toMatch(/creature type droid/);
    expect(featPrereqProblem('Type beast or humanoid', human)).toBeNull();
    expect(featPrereqProblem('Type humanoid', droid)).toMatch(/humanoid/);
  });
});

describe('leveling', () => {
  const fighter = (level: number, extra: Record<string, string[]> = {}) =>
    build({
      level,
      speciesId: 'Human',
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
        ...extra,
      },
    });
  const errors = (c: Character) => validate(c, derive(c)).filter((i) => i.severity === 'error');

  it('migrates v1 characters and clamps levels on import', () => {
    const v1 = { ...createCharacter(), schemaVersion: 1, level: 7 };
    expect(parseCharacter(v1)).toMatchObject({ schemaVersion: 2, level: 1 });
    const v2 = { ...createCharacter(), level: 25 };
    expect(parseCharacter(v2).level).toBe(20);
    expect(parseCharacter({ ...v2, level: 'x' }).level).toBe(1);
  });

  it('proficiency bonus by level', () => {
    expect([1, 4, 5, 8, 9, 12, 13, 16, 17, 20].map(proficiencyBonus)).toEqual([2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
    expect(derive(fighter(9)).proficiencyBonus).toBe(4);
  });

  it('every class parses leveled features and ASI levels', () => {
    for (const cls of CLASSES) {
      expect(cls.asiLevels.length, cls.id).toBeGreaterThanOrEqual(5);
      expect(cls.asiLevels, cls.id).toContain(19);
      expect(Math.max(...cls.features.flatMap((f) => f.levels)), cls.id).toBe(20);
    }
    expect(CLASSES.find((c) => c.id === 'Fighter')!.asiLevels).toEqual([4, 6, 8, 12, 14, 16, 19]);
  });

  it('every overlay level grant resolves', () => {
    for (const cls of CLASSES) {
      for (const g of cls.mechanics.levels ?? []) {
        if (g.kind === 'featureOption' || g.kind === 'abilityIncrease' || g.kind === 'signaturePower') {
          expect(cls.features.find((f) => f.name === g.feature && f.levels.includes(g.level)), `${cls.id}: ${g.feature}`).toBeDefined();
        }
        if (g.kind === 'featureOption') {
          const slot = derive(build({ classId: cls.id, level: 20 })).slots.find((s) => s.id === SLOT.levelGrant(g.level, slugify(g.feature)));
          expect(slot?.options?.length, `${cls.id}: ${g.feature}`).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it('hit points: average by default, rolled when entered', () => {
    // Level 1: 10 + CON 2. Each later level: 6 (average d10) + 2.
    expect(derive(fighter(1)).hp).toBe(12);
    expect(derive(fighter(5)).hp).toBe(12 + 4 * 8);
    const rolled = fighter(3, { [SLOT.levelHp(2)]: ['rolled', '10'] });
    expect(derive(rolled).hp).toBe(12 + 12 + 8);
    const missing = fighter(3, { [SLOT.levelHp(2)]: ['rolled'] });
    expect(derive(missing).hp).toBeNull();
    expect(errors(missing).some((i) => i.message.includes('Level 2: enter your hit die roll'))).toBe(true);
    const bad = fighter(3, { [SLOT.levelHp(2)]: ['rolled', '11'] });
    expect(errors(bad).some((i) => i.message.includes('1 to 10'))).toBe(true);
  });

  it('species toughness adds HP every level', () => {
    const name = Object.entries(SPECIES_MECHANICS).find(([, m]) => m.hpPerLevel)![0];
    const c = build({ speciesId: name, classId: 'Fighter', level: 4, scores: [10, 10, 10, 10, 10, 10] });
    expect(derive(c).hp).toBe(10 + 3 * 6 + 4);
  });

  it('ASI: +2 to one ability, +1 to two, or a feat', () => {
    expect(errors(fighter(4)).some((i) => i.message.startsWith('Ability Score Improvement'))).toBe(true);
    const plus2 = fighter(4, { [SLOT.levelAsi(4)]: ['plus2'], [SLOT.levelAsiAbility(4)]: ['Strength'] });
    expect(derive(plus2).abilities.Strength.total).toBe(18); // 15 + 1 (Brawny) + 2
    const plus1 = fighter(4, { [SLOT.levelAsi(4)]: ['plus1x2'], [SLOT.levelAsiAbility(4)]: ['Dexterity', 'Wisdom'] });
    expect(derive(plus1).abilities.Dexterity.bonus).toBe(derive(fighter(4)).abilities.Dexterity.bonus + 1);
    expect(errors(plus1).filter((i) => i.slotId?.startsWith('class.level.'))).toEqual([]);
    const feat = fighter(4, { [SLOT.levelAsi(4)]: ['feat'], [SLOT.levelFeat(4)]: ['Alert'] });
    const fd = derive(feat);
    expect(fd.feats.map((f) => f.feat.id)).toEqual(['Brawny', 'Alert']);
    expect(fd.features.some((f) => f.name === 'Alert' && f.source === 'Feat (level 4)')).toBe(true);
  });

  it('caps abilities at 20 and warns about wasted increases', () => {
    // STR 15 + 1 (Brawny) + 2 + 2 + 2 = 22 -> capped at 20.
    const c = fighter(8, {
      [SLOT.levelAsi(4)]: ['plus2'],
      [SLOT.levelAsiAbility(4)]: ['Strength'],
      [SLOT.levelAsi(6)]: ['plus2'],
      [SLOT.levelAsiAbility(6)]: ['Strength'],
      [SLOT.levelAsi(8)]: ['plus2'],
      [SLOT.levelAsiAbility(8)]: ['Strength'],
    });
    const d = derive(c);
    expect(d.abilities.Strength.total).toBe(20);
    expect(d.abilities.Strength.overflow).toBe(2);
    expect(validate(c, d).some((i) => i.severity === 'warning' && i.message.startsWith("Strength can't go above 20"))).toBe(true);
  });

  it('rejects duplicate feats and unmet feat prerequisites', () => {
    const dup = fighter(4, { [SLOT.levelAsi(4)]: ['feat'], [SLOT.levelFeat(4)]: ['Brawny'] });
    expect(errors(dup).some((i) => i.message.includes("already have Brawny"))).toBe(true);
    const high = FEATS.find((f) => f.raw.prerequisite?.startsWith('12th level'))!;
    const early = fighter(4, { [SLOT.levelAsi(4)]: ['feat'], [SLOT.levelFeat(4)]: [high.id] });
    expect(errors(early).some((i) => i.message.includes('Requires 12th level'))).toBe(true);
  });

  it('checks feat prerequisites by level, feat and any-of abilities', () => {
    const d1 = derive(fighter(1));
    const d4 = derive(fighter(4));
    expect(checkFeatPrereq('4th level', d1)).toEqual({ problem: 'Requires 4th level', hard: true });
    expect(checkFeatPrereq('4th level', d4).problem).toBeNull();
    expect(checkFeatPrereq('4th level, Brawny feat', d4).problem).toBeNull();
    expect(checkFeatPrereq('4th level, Lucky feat', d4)).toMatchObject({ hard: true, problem: 'Requires the Lucky feat' });
    expect(checkFeatPrereq('4th level; Dexterity, Intelligence, Wisdom, or Charisma 13', d4).problem).toBeNull();
    expect(checkFeatPrereq('4th level; Dexterity, Intelligence, or Charisma 13', d4).hard).toBe(true);
    expect(checkFeatPrereq('4th level, the ability to cast force or tech powers', d4).problem).toMatch(/casting/);
    expect(checkFeatPrereq('Something odd', d4)).toMatchObject({ hard: false, problem: 'Check prerequisite: Something odd' });
  });

  it('lowering the level keeps but ignores higher choices', () => {
    const c4 = fighter(4, { [SLOT.levelAsi(4)]: ['plus2'], [SLOT.levelAsiAbility(4)]: ['Dexterity'] });
    const c3 = { ...c4, level: 3 };
    const d3 = derive(c3);
    expect(d3.slots.some((s) => s.id === SLOT.levelAsi(4))).toBe(false);
    expect(d3.abilities.Dexterity.total).toBe(derive(fighter(3)).abilities.Dexterity.total);
    expect(errors(c3).some((i) => i.slotId?.startsWith('class.level.'))).toBe(false);
    expect(derive({ ...c3, level: 4 }).abilities.Dexterity.total).toBe(derive(c4).abilities.Dexterity.total);
  });

  it('maneuver and power pools grow with level', () => {
    const count = (c: Character, id: string) => derive(c).slots.find((s) => s.id === id)?.count;
    expect(count(fighter(1), SLOT.maneuvers)).toBeUndefined();
    expect(count(fighter(2), SLOT.maneuvers)).toBe(1);
    expect(count(fighter(20), SLOT.maneuvers)).toBe(12);
    expect(derive(fighter(20)).superiority!.dice).toBe('6d12');
    const consular = (level: number) => build({ speciesId: 'Human', classId: 'Consular', level });
    expect(count(consular(1), SLOT.powers)).toBe(9);
    expect(count(consular(20), SLOT.powers)).toBe(40);
    const opts = derive(consular(20)).slots.find((s) => s.id === SLOT.powers)!.options!;
    expect(opts.some((n) => getPower(n)!.level === 9)).toBe(true);
    expect(derive(consular(5)).casting!.maxPowerLevel).toBe(3);
    // Scouts start techcasting at level 2.
    const scout = (level: number) => build({ speciesId: 'Human', classId: 'Scout', level });
    expect(derive(scout(1)).casting).toBeNull();
    expect(derive(scout(2)).casting).toMatchObject({ type: 'Tech', powersKnown: 4 });
  });

  it('later-level class grants: saves, speed, fighting style, expertise', () => {
    const monk = (level: number) => build({ speciesId: 'Human', classId: 'Monk', level });
    expect(derive(monk(13)).saves.Charisma.proficient).toBe(false);
    expect(derive(monk(14)).saves.Charisma.proficient).toBe(true);
    expect(derive(monk(3)).speed).toBe(40);
    expect(derive(build({ speciesId: 'Human', classId: 'Operative', level: 15 })).saves.Wisdom.proficient).toBe(true);
    const scout2 = derive(build({ speciesId: 'Human', classId: 'Scout', level: 2 }));
    expect(scout2.slots.find((s) => s.kind === 'fightingStyle')).toMatchObject({ step: 'levels', level: 2 });
    const scout6 = derive(build({ speciesId: 'Human', classId: 'Scout', level: 6 }));
    expect(scout6.slots.find((s) => s.id === SLOT.levelGrant(6, 'expertise'))).toMatchObject({ count: 2, distinctGroup: 'expertise' });
    const guardian = derive(build({ classId: 'Guardian' }));
    expect(guardian.slots.find((s) => s.label === 'Channel the Force')).toMatchObject({ step: 'class', options: ['Cause Harm', 'Lend Aid'] });
  });

  it('capstones raise the ability maximum', () => {
    const c = fighter(20, { [SLOT.levelGrant(20, 'master-of-combat.ability')]: ['Strength'] });
    const d = derive(c);
    expect(d.abilities.Constitution.max).toBe(22);
    expect(d.abilities.Strength.max).toBe(22);
    expect(d.abilities.Dexterity.max).toBe(20);
    expect(d.abilities.Constitution.bonus).toBe(derive(fighter(19)).abilities.Constitution.bonus + 2);
  });

  it('Consular Bendu affinity adds both WIS and CHA to force points', () => {
    const c = build({
      speciesId: 'Human',
      classId: 'Consular',
      level: 3,
      scores: [10, 10, 10, 10, 14, 16],
      choices: { [SLOT.levelGrant(3, 'force-affinity')]: ['Bendu'] },
    });
    const base = 12; // Consular level-3 force points
    expect(derive(c).casting!.points).toBe(base + 2 + 3);
    expect(derive({ ...c, choices: {} }).casting!.points).toBe(base + 3);
  });

  it('class resources show the current class-table row', () => {
    const d = derive(build({ classId: 'Operative', level: 5 }));
    expect(d.classResources).toContainEqual({ label: 'Sneak Attack', value: '3d6' });
    expect(derive(build({ classId: 'Consular', level: 5 })).classResources.some((r) => r.label === 'Force Points')).toBe(false);
  });
});

describe('class options', () => {
  const at = (classId: string, level: number, choices: Record<string, string[]> = {}, scores?: number[]) =>
    build({ speciesId: 'Human', classId, level, choices, scores });
  const errors = (c: Character) => validate(c, derive(c)).filter((i) => i.severity === 'error');
  const pool = (c: Character) => derive(c).slots.find((s) => s.id === SLOT.classOptions);

  it('every class except Engineer has a parsed option list', () => {
    for (const cls of CLASSES) {
      if (cls.id === 'Engineer') expect(cls.options).toEqual([]);
      else expect(cls.options.length, cls.id).toBeGreaterThanOrEqual(7);
    }
  });

  it('option lists are not mistaken for leveled features', () => {
    for (const cls of CLASSES) {
      const heading = cls.mechanics.optionList?.heading;
      const asFeature = cls.features.filter((f) => f.name === heading);
      // Some classes have a same-named feature (Fighter Strategies at 3rd); never a second, prerequisite-derived copy.
      expect(asFeature.length, cls.id).toBeLessThanOrEqual(1);
    }
    expect(CLASSES.find((c) => c.id === 'Scholar')!.features.some((f) => f.name === 'Discoveries')).toBe(false);
  });

  it('overlay option names, prerequisites and repeatable flags match the text', () => {
    for (const cls of CLASSES) {
      const names = cls.options.map((o) => o.name);
      for (const name of Object.keys(OPTION_MECHANICS[cls.id] ?? {})) expect(names, `${cls.id}: ${name}`).toContain(name);
      for (const o of cls.options) {
        for (const r of o.requires) expect(names, `${o.name} requires ${r}`).toContain(r);
        const saysRepeatable = /multiple times|more than once/i.test(o.text);
        expect(!!OPTION_MECHANICS[cls.id]?.[o.name]?.repeatable, `${cls.id}: ${o.name}`).toBe(saysRepeatable);
      }
    }
    const bantha = CLASSES.find((c) => c.id === 'Berserker')!.options.find((o) => o.name === "Bantha's Instinct")!;
    expect(bantha).toMatchObject({ minLevel: 7, prerequisite: '7th level' });
    expect(bantha.text).not.toMatch(/Prerequisite/);
  });

  it('pool size follows the class table', () => {
    expect(pool(at('Fighter', 2))).toBeUndefined();
    expect(pool(at('Fighter', 3))!.count).toBe(1);
    expect(pool(at('Fighter', 7))!.count).toBe(2);
    expect(pool(at('Scholar', 2))!.count).toBe(2);
    expect(pool(at('Engineer', 20))).toBeUndefined();
  });

  it('enforces level and option prerequisites', () => {
    expect(errors(at('Berserker', 2, { [SLOT.classOptions]: ["Bantha's Instinct"] })).some((i) => i.message === "Bantha's Instinct requires level 7.")).toBe(true);
    const ok = at('Berserker', 7, { [SLOT.classOptions]: ["Bantha's Instinct", "Acklay's Instinct", "Katarn's Instinct"] });
    expect(errors(ok).filter((i) => i.slotId === SLOT.classOptions)).toEqual([]);
    const scholar = at('Scholar', 11, { [SLOT.classOptions]: ["Master's Advice", 'Resolute'] });
    expect(errors(scholar).some((i) => i.message.startsWith("Master's Advice requires Expert's Advice"))).toBe(true);
  });

  it('only repeatable options can be taken twice', () => {
    const ok = at('Operative', 9, { [SLOT.classOptions]: ["Learner's Exploit", "Learner's Exploit"] });
    expect(errors(ok).some((i) => i.message.includes('duplicate'))).toBe(false);
    const bad = at('Operative', 9, { [SLOT.classOptions]: ["Commander's Exploit", "Commander's Exploit"] });
    expect(errors(bad).some((i) => i.message.includes('duplicate'))).toBe(true);
  });

  it('sub-choices grant proficiencies per instance', () => {
    const c = at('Operative', 9, {
      [SLOT.classOptions]: ["Learner's Exploit", "Learner's Exploit"],
      [SLOT.classOption("Learner's Exploit", 0, 'mode')]: ['skillTool'],
      [`${SLOT.classOption("Learner's Exploit", 0, 'mode')}.skill`]: ['Nature'],
      [`${SLOT.classOption("Learner's Exploit", 0, 'mode')}.tool`]: ['Slicer kit'],
      [SLOT.classOption("Learner's Exploit", 1, 'mode')]: ['twoTools'],
      [`${SLOT.classOption("Learner's Exploit", 1, 'mode')}.tool`]: ['Demolitions kit', 'Disguise kit'],
    });
    const d = derive(c);
    expect(d.skills.find((s) => s.name === 'Nature')).toMatchObject({ proficient: true, sources: ["Learner's Exploit"] });
    expect(d.tools).toEqual(expect.arrayContaining(['Slicer kit', 'Demolitions kit', 'Disguise kit']));
    expect(d.features.filter((f) => f.name.startsWith("Learner's Exploit")).map((f) => f.name)).toEqual(["Learner's Exploit", "Learner's Exploit (2)"]);
  });

  it('static option effects: armor, speed, maneuvers, fighting style', () => {
    expect(derive(at('Operative', 2, { [SLOT.classOptions]: ["Commander's Exploit"] })).armor).toContain('Medium armor');
    expect(derive(at('Berserker', 2, { [SLOT.classOptions]: ["Predator's Instinct"] })).speed).toBe(40);
    expect(derive(at('Sentinel', 2, { [SLOT.classOptions]: ['Ideal of the Agile'] })).swimSpeed).toBe(30);
    expect(derive(at('Sentinel', 2, { [SLOT.classOptions]: ['Ideal of the Hunter'] })).darkvision).toBe(60);
    const strategist = at('Fighter', 3, { [SLOT.classOptions]: ['Maneuver Strategist'] });
    expect(derive(strategist).slots.find((s) => s.id === SLOT.maneuvers)!.count).toBe(2 + 2);
    const style = at('Fighter', 3, {
      [SLOT.fightingStyle]: ['Defense Style'],
      [SLOT.classOptions]: ['Style Strategist'],
      [SLOT.classOption('Style Strategist', 0, 'style')]: ['Dual Wield Style'],
    });
    expect(derive(style).features.filter((f) => f.source === 'Fighting Style').map((f) => f.name)).toEqual(['Defense Style', 'Dual Wield Style']);
  });

  it('skill exploits require proficiency; Artisan picks from proficiencies', () => {
    const op = at('Operative', 2, { [SLOT.classSkills]: ['Stealth', 'Deception', 'Insight', 'Acrobatics'], [SLOT.classOptions]: ["Skill's Exploit"] });
    const slot = derive(op).slots.find((s) => s.id === SLOT.classOption("Skill's Exploit", 0, 'exploit'))!;
    expect(slot.options).toEqual(expect.arrayContaining(['Aim', 'Feint']));
    expect(slot.options).not.toContain('Battle Cry');
    const bad = { ...op, choices: { ...op.choices, [slot.id]: ['Battle Cry'] } };
    expect(errors(bad).some((i) => i.slotId === slot.id)).toBe(true);
    const sentinel = at('Sentinel', 2, { [SLOT.classSkills]: ['Stealth', 'Insight'], [SLOT.classOptions]: ['Ideal of the Artisan'] });
    expect(derive(sentinel).slots.find((s) => s.id === SLOT.classOption('Ideal of the Artisan', 0, 'proficiency'))!.options).toEqual(
      expect.arrayContaining(['Stealth', 'Insight']),
    );
  });

  it('Vow of the Devoted: universal powers by monk level', () => {
    const slot = (level: number) =>
      derive(at('Monk', level, { [SLOT.classOptions]: ['Vow of the Devoted'] })).slots.find(
        (s) => s.id === SLOT.classOption('Vow of the Devoted', 0, 'powers'),
      )!;
    expect(slot(2).count).toBe(2);
    expect(slot(7).count).toBe(5);
    expect(slot(7).options!.every((n) => getPower(n)!.forceAlignment === 'Universal' && getPower(n)!.level <= 2)).toBe(true);
  });
});

describe('archetypes', () => {
  const at = (classId: string, level: number, archetype: string | null, choices: Record<string, string[]> = {}, speciesId = 'Human') =>
    build({ speciesId, classId, level, choices: { ...(archetype ? { [SLOT.archetype]: [archetype] } : {}), ...choices } });
  const errors = (c: Character) => validate(c, derive(c)).filter((i) => i.severity === 'error');
  const slot = (c: Character, id: string) => derive(c).slots.find((s) => s.id === id);

  it('40 core archetypes, 4 per class, each with an overlay entry and level-3 features', () => {
    expect(ARCHETYPES.length).toBe(40);
    for (const cls of CLASSES) expect(ARCHETYPES.filter((a) => a.className === cls.id).length, cls.id).toBe(4);
    for (const a of ARCHETYPES) {
      expect(ARCHETYPE_MECHANICS[a.id], a.id).toBeDefined();
      expect(a.features.some((f) => f.levels[0] === 3), a.id).toBe(true);
      expect(a.intro.length, a.id).toBeGreaterThan(20);
    }
    expect(Object.keys(ARCHETYPE_MECHANICS).sort()).toEqual(ARCHETYPES.map((a) => a.id).sort());
  });

  it('every overlay grant matches a feature at that level', () => {
    for (const a of ARCHETYPES) {
      for (const g of a.mechanics.grants) {
        if (g.kind === 'proficiencies') continue;
        // Grants are at a level the feature lists, or later (e.g. "choose another at 6th level" in the text).
        const f = a.features.find((x) => x.name === g.feature);
        expect(f, `${a.id}: ${g.feature}`).toBeDefined();
        expect(f!.levels[0], `${a.id}: ${g.feature}`).toBeLessThanOrEqual(g.level);
        if (!f!.levels.includes(g.level)) expect(f!.text, `${a.id}: ${g.feature}`).toMatch(new RegExp(`\\b${g.level}th\\b`));
        if (g.kind === 'lightsaberForm') for (const form of g.forms) expect(LIGHTSABER_FORMS.some((x) => x.name === form), form).toBe(true);
      }
    }
  });

  it('archetype is chosen at level 3 and ignored below it', () => {
    expect(slot(at('Fighter', 2, null), SLOT.archetype)).toBeUndefined();
    expect(slot(at('Fighter', 3, null), SLOT.archetype)).toMatchObject({ step: 'levels', level: 3, count: 1 });
    expect(slot(at('Fighter', 3, null), SLOT.archetype)!.options).toHaveLength(4);
    expect(errors(at('Fighter', 3, null)).some((i) => i.slotId === SLOT.archetype)).toBe(true);
    expect(derive(at('Fighter', 2, 'Blademaster Specialist')).archetype).toBeNull();
    expect(derive(at('Fighter', 3, 'Consular Tradition')).archetype).toBeNull();
    expect(SLOT.archetypeGrant('form').startsWith(`${SLOT.archetype}.`)).toBe(true);
  });

  it('archetype features join the feature list by level', () => {
    const names = (level: number) => derive(at('Fighter', level, 'Shield Specialist')).features.filter((f) => f.source === 'Shield Specialist').map((f) => f.name);
    expect(names(3)).toEqual(['Techcasting', 'Stay in Formation']);
    expect(names(7)).toContain('Rallying Cry');
  });

  it('casting archetypes use their own table', () => {
    expect(derive(at('Fighter', 3, 'Shield Specialist')).casting).toMatchObject({ type: 'Tech', powersKnown: 3, maxPowerLevel: 1 });
    expect(slot(at('Fighter', 3, 'Shield Specialist'), SLOT.powers)!.count).toBe(3);
    expect(derive(at('Berserker', 3, 'Marauder Approach')).casting!.type).toBe('Force');
    expect(derive(at('Operative', 7, 'Beguiler Practice')).casting!.type).toBe('Force');
    expect(derive(at('Fighter', 3, 'Assault Specialist')).casting).toBeNull();
  });

  it('droids cannot take forcecasting archetypes', () => {
    const c = at('Berserker', 3, 'Marauder Approach', {}, 'Droid, Class III');
    expect(errors(c).some((i) => i.slotId === SLOT.archetype && i.message.includes('forcecasting'))).toBe(true);
  });

  it('Tactical Specialist maneuvers and dice come from its table', () => {
    const d = derive(at('Fighter', 7, 'Tactical Specialist'));
    expect(d.slots.find((s) => s.id === SLOT.maneuvers)!.count).toBe(9);
    expect(d.superiority!.dice).toMatch(/^6d/);
    expect(slot(at('Fighter', 9, 'Tactical Specialist'), SLOT.archetypeGrant('versatile.maneuvers'))!.count).toBe(4);
  });

  it('Blademaster Unarmored Defense adds an AC option', () => {
    const c = build({ speciesId: 'Human', classId: 'Fighter', level: 3, scores: [16, 14, 10, 10, 10, 10], choices: { [SLOT.archetype]: ['Blademaster Specialist'] } });
    expect(derive(c).ac.value).toBe(10 + 2 + 3);
  });

  it('proficiency grants, including Crimson Order heavy armor', () => {
    expect(derive(at('Engineer', 3, 'Armormech Engineering')).armor).toEqual(expect.arrayContaining(['Heavy armor']));
    expect(derive(at('Engineer', 3, 'Armormech Engineering')).tools).toContain("Armormech's implements");
    const monk = (choices: Record<string, string[]>) => derive(at('Monk', 3, 'Crimson Order', choices)).armor;
    expect(monk({})).toEqual(['Light armor', 'Medium armor']);
    expect(monk({ [SLOT.classOptions]: ['Vow of the Sentry', 'Vow of Freedom'] })).toContain('Heavy armor');
  });

  it('archetype choices: skills, forms, feature options, capstones', () => {
    const gambler = at('Scholar', 3, 'Gambler Pursuit', { [SLOT.archetypeGrant('skill.skill')]: ['Insight'] });
    expect(derive(gambler).skills.find((s) => s.name === 'Insight')).toMatchObject({ proficient: true, sources: ['Gambler Pursuit'] });
    expect(slot(gambler, SLOT.archetypeGrant('skill.skill'))!.options).toEqual(['Insight', 'Deception', 'Persuasion', 'Sleight of Hand']);

    const shien = (form: string) => at('Guardian', 7, 'Shien/Djem So Form', { [SLOT.archetypeGrant('form')]: [form] });
    expect(slot(shien('Shien Form'), SLOT.archetypeGrant('negotiations.skill'))!.options).toEqual(['Intimidation', 'Persuasion']);
    expect(slot(shien('Djem So Form'), SLOT.archetypeGrant('negotiations.skill'))).toBeUndefined();

    expect(derive(at('Guardian', 3, 'Makashi Form')).features.some((f) => f.name === 'Makashi Form' && f.source === 'Lightsaber form')).toBe(true);

    expect(slot(at('Scout', 3, 'Hunter Technique'), SLOT.archetypeGrant("hunter-s-prey"))!.options).toEqual([
      'Colossus Slayer',
      'Giant Killer',
      'Horde Breaker',
    ]);

    const soresu = derive(at('Guardian', 20, 'Soresu Form', { [SLOT.archetypeGrant('master-of-resilience.ability')]: ['Wisdom'] }));
    expect(soresu.abilities.Constitution.max).toBe(22);
    expect(soresu.abilities.Wisdom.max).toBe(22);
  });

  it('changing archetype resets its choices via nesting', () => {
    const c = at('Guardian', 3, 'Shien/Djem So Form', { [SLOT.archetypeGrant('form')]: ['Shien Form'] });
    expect(Object.keys(c.choices).filter((k) => k.startsWith(`${SLOT.archetype}.`))).toEqual([SLOT.archetypeGrant('form')]);
  });

  it('archetype option lists join the class pool', () => {
    const scholar = derive(at('Scholar', 5, 'Gambler Pursuit'));
    const opts = scholar.slots.find((s) => s.id === SLOT.classOptions)!.options!;
    expect(opts).toContain('Academic Memory');
    expect(opts).toContain('Ace Up Your Sleeve');
    expect(derive(at('Scholar', 5, 'Physician Pursuit')).slots.find((s) => s.id === SLOT.classOptions)!.options).not.toContain('Ace Up Your Sleeve');

    const eng = at('Engineer', 3, 'Armormech Engineering');
    const pool = slot(eng, SLOT.classOptions)!;
    expect(pool.label).toBe('Armormech Modifications');
    expect(pool.count).toBeGreaterThan(0);
    expect(slot(at('Engineer', 3, 'Unstable Engineering'), SLOT.classOptions)).toBeUndefined();
    const arm = availableOptions(CLASSES.find((c) => c.id === 'Engineer')!, derive(eng).archetype);
    expect(arm.find((o) => o.name === 'Advanced Power Fist')).toMatchObject({ minLevel: 11, requires: ['Prototype Power Fist'] });
    expect(arm.find((o) => o.name === 'Accelerated Movement')!.requires).toEqual([]); // "Armor" is the item, not an option
  });

  it('option requirements are enforced; item-type prerequisites are not', () => {
    const eng = (mods: string[]) => at('Engineer', 13, 'Armormech Engineering', { [SLOT.classOptions]: mods });
    expect(errors(eng(['Advanced Power Fist'])).some((i) => i.message.startsWith('Advanced Power Fist requires Prototype Power Fist'))).toBe(true);
    expect(errors(eng(['Accelerated Movement'])).some((i) => i.message.startsWith('Accelerated Movement requires'))).toBe(false);
  });
});
