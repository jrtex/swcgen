import { describe, expect, it } from 'vitest';
import { createCharacter, parseCharacter, type Character } from '../model/character';
import { BACKGROUNDS, CLASSES, FEATS, SPECIES, getPower, parseSkillChoice } from '../data';
import { SPECIES_MECHANICS } from '../data/overlay/species';
import { BACKGROUND_MECHANICS } from '../data/overlay/backgrounds';
import { CLASS_MECHANICS } from '../data/overlay/classes';
import { SLOT, derive, featPrereqProblem, validate } from '.';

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
