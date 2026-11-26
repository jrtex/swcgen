import { describe, expect, it } from 'vitest';
import {
  activeEntries,
  compileAliases,
  entriesFor,
  scopedSetId,
  DEFAULT_ALIASES,
  EXAMPLE_PACK,
  migrateAliases,
  parsePack,
  uniqueName,
  type AliasEntry,
} from '.';

const w = (from: string, to: string, wholeWord = true): AliasEntry => ({ from, to, wholeWord });

describe('compileAliases', () => {
  it('is the identity with no entries', () => {
    const t = compileAliases([]);
    expect(t('Force powers')).toBe('Force powers');
    expect(t(null)).toBe('');
    expect(compileAliases([w('  ', 'x')])('Force')).toBe('Force');
  });

  it('preserves casing', () => {
    const t = compileAliases([w('Force', 'Telekinetic')]);
    expect(t('Force powers')).toBe('Telekinetic powers');
    expect(t('the force is strong')).toBe('the telekinetic is strong');
    expect(t('FORCE POINTS')).toBe('TELEKINETIC POINTS');
  });

  it('keeps a mixed-case alias as typed for capitalised matches', () => {
    const t = compileAliases([w('Wookiee', 'McBear')]);
    expect(t('Wookiee')).toBe('McBear');
  });

  it('prefers longer terms', () => {
    const t = compileAliases([w('Force', 'Psi'), w('Force Points', 'Focus')]);
    expect(t('Force Points and Force powers')).toBe('Focus and Psi powers');
  });

  it('matches whole words, with plurals', () => {
    const t = compileAliases([w('Force', 'Telekinetic'), w('Droid', 'Construct')]);
    expect(t('Forced march')).toBe('Forced march');
    expect(t('forcecasting')).toBe('forcecasting');
    expect(t('Droids and droid')).toBe('Constructs and construct');
    expect(t('Force-sensitive')).toBe('Telekinetic-sensitive');
    expect(t('**Force**')).toBe('**Telekinetic**');
  });

  it('matches inside words when wholeWord is off', () => {
    const t = compileAliases([w('Force', 'Telekinetic'), w('forcecasting', 'telekinetic casting', false)]);
    expect(t('Forcecasting classes use forcecasting')).toBe('Telekinetic casting classes use telekinetic casting');
  });

  it('escapes regex characters', () => {
    const t = compileAliases([w('C-3PO (droid)', 'Golem')]);
    expect(t('Meet C-3PO (droid).')).toBe('Meet Golem.');
  });

  it('example pack translates typical text', () => {
    const t = compileAliases(EXAMPLE_PACK.entries);
    expect(t("Droids can't take forcecasting classes")).toBe("Constructs can't take telekinetic casting classes");
    expect(t('Tech powers')).toBe('Gadget powers');
    expect(t('Technique')).toBe('Technique');
  });
});

describe('parsePack', () => {
  it('accepts a valid pack and defaults wholeWord', () => {
    expect(parsePack({ name: 'X', entries: [{ from: 'Force', to: 'Psi' }] })).toEqual({
      name: 'X',
      entries: [{ from: 'Force', to: 'Psi', wholeWord: true }],
    });
  });

  it('rejects bad input', () => {
    expect(() => parsePack(null)).toThrow();
    expect(() => parsePack({ name: 'X' })).toThrow(/entries/);
    expect(() => parsePack({ entries: [{ from: 'a' }] })).toThrow(/Entry 1/);
  });
});

describe('alias sets', () => {
  const set = (id: string, entries: AliasEntry[] = [w('Force', 'Psi')]) => ({ id, name: id, entries });

  it('activeEntries returns the active set, or nothing', () => {
    const a = { sets: [set('a'), set('b', [w('Tech', 'Gadget')])], activeId: 'b' };
    expect(activeEntries(a)).toEqual([w('Tech', 'Gadget')]);
    expect(activeEntries({ ...a, activeId: null })).toEqual([]);
    expect(activeEntries({ ...a, activeId: 'gone' })).toEqual([]);
    expect(activeEntries(undefined)).toEqual([]);
  });

  it('uniqueName avoids clashes, ignoring case', () => {
    expect(uniqueName('Generic', [])).toBe('Generic');
    expect(uniqueName('Generic', ['generic'])).toBe('Generic (2)');
    expect(uniqueName('Generic', ['Generic', 'Generic (2)'])).toBe('Generic (3)');
    expect(uniqueName('  ', [])).toBe('Untitled');
  });

  it('migrates the single-pack shape', () => {
    const pack = { name: 'Fantasy', entries: [w('Force', 'Magic')] };
    const on = migrateAliases({ enabled: true, pack });
    expect(on.sets).toHaveLength(1);
    expect(on.sets[0]).toMatchObject(pack);
    expect(on.activeId).toBe(on.sets[0].id);

    const off = migrateAliases({ enabled: false, pack });
    expect(off.sets).toHaveLength(1);
    expect(off.activeId).toBeNull();

    expect(migrateAliases({ enabled: true, pack: { name: 'x', entries: [] } })).toEqual(DEFAULT_ALIASES);
    expect(migrateAliases('garbage')).toEqual(DEFAULT_ALIASES);
    expect(migrateAliases(undefined)).toEqual(DEFAULT_ALIASES);
  });

  it('leaves the sets shape alone', () => {
    const a = { sets: [set('a')], activeId: 'a' };
    expect(migrateAliases(a)).toBe(a);
  });
});

describe('alias scope', () => {
  const a = { sets: [{ id: 's1', ...EXAMPLE_PACK }, { id: 's2', name: 'B', entries: [w('Force', 'Magic')] }], activeId: 's1' };

  it('uses the global default outside campaigns', () => {
    expect(scopedSetId(a, undefined)).toBe('s1');
  });

  it("uses the campaign's own set inside a campaign, even when it's the Star Wars defaults", () => {
    expect(scopedSetId(a, { aliasSetId: 's2' })).toBe('s2');
    expect(scopedSetId(a, { aliasSetId: null })).toBeNull();
  });

  it('resolves entries by set id', () => {
    expect(entriesFor(a, 's2')).toEqual([w('Force', 'Magic')]);
    expect(entriesFor(a, null)).toEqual([]);
    expect(entriesFor(a, 'gone')).toEqual([]);
  });
});
