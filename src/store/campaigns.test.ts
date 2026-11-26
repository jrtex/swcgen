import { beforeEach, describe, expect, it } from 'vitest';
import { buildCampaignFile, characterForExport, charactersIn, migrateState, useStore } from '.';
import { DEFAULT_ALIASES, EXAMPLE_PACK } from '../aliases';
import { createCharacter } from '../model/character';

const S = () => useStore.getState();

beforeEach(() => {
  useStore.setState({
    characters: {},
    order: [],
    campaigns: {},
    campaignOrder: [],
    settings: { includeExpanded: false, theme: 'dark', aliases: DEFAULT_ALIASES },
  });
});

const named = (id: string, name: string) => S().update(id, (c) => ({ ...c, details: { ...c.details, name } }));

describe('campaigns', () => {
  it('migrates v4 state: no campaigns, characters loose', () => {
    const c = createCharacter();
    const { campaignId: _drop, ...old } = c;
    const out = migrateState({ characters: { [c.id]: old }, order: [c.id], settings: { includeExpanded: false, theme: 'dark', aliases: DEFAULT_ALIASES } }, 4);
    expect(out.campaigns).toEqual({});
    expect(out.campaignOrder).toEqual([]);
    expect(out.characters[c.id].campaignId).toBeNull();
  });

  it('creates characters inside a campaign and keeps the campaign on duplicate', () => {
    const camp = S().createCampaign('Outer Rim');
    const id = S().create(camp);
    const copy = S().duplicate(id)!;
    expect(S().characters[id].campaignId).toBe(camp);
    expect(S().characters[copy].campaignId).toBe(camp);
    const stray = S().create('no-such-campaign');
    expect(S().characters[stray].campaignId).toBeNull();
  });

  it('makes campaign names unique', () => {
    S().createCampaign('Outer Rim');
    const b = S().createCampaign('outer rim');
    expect(S().campaigns[b].name).toBe('outer rim (2)');
  });

  it('moves characters between campaigns', () => {
    const a = S().createCampaign('A');
    const b = S().createCampaign('B');
    const id = S().create(a);
    S().moveCharacter(id, b);
    expect(charactersIn(S(), b).map((c) => c.id)).toEqual([id]);
    S().moveCharacter(id, null);
    expect(charactersIn(S(), null).map((c) => c.id)).toEqual([id]);
  });

  it('keeps characters, without a campaign, when the campaign is deleted', () => {
    const camp = S().createCampaign('A');
    const id = S().create(camp);
    S().deleteCampaign(camp);
    expect(S().campaigns[camp]).toBeUndefined();
    expect(S().campaignOrder).toEqual([]);
    expect(S().characters[id].campaignId).toBeNull();
  });

  it('resets campaigns to Star Wars defaults when their alias set is deleted', () => {
    const set = S().addAliasSet(EXAMPLE_PACK);
    const camp = S().createCampaign('A');
    S().updateCampaign(camp, { aliasSetId: set });
    S().setActiveAliasSet(set);
    S().deleteAliasSet(set);
    expect(S().campaigns[camp].aliasSetId).toBeNull();
    expect(S().settings.aliases.activeId).toBeNull();
  });
});

describe('export / import', () => {
  it('leaves campaign membership out of character files', () => {
    const camp = S().createCampaign('A');
    const id = S().create(camp);
    const c = S().characters[id];
    expect('campaignId' in characterForExport(c)).toBe(false);
  });

  it('imports a character file into the given campaign, never overwriting', () => {
    const camp = S().createCampaign('A');
    const id = S().create(null);
    const text = JSON.stringify(characterForExport(S().characters[id]));
    const r = S().importJson(text, camp);
    expect(r.kind).toBe('character');
    expect(r.id).not.toBe(id);
    expect(S().characters[r.id].campaignId).toBe(camp);
    const loose = S().importJson(text).id;
    expect(S().characters[loose].campaignId).toBeNull();
  });

  it('round-trips a campaign with its alias set and characters', () => {
    const set = S().addAliasSet(EXAMPLE_PACK);
    const camp = S().createCampaign('Outer Rim');
    S().updateCampaign(camp, { aliasSetId: set, description: 'Thursdays' });
    const a = S().create(camp);
    const b = S().create(camp);
    named(a, 'Kira');
    named(b, 'Dex');
    S().create(null); // not part of the campaign

    const file = buildCampaignFile(S(), camp)!;
    expect(file.characters.map((c) => c.details.name)).toEqual(['Dex', 'Kira']);
    expect(file.characters.every((c) => !('campaignId' in c))).toBe(true);
    expect(file.aliasSet?.name).toBe('Generic');

    const r = S().importJson(JSON.stringify(file));
    expect(r.kind).toBe('campaign');
    const imported = S().campaigns[r.id];
    expect(imported.name).toBe('Outer Rim (2)');
    expect(imported.description).toBe('Thursdays');
    // Same name + entries: the existing set is reused, not duplicated.
    expect(imported.aliasSetId).toBe(set);
    expect(S().settings.aliases.sets).toHaveLength(1);
    // Ids clashed with the originals, so the imports got new ones.
    const members = charactersIn(S(), r.id);
    expect(members.map((c) => c.details.name)).toEqual(['Dex', 'Kira']);
    expect(members.some((c) => c.id === a || c.id === b)).toBe(false);
    expect(charactersIn(S(), camp)).toHaveLength(2);
  });

  it('adds the alias set when no identical one exists', () => {
    const file = {
      kind: 'swcgen-campaign',
      version: 1,
      campaign: { name: 'Fantasy', description: '' },
      aliasSet: { name: 'Elves', entries: [{ from: 'Wookiee', to: 'Elf', wholeWord: true }] },
      characters: [characterForExport(createCharacter())],
    };
    const r = S().importJson(JSON.stringify(file));
    const setId = S().campaigns[r.id].aliasSetId;
    expect(S().settings.aliases.sets.find((x) => x.id === setId)?.name).toBe('Elves');
    expect(charactersIn(S(), r.id)).toHaveLength(1);
  });

  it('rejects broken campaign files with a readable error', () => {
    expect(() => S().importJson(JSON.stringify({ kind: 'swcgen-campaign', version: 1, campaign: {} }))).toThrow(/characters/);
    expect(() =>
      S().importJson(JSON.stringify({ kind: 'swcgen-campaign', version: 1, campaign: {}, characters: [{ schemaVersion: 99 }] })),
    ).toThrow(/Character 1/);
  });
});
