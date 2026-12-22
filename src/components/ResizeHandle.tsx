import { useEffect, useRef, useState } from "react";

const KEY = "murmrchat.rightPanelWidth";
const DEFAULT_WIDTH = 400;
const MIN_WIDTH = 300; // keep in sync with .right-panel in App.css
const RESERVED = 624; // team bar + sidebar + room for the channel; also in App.css
const KEY_STEP = 20;

const maxWidth = () => Math.max(MIN_WIDTH, window.innerWidth - RESERVED);
const clamp = (w: number) => Math.round(Math.min(maxWidth(), Math.max(MIN_WIDTH, w)));

function loadWidth(): number {
  try {
    const w = Number(localStorage.getItem(KEY));
    return w >= MIN_WIDTH ? w : DEFAULT_WIDTH;
  } catch {
    return DEFAULT_WIDTH;
  }
}

/** Applied as a CSS variable, so dragging doesn't re-render the message lists. */
function applyWidth(width: number) {
  document.documentElement.style.setProperty("--right-panel-width", `${width}px`);
}

/** Drag handle on the left edge of the right-hand panel. Double-click resets the width. */
export function ResizeHandle() {
  const [width, setWidth] = useState(loadWidth);
  const drag = useRef<{ startX: number; startWidth: number; width: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => applyWidth(width), [width]);

  const save = (w: number) => {
    setWidth(w);
    try {
      localStorage.setItem(KEY, String(w));
    } catch {
      /* ignore */
    }
  };

  const endDrag = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setDragging(false);
    if (d.width !== d.startWidth) save(d.width);
  };

  return (
    <div
      className={`resize-handle ${dragging ? "dragging" : ""}`}
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize panel"
      aria-valuemin={MIN_WIDTH}
      aria-valuemax={maxWidth()}
      aria-valuenow={clamp(width)}
      tabIndex={0}
      title="Drag to resize, double-click to reset"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const startWidth = clamp(width);
        drag.current = { startX: e.clientX, startWidth, width: startWidth };
        setDragging(true);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        d.width = clamp(d.startWidth + d.startX - e.clientX);
        applyWidth(d.width);
      }}
      onPointerUp={endDrag}
      onLostPointerCapture={endDrag}
      onDoubleClick={() => save(DEFAULT_WIDTH)}
      onKeyDown={(e) => {
        if (e.altKey || e.metaKey || e.ctrlKey) return;
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        save(clamp(clamp(width) + (e.key === "ArrowLeft" ? KEY_STEP : -KEY_STEP)));
      }}
    />
  );
}
