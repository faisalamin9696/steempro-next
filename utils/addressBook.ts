/**
 * A per-account address book for transfers: recipient plus the memo that goes
 * with it (exchange deposit tags, mostly).
 *
 * Stored in `localStorage` under the session account, so two people sharing a
 * browser do not see each other's entries. It is public data — an account name
 * and a memo — but it never leaves the device. Writes are best-effort: a
 * browser with storage disabled simply gets an empty book.
 */

export type SavedRecipient = {
  account: string;
  memo: string;
  savedAt: number;
};

const PREFIX = "steempro.addressbook.v1";

/** Enough for real use, small enough to stay a list and not a database. */
export const ADDRESS_BOOK_LIMIT = 20;

function storageKey(owner: string): string {
  return `${PREFIX}.${owner.toLowerCase()}`;
}

function isSavedRecipient(value: unknown): value is SavedRecipient {
  if (!value || typeof value !== "object") return false;
  const entry = value as Partial<SavedRecipient>;
  return (
    typeof entry.account === "string" &&
    entry.account.length > 0 &&
    typeof entry.memo === "string" &&
    typeof entry.savedAt === "number"
  );
}

export function readSavedRecipients(owner: string): SavedRecipient[] {
  if (!owner || typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey(owner));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isSavedRecipient)
      .sort((a, b) => b.savedAt - a.savedAt)
      .slice(0, ADDRESS_BOOK_LIMIT);
  } catch {
    return [];
  }
}

function write(owner: string, entries: SavedRecipient[]): SavedRecipient[] {
  if (!owner || typeof window === "undefined") return entries;
  try {
    window.localStorage.setItem(
      storageKey(owner),
      JSON.stringify(entries.slice(0, ADDRESS_BOOK_LIMIT)),
    );
  } catch {
    // Private mode or a full quota: keep the in-memory list for this session.
  }
  return entries;
}

/** Add or update one recipient; the same account is never stored twice. */
export function saveRecipient(
  owner: string,
  account: string,
  memo: string,
): SavedRecipient[] {
  const name = account.toLowerCase();
  const entry: SavedRecipient = {
    account: name,
    memo: memo.trim(),
    savedAt: Date.now(),
  };
  const existing = readSavedRecipients(owner).filter(
    (item) => item.account !== name,
  );
  return write(owner, [entry, ...existing]);
}

export function removeRecipient(
  owner: string,
  account: string,
): SavedRecipient[] {
  const name = account.toLowerCase();
  return write(
    owner,
    readSavedRecipients(owner).filter((item) => item.account !== name),
  );
}
