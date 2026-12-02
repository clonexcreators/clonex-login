// V2 Runtime (Storymode V2) deep links.
// Runtime reads `?token=<CloneX token id>` (and optional `&mode=locker|animate|studio`) on open and
// assembles that clone (apps/web-assembler/src/launchRequest.ts + shell/workspace.ts in CloneX_Runtime,
// checked against the live v2.clonex.wtf bundle on 2026-12-01). It signs in with the same
// clonex_session cookie via /v1/session/me, so a holder signed in here arrives signed in there.
// Runtime assembles CloneX only; Animus has no Runtime yet.

export const RUNTIME_URL = 'https://v2.clonex.wtf';
export const CLONEX_CONTRACT = '0x49cf6f5d44e70224e2e23fdcdd2c053f30ada28b';

export type RuntimeMode = 'locker' | 'animate' | 'studio';

export function runtimeUrl(tokenId: string | number, mode: RuntimeMode = 'locker'): string {
  const id = String(tokenId).trim();
  if (!/^\d{1,6}$/.test(id)) return RUNTIME_URL;
  const params = new URLSearchParams({ token: id });
  if (mode !== 'locker') params.set('mode', mode);
  return `${RUNTIME_URL}/?${params.toString()}`;
}

/** True for items Runtime can open (CloneX only). */
export function opensInRuntime(item: { collection?: string; contract?: string }): boolean {
  return item.collection === 'clonex' || item.contract?.toLowerCase() === CLONEX_CONTRACT;
}
