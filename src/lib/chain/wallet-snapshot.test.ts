import { describe, expect, it } from "vitest";

import type { WalletSnapshot } from "./blockscout";
import { mergeWalletSnapshot } from "./wallet-snapshot";

function snapshot(overrides: Partial<WalletSnapshot> = {}): WalletSnapshot {
  return {
    walletId: "0xwallet",
    address: "0xwallet",
    chainId: 57073,
    native: {
      address: "native",
      symbol: "ETH",
      name: "Ether",
      decimals: 18,
      amount: 2,
      usd: null,
    },
    tokens: [
      {
        address: "0xtoken",
        symbol: "INKO",
        name: "INKO",
        decimals: 18,
        amount: 100,
        usd: null,
      },
    ],
    transfers: [],
    fetchedAt: 100,
    readStatus: {
      native: "ok",
      tokens: "ok",
      tokenTransfers: "ok",
      nativeTransfers: "ok",
    },
    warnings: [],
    ...overrides,
  };
}

describe("mergeWalletSnapshot", () => {
  it("preserves cached native and token data when their read legs fail", () => {
    const previous = snapshot();
    const fresh = snapshot({
      native: { ...snapshot().native, amount: 0 },
      tokens: [],
      readStatus: {
        native: "error",
        tokens: "error",
        tokenTransfers: "ok",
        nativeTransfers: "ok",
      },
      warnings: ["native balance: 503", "token balances: 429"],
    });

    const merged = mergeWalletSnapshot(fresh, previous);
    expect(merged.native.amount).toBe(2);
    expect(merged.tokens).toHaveLength(1);
    expect(merged.readStatus.native).toBe("error");
    expect(merged.warnings).toHaveLength(2);
  });

  it("preserves only the failed transfer source and accepts a successful empty source", () => {
    const previous = snapshot({
      transfers: [
        {
          txHash: "0xtoken-old",
          logIndex: 0,
          symbol: "INKO",
          decimals: 18,
          amount: 1,
          direction: "in",
          counterparty: "0xfrom",
          ts: 10,
          blockNumber: 1,
        },
        {
          txHash: "0xnative-old",
          logIndex: -1,
          symbol: "ETH",
          decimals: 18,
          amount: 1,
          direction: "out",
          counterparty: "0xto",
          ts: 9,
          blockNumber: 1,
        },
      ],
    });
    const fresh = snapshot({
      transfers: [],
      readStatus: {
        native: "ok",
        tokens: "ok",
        tokenTransfers: "ok",
        nativeTransfers: "error",
      },
    });

    const merged = mergeWalletSnapshot(fresh, previous);
    expect(merged.transfers.map((transfer) => transfer.txHash)).toEqual(["0xnative-old"]);
  });

  it("clears cached data when a source succeeds with an empty result", () => {
    const previous = snapshot();
    const fresh = snapshot({ tokens: [], transfers: [] });
    const merged = mergeWalletSnapshot(fresh, previous);
    expect(merged.tokens).toEqual([]);
    expect(merged.transfers).toEqual([]);
  });
});
