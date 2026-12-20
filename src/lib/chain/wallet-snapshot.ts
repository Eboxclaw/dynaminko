import type { ChainTransfer, WalletSnapshot } from "./blockscout";

/**
 * Merge a new read with the last known snapshot by source leg.
 *
 * Only failed legs reuse cached values. A successful empty response is
 * authoritative and intentionally replaces the cached value with an empty
 * collection. Native transfers are identified by logIndex === -1, matching
 * the native-transfer mapper in blockscout.ts.
 */
export function mergeWalletSnapshot(
  fresh: WalletSnapshot,
  previous: WalletSnapshot | null,
): WalletSnapshot {
  if (!previous) return fresh;

  // Older IndexedDB snapshots predate readStatus. Treat their fields as
  // complete because that is the only information those snapshots contain.
  const status = fresh.readStatus;
  if (!status) return fresh;

  const freshTokenTransfers = fresh.transfers.filter((transfer) => transfer.logIndex !== -1);
  const freshNativeTransfers = fresh.transfers.filter((transfer) => transfer.logIndex === -1);
  const oldTokenTransfers = previous.transfers.filter((transfer) => transfer.logIndex !== -1);
  const oldNativeTransfers = previous.transfers.filter((transfer) => transfer.logIndex === -1);

  const transfers: ChainTransfer[] = [
    ...(status.tokenTransfers === "ok" ? freshTokenTransfers : oldTokenTransfers),
    ...(status.nativeTransfers === "ok" ? freshNativeTransfers : oldNativeTransfers),
  ];
  const uniqueTransfers = Array.from(
    new Map(transfers.map((transfer) => [`${transfer.txHash}:${transfer.logIndex}`, transfer])).values(),
  ).sort((a, b) => b.ts - a.ts);

  return {
    ...fresh,
    native: status.native === "error" ? previous.native : fresh.native,
    tokens: status.tokens === "error" ? previous.tokens : fresh.tokens,
    transfers: uniqueTransfers,
  };
}
