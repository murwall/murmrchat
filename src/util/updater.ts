import { useEffect, useSyncExternalStore } from "react";
import { invoke } from "@tauri-apps/api/core";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { alertDialog } from "./dialogs";

export const RELEASES_URL = "https://github.com/murwall/murmrchat/releases/latest";

const FIRST_CHECK_MS = 10_000;
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

/** Only the packaged app can update itself. */
export const updatesSupported = !import.meta.env.DEV && "__TAURI_INTERNALS__" in window;

export type UpdateState =
  | { kind: "none" }
  | { kind: "available"; version: string }
  | { kind: "downloading"; version: string; percent: number | null }
  | { kind: "installing"; version: string }
  | { kind: "error"; version: string };

let state: UpdateState = { kind: "none" };
let pending: Update | null = null;
let checking: Promise<Update | null> | null = null;
const listeners = new Set<() => void>();

function setState(next: UpdateState) {
  state = next;
  listeners.forEach((l) => l());
}

function log(message: string) {
  void invoke("frontend_log", { level: "warn", message }).catch(() => {});
}

const busy = () => state.kind === "downloading" || state.kind === "installing";

/** Ask GitHub for the newest published release. Throws if it can't be reached. */
function checkForUpdate(): Promise<Update | null> {
  if (busy()) return Promise.resolve(pending);
  checking ??= check({ timeout: 30_000 })
    .then((update) => {
      const previous = pending;
      pending = update;
      if (previous) void previous.close().catch(() => {});
      setState(update ? { kind: "available", version: update.version } : { kind: "none" });
      return update;
    })
    .finally(() => (checking = null));
  return checking;
}

/** "Check for updates" in the menu: unlike the background check, always gives an answer. */
export async function checkForUpdateManually() {
  try {
    const update = await checkForUpdate();
    if (!update) await alertDialog("You're up to date", "You already have the latest version of MurmrChat.");
  } catch (e) {
    log(`Update check failed: ${String(e)}`);
    await alertDialog("Couldn't check for updates", "Check your internet connection and try again.");
  }
}

/** Download, verify and install the pending update, then restart into it. */
export async function installUpdate() {
  if (!pending || busy() || checking) return;
  const update = pending;
  const { version } = update;
  let total = 0;
  let received = 0;
  let percent: number | null = null;
  setState({ kind: "downloading", version, percent });
  try {
    await update.download((e) => {
      if (e.event === "Started") total = e.data.contentLength ?? 0;
      if (e.event !== "Progress" || !total) return;
      received += e.data.chunkLength;
      const next = Math.min(100, Math.floor((received / total) * 100));
      if (next === percent) return;
      percent = next;
      setState({ kind: "downloading", version, percent });
    });
    setState({ kind: "installing", version });
    await update.install(); // on Windows this exits the app; the installer starts it again
    await invoke("restart_app");
  } catch (e) {
    log(`Update to ${version} failed: ${String(e)}`);
    setState({ kind: "error", version });
  }
}

/** Current update state; also checks shortly after start and then every few hours. */
export function useUpdater(): UpdateState {
  useEffect(() => {
    if (!updatesSupported) return;
    const run = () => void checkForUpdate().catch((e) => log(`Update check failed: ${String(e)}`));
    const first = setTimeout(run, FIRST_CHECK_MS);
    const timer = setInterval(run, CHECK_INTERVAL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}
