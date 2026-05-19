import { StemCategory } from '@crowdmix/shared';
import type { VoteResult } from '@crowdmix/shared';

/**
 * In-memory tally per session/round.
 * Structure: sessionId → category → stemId → Set<visitorId>
 * 1 vote par visitor par catégorie : changer son choix = remplace la sélection.
 */
type CategoryTally = Map<string /* stemId */, Set<string /* visitorId */>>;
type RoundTally = Map<StemCategory, CategoryTally>;

const tallies = new Map<string /* sessionId */, RoundTally>();

function getOrCreate(sessionId: string): RoundTally {
  let t = tallies.get(sessionId);
  if (!t) {
    t = new Map();
    tallies.set(sessionId, t);
  }
  return t;
}

export function resetSession(sessionId: string) {
  tallies.delete(sessionId);
}

export function castVote(
  sessionId: string,
  visitorId: string,
  category: StemCategory,
  stemId: string,
) {
  const round = getOrCreate(sessionId);
  let cat = round.get(category);
  if (!cat) {
    cat = new Map();
    round.set(category, cat);
  }
  // Remove this visitor from any previous stem in same category
  for (const voters of cat.values()) voters.delete(visitorId);
  let voters = cat.get(stemId);
  if (!voters) {
    voters = new Set();
    cat.set(stemId, voters);
  }
  voters.add(visitorId);
}

export function getResults(sessionId: string): VoteResult[] {
  const round = tallies.get(sessionId);
  if (!round) return [];
  const totalsPerCategory = new Map<StemCategory, number>();
  const items: { stemId: string; category: StemCategory; votes: number }[] = [];
  for (const [category, cat] of round) {
    let total = 0;
    for (const [stemId, voters] of cat) {
      items.push({ stemId, category, votes: voters.size });
      total += voters.size;
    }
    totalsPerCategory.set(category, total);
  }
  return items.map((it) => ({
    ...it,
    percentage:
      (totalsPerCategory.get(it.category) ?? 0) === 0
        ? 0
        : Math.round((it.votes / (totalsPerCategory.get(it.category) ?? 1)) * 100),
  }));
}

export function getWinningStemIds(sessionId: string): Map<StemCategory, string | null> {
  const out = new Map<StemCategory, string | null>();
  const round = tallies.get(sessionId);
  if (!round) return out;
  for (const [category, cat] of round) {
    let bestId: string | null = null;
    let bestCount = -1;
    for (const [stemId, voters] of cat) {
      if (voters.size > bestCount) {
        bestCount = voters.size;
        bestId = stemId;
      }
    }
    out.set(category, bestId);
  }
  return out;
}
