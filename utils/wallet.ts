/**
 * Wallet maths, formatting and validation in one place.
 *
 * The wallet UI used to do this arithmetic inline in several components and
 * the copies drifted: a STEEM transfer to savings never updated
 * `savings_steem`, and "available to delegate" added back the part of a power
 * down that had already been withdrawn. Every screen that shows or spends a
 * balance now goes through these helpers.
 */

export type WalletCurrency = "STEEM" | "SBD";

/** Steem amounts carry at most three decimals. */
export const AMOUNT_PRECISION = 3;

/** The chain rejects transfers below this. */
export const MIN_TRANSFER = 0.001;

/** A Steem memo is capped at 2048 bytes. */
export const MEMO_MAX_BYTES = 2048;

/** Strict parse: "", "-1", "1e3", "abc", "1.2.3" all return null. */
export function parseAmount(value: string): number | null {
  const text = (value ?? "").trim();
  if (!/^(\d+\.?\d*|\.\d+)$/.test(text)) return null;
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

export function roundAmount(
  value: number,
  decimals = AMOUNT_PRECISION,
): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/** 12.3456 → "12.346"; 0 → "0". Used for every balance in the wallet. */
export function formatAmount(
  value: number,
  decimals = AMOUNT_PRECISION,
): string {
  if (!Number.isFinite(value)) return "0";
  return roundAmount(value, decimals).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return "$0.00";
  return value.toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  });
}

/**
 * The error to show under an amount field, or null when it is spendable.
 * `available` is the liquid balance; `label` is what the message calls it
 * ("STEEM", "SBD", "SP").
 */
export function validateAmount(
  value: string,
  available: number,
  label?: string,
): string | null {
  const amount = parseAmount(value);
  const unit = label ? ` ${label}` : "";
  if (amount === null) return "Enter an amount.";
  if (amount <= 0) return "Amount must be greater than 0.";
  if (amount < MIN_TRANSFER) return `Minimum is ${MIN_TRANSFER}${unit}`;
  if (Math.abs(amount - roundAmount(amount)) > 1e-9) {
    return "Use at most 3 decimal places.";
  }
  if (amount > available + 1e-9) {
    return `Only ${formatAmount(available)}${unit} available`;
  }
  return null;
}

/** Byte length, because the chain limit is bytes and memos can be non-ASCII. */
export function memoByteLength(memo: string): number {
  if (!memo) return 0;
  if (typeof TextEncoder === "undefined") return memo.length;
  return new TextEncoder().encode(memo).length;
}

export function validateMemoLength(memo: string): string | null {
  if (memoByteLength(memo) > MEMO_MAX_BYTES) {
    return `Memo is too long (max ${MEMO_MAX_BYTES} bytes).`;
  }
  return null;
}

export type WalletSp = {
  ownSP: number;
  inSP: number;
  outSP: number;
  powerdownSP: number;
  effectiveSP: number;
  availableSP: number;
};

/**
 * Steem Power breakdown from raw vests.
 *
 * - `effectiveSP` is voting weight: owned minus delegated out plus delegated in.
 * - `availableSP` is what can be delegated or powered down: owned minus
 *   delegated out minus the part locked in an active power down. The previous
 *   formula added `powerdown_done` back, which is the part that already left
 *   the account, so it over-reported what was available.
 */
export function walletMath(
  account: AccountExt,
  vestsToSteem: (vests: number | string) => number,
): WalletSp {
  const ownSP = vestsToSteem(account.vests_own);
  const inSP = vestsToSteem(account.vests_in);
  const outSP = vestsToSteem(account.vests_out);
  const powerdownSP = vestsToSteem(account.powerdown);

  return {
    ownSP,
    inSP,
    outSP,
    powerdownSP,
    effectiveSP: Math.max(0, ownSP - outSP + inSP),
    availableSP: Math.max(0, ownSP - outSP - powerdownSP),
  };
}

/**
 * Optimistic account after a transfer, so the cards update before the next
 * SDS read. `router.refresh()` replaces this with the authoritative numbers.
 *
 * A transfer always spends liquid balance. Savings only grow when the transfer
 * targets your own savings (`transfer_to_savings` to yourself); sending to
 * someone else's savings leaves your savings untouched.
 */
export function applyTransfer(
  account: AccountExt,
  options: {
    amount: number;
    currency: WalletCurrency;
    toSavings: boolean;
    targetIsSelf: boolean;
  },
): AccountExt {
  const { amount, currency, toSavings, targetIsSelf } = options;
  const next = { ...account };

  if (currency === "STEEM") {
    next.balance_steem = Math.max(0, Number(account.balance_steem) - amount);
    if (toSavings && targetIsSelf) {
      next.savings_steem = Number(account.savings_steem) + amount;
    }
  } else {
    next.balance_sbd = Math.max(0, Number(account.balance_sbd) - amount);
    if (toSavings && targetIsSelf) {
      next.savings_sbd = Number(account.savings_sbd) + amount;
    }
  }

  return next;
}

/** Optimistic account after converting SBD to STEEM (STEEM arrives in 3.5 days). */
export function applyConvert(account: AccountExt, amount: number): AccountExt {
  return {
    ...account,
    balance_sbd: Math.max(0, Number(account.balance_sbd) - amount),
  };
}
