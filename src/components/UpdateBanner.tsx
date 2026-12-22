import { useState } from "react";
import { openExternal } from "../util/open";
import { installUpdate, RELEASES_URL, useUpdater } from "../util/updater";

/** Shown when a newer version is available: one click downloads it and restarts the app. */
export function UpdateBanner() {
  const state = useUpdater();
  const [dismissed, setDismissed] = useState<string | null>(null);

  if (state.kind === "none") return null;
  if (state.kind === "available" && dismissed === state.version) return null;

  return (
    <div className="banner update-banner" role="status">
      {state.kind === "available" && (
        <>
          <span>MurmrChat {state.version} is available.</span>
          <button className="btn-banner" onClick={() => void installUpdate()}>
            Update and restart
          </button>
          <button className="banner-link" onClick={() => void openExternal(RELEASES_URL)}>
            What's new
          </button>
          <button className="banner-close" onClick={() => setDismissed(state.version)} title="Later">
            ×
          </button>
        </>
      )}
      {state.kind === "downloading" && (
        <span>
          Downloading MurmrChat {state.version}…{state.percent !== null && ` ${state.percent}%`}
        </span>
      )}
      {state.kind === "installing" && <span>Installing MurmrChat {state.version}. The app will restart.</span>}
      {state.kind === "error" && (
        <>
          <span>Couldn't install MurmrChat {state.version}.</span>
          <button className="btn-banner" onClick={() => void installUpdate()}>
            Try again
          </button>
          <button className="banner-link" onClick={() => void openExternal(RELEASES_URL)}>
            Download manually
          </button>
        </>
      )}
    </div>
  );
}
