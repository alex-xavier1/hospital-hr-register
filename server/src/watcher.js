import chokidar from "chokidar";
import path from "node:path";
import { syncWorkbookFile } from "./excelSync.js";
import { broadcast } from "./events.js";

/** Debounce per-file so a single "Save" in Excel (which can fire several
 *  filesystem events in quick succession) triggers one sync, not several. */
const pending = new Map();
const DEBOUNCE_MS = 800;

function scheduleSync(filePath) {
  clearTimeout(pending.get(filePath));
  pending.set(
    filePath,
    setTimeout(async () => {
      pending.delete(filePath);
      console.log(`[watcher] syncing ${filePath} ...`);
      try {
        const summary = await syncWorkbookFile(filePath);
        console.log(`[watcher] synced ${filePath}: ${summary.sheets.map((s) => `${s.sheetName}(${s.rows})`).join(", ")}`);
        broadcast("sync", summary);
      } catch (err) {
        console.error(`[watcher] failed to sync ${filePath}:`, err.message);
        broadcast("sync-error", { filePath, message: err.message });
      }
    }, DEBOUNCE_MS)
  );
}

/** dirs: array of folder paths (local folder, Drive-synced folder, etc).
 *  glob: which files inside those folders count as the workbook. */
export function startWatcher(dirs, glob) {
  const watchTargets = dirs.map((d) => path.join(d, glob));
  const watcher = chokidar.watch(watchTargets, {
    ignoreInitial: false, // sync whatever's already sitting there on boot
    awaitWriteFinish: { stabilityThreshold: 500, pollInterval: 100 },
  });

  watcher
    .on("add", scheduleSync)
    .on("change", scheduleSync)
    .on("error", (err) => console.error("[watcher] error:", err));

  console.log(`[watcher] watching: ${dirs.join(", ")}`);
  return watcher;
}
