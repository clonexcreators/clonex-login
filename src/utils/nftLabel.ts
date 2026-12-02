// CloneX / Animus labels.
// The on-chain token id is NOT the clone number: "CloneX #1651" is token 8307.
// The number people know lives only in the metadata name ("CloneX #1651"),
// so it is read from there (the same rule V2 Runtime uses in holderClones.ts).
// Token ids stay in links (Runtime ?token=, GRO, OpenSea, thumbnails), never
// in a "#N" label.

const COLLECTION_NAMES: Record<string, string> = {
  clonex: 'CloneX',
  animus: 'Animus',
  animus_eggs: 'Animus Egg',
  clonex_vials: 'CloneX Vial',
};

/** The number from a metadata name such as "CloneX #1651", or null. */
export function itemNumber(name?: string | null): string | null {
  const match = name?.match(/#\s*(\d{1,6})\b/);
  return match ? match[1] : null;
}

/** Display name: the metadata name, else "<Collection> · token N". */
export function itemName(item: { name?: string | null; collection?: string; tokenId: string | number }): string {
  if (item.name && item.name.trim()) return item.name.trim();
  const label = (item.collection && COLLECTION_NAMES[item.collection]) || item.collection || 'Token';
  return `${label} · token ${item.tokenId}`;
}

/** Short tile label: "#1651" from the name, else "Token 8307". */
export function itemShortLabel(item: { name?: string | null; tokenId: string | number }): string {
  const n = itemNumber(item.name);
  return n ? `#${n}` : `Token ${item.tokenId}`;
}
