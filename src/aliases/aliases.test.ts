import { describe, expect, it } from 'vitest';
import { compileAliases, EXAMPLE_PACK, parsePack, type AliasEntry } from '.';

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
