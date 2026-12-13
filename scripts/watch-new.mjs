// The feed is newest-reposted first, so only the unseen ids ABOVE the first
// already-seen one are new. Unseen ids further down are older reposts that slid
// into view (for example after the account removed some), not news.
export function newReposts(reposts, seen) {
  const known = new Set(seen);
  const firstKnown = reposts.findIndex((repost) => known.has(repost.id));
  return firstKnown === -1 ? reposts : reposts.slice(0, firstKnown);
}

export function rememberIds(reposts, seen, max = 1000) {
  return [...new Set([...reposts.map((repost) => repost.id), ...seen])].slice(0, max);
}
