import { parsePack, type AliasPack } from '../aliases';
import { parseCharacter, type Character } from './character';

/**
 * A campaign groups characters and picks the alias set they're shown with.
 * Membership lives on the character (`Character.campaignId`), so a character
 * is in at most one campaign.
 */
export interface Campaign {
  id: string;
  name: string;
  description: string;
  /** The alias set used inside this campaign; null = Star Wars defaults. */
  aliasSetId: string | null;
  createdAt: string;
  updatedAt: string;
}

export const CAMPAIGN_FILE_KIND = 'swcgen-campaign';

/** A whole campaign as an export file: the campaign, its alias set and its characters. */
export interface CampaignFile {
  kind: typeof CAMPAIGN_FILE_KIND;
  version: 1;
  campaign: { name: string; description: string };
  aliasSet: AliasPack | null;
  characters: Character[];
}

export function isCampaignFile(json: unknown): boolean {
  return !!json && typeof json === 'object' && (json as Record<string, unknown>).kind === CAMPAIGN_FILE_KIND;
}

/** Validates an imported campaign file. Throws an Error with a readable message. */
export function parseCampaignFile(json: unknown): CampaignFile {
  if (!isCampaignFile(json)) throw new Error('Not a campaign file.');
  const o = json as Record<string, unknown>;
  if (o.version !== 1) throw new Error(`Unsupported campaign file version: ${String(o.version)}`);
  const c = (o.campaign ?? {}) as Record<string, unknown>;
  if (!Array.isArray(o.characters)) throw new Error('Campaign file is missing its "characters" list.');
  const characters = o.characters.map((x, i) => {
    try {
      return parseCharacter(x);
    } catch (e) {
      throw new Error(`Character ${i + 1}: ${(e as Error).message}`);
    }
  });
  let aliasSet: AliasPack | null = null;
  if (o.aliasSet != null) {
    try {
      aliasSet = parsePack(o.aliasSet);
    } catch (e) {
      throw new Error(`Alias set: ${(e as Error).message}`);
    }
  }
  return {
    kind: CAMPAIGN_FILE_KIND,
    version: 1,
    campaign: {
      name: typeof c.name === 'string' && c.name.trim() ? c.name : 'Imported campaign',
      description: typeof c.description === 'string' ? c.description : '',
    },
    aliasSet,
    characters,
  };
}
