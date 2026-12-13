// A merge carries independent edits forward but does not guess the user's
// intent when the same transaction, account or preference changed twice.
const MISSING = Symbol("missing");
const fields = ["code", "defaultAccountId", "statsRange", "hideAccountBalances"];
const groups = ["accounts", "rows"];

function canonical(value) {
  if (value === MISSING) return undefined;
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  return "{" + Object.keys(value).sort().map(key =>
    JSON.stringify(key) + ":" + canonical(value[key])
  ).join(",") + "}";
}

const equal = (a, b) => a === b || canonical(a) === canonical(b);
function lookup(obj, key) {
  return Object.hasOwn(obj, key) ? obj[key] : MISSING;
}

function choose(base, local, remote, path, conflicts) {
  if (equal(local, remote) || equal(remote, base)) return local;
  if (equal(local, base)) return remote;
  conflicts.push(path);
  return MISSING;
}

function byId(entries) {
  const result = new Map();
  for (const row of entries) {
    if (!row || typeof row.id !== "string" || !row.id || result.has(row.id)) {
      throw new TypeError("An entry has a missing or duplicate identifier.");
    }
    result.set(row.id, row);
  }
  return result;
}

function validate(s) {
  if (!s || typeof s.code !== "string" || !/^[A-Z]{3}$/.test(s.code)
      || !groups.every(key => Array.isArray(s[key]))) {
    throw new TypeError("Not a Budgy snapshot.");
  }
}

export function sameSnapshot(left, right) {
  for (const item of [left, right]) validate(item);
  if (fields.some(key => !equal(lookup(left, key), lookup(right, key)))) return false;
  return groups.every(key => {
    const l = byId(left[key]), r = byId(right[key]);
    return l.size === r.size && [...l].every(([id, value]) => equal(value, r.get(id)));
  });
}

export function mergeSnapshots(base, local, remote) {
  for (const snapshot of [base, local, remote]) validate(snapshot);
  const conflicts = [];
  const merged = {};
  for (const field of fields) {
    const value = choose(lookup(base, field), lookup(local, field),
      lookup(remote, field), field, conflicts);
    if (value !== MISSING) merged[field] = value;
  }
  for (const key of groups) {
    const baseMap = byId(base[key]), localMap = byId(local[key]), remoteMap = byId(remote[key]);
    const ids = new Set([...localMap.keys(), ...remoteMap.keys(), ...baseMap.keys()]);
    merged[key] = [];
    for (const id of ids) {
      const value = choose(baseMap.get(id) ?? MISSING, localMap.get(id) ?? MISSING,
        remoteMap.get(id) ?? MISSING, key + "/" + id, conflicts);
      if (value !== MISSING) merged[key].push(value);
    }
  }
  if (conflicts.length) return { snapshot: null, conflicts };
  const accountIds = new Set(merged.accounts.map(account => account.id));
  for (const row of merged.rows) {
    if (row.accountId != null && !accountIds.has(row.accountId)) {
      conflicts.push("rows/" + row.id + "/accountId");
    }
  }
  if (merged.defaultAccountId != null && !accountIds.has(merged.defaultAccountId)) {
    conflicts.push("defaultAccountId");
  }
  return conflicts.length ? { snapshot: null, conflicts } : { snapshot: merged, conflicts };
}
