import {mergeSnapshots, sameSnapshot} from "./reconcile";

const select = "revision,snapshot";
const failure = (error) => ({status: "retry", code: error?.code ?? "connection"});

// adapter receives a signed-in client's Supabase instance. It never accepts a
// service-role key or a user ID supplied by the app.
export function supabaseWorkspace(client) {
  const table = () => client.from("budgy_workspaces");
  return {
    read: () => table().select(select).maybeSingle(),
    create: (snapshot) => table().insert({snapshot}).select(select).single(),
    compareAndSwap: (revision, snapshot) =>
      table().update({snapshot}).eq("revision", revision).select(select).maybeSingle(),
  };
}

export async function syncOnce(api, local, checkpoint, {initialUploadAllowed = false} = {}) {
  try {
    const incoming = await api.read();
    if (incoming.error) return failure(incoming.error);
    const remote = incoming.data;
    if (!remote) {
      // Do not silently re-create a workspace or upload existing records.
      if (checkpoint?.base) return {status: "review", reason: "workspace-missing"};
      if (!initialUploadAllowed) return {status: "review", reason: "confirm-first-upload"};
      const created = await api.create(local);
      return created.error || !created.data
        ? failure(created.error)
        : {status: "synced", value: created.data};
    }
    if (!checkpoint?.base) {
      if (local.rows.length || local.accounts.length) {
        return {status: "review", reason: "both-devices-have-data", existing: remote};
      }
      return {status: "synced", value: remote};
    }
    if (remote.revision < checkpoint.revision) {
      return {status: "review", reason: "server-history-changed"};
    }
    const result = mergeSnapshots(checkpoint.base, local, remote.snapshot);
    if (result.conflicts.length) {
      return {status: "review", reason: "conflicting-edits", conflicts: result.conflicts};
    }
    if (sameSnapshot(result.snapshot, remote.snapshot)) {
      return {status: "synced", value: remote};
    }
    // The server increments revision in a trigger. No row means another
    // device changed the workspace since we read it; keep local data and retry.
    const saved = await api.compareAndSwap(remote.revision, result.snapshot);
    return saved.error || !saved.data
      ? failure(saved.error ?? {code: "revision-changed"})
      : {status: "synced", value: saved.data};
  } catch {
    return failure();
  }
}
