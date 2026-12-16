import {
  type AppAppearance,
  type AppAppearancePreference,
  DEFAULT_APP_APPEARANCE,
  DEFAULT_TRANSPARENT_WINDOW,
  selectedThemePalette,
} from "@openbot/contracts/app-appearance";
import { type BrowserWindow, nativeTheme } from "electron";

const LIGHT_WINDOW_BACKGROUND = "#f5f5f6";

const GLASS_VIBRANCY = "under-window";

const NATIVE_FRAME_FOLLOWS_THEME = process.platform === "win32";

let current: AppAppearancePreference = {
  appearance: DEFAULT_APP_APPEARANCE,
  transparentWindow: DEFAULT_TRANSPARENT_WINDOW,
  palette: null,
  palettes: [],
  chatBackgroundLight: null,
  chatBackgroundDark: null,
  interfaceFont: null,
  codeFont: null,
};
const listeners = new Set<() => void>();

export function setWindowAppearance(preference: AppAppearancePreference): void {
  current = { ...preference };
  const appearance = selectedThemePalette(preference)?.scheme ?? preference.appearance;
  nativeTheme.themeSource = preference.transparentWindow || NATIVE_FRAME_FOLLOWS_THEME ? appearance : "system";
  for (const listener of listeners) listener();
}

export function windowBackgroundColor(darkColor: string): string {
  const palette = selectedThemePalette(current);
  if (palette !== null) return palette.colors.canvas.slice(0, 7);
  const dark = current.appearance === "system" ? nativeTheme.shouldUseDarkColors : current.appearance === "dark";
  return dark ? darkColor : LIGHT_WINDOW_BACKGROUND;
}

export function followAppearance(window: BrowserWindow, darkColor: string): void {
  const update = () => {
    if (!window.isDestroyed()) window.setBackgroundColor(windowBackgroundColor(darkColor));
  };
  follow(window, update);
}

export function setInitialNativeFrameTheme(appearance: AppAppearance): void {
  if (NATIVE_FRAME_FOLLOWS_THEME) nativeTheme.themeSource = appearance;
}

export function setInitialWindowGlass(transparentWindow: boolean): void {
  current = { ...current, transparentWindow };
}

export function glassWindowOptions(
  darkColor: string,
): { vibrancy: typeof GLASS_VIBRANCY } | { backgroundColor: string } {
  return current.transparentWindow
    ? { vibrancy: GLASS_VIBRANCY }
    : { backgroundColor: windowBackgroundColor(darkColor) };
}

export function followWindowGlass(window: BrowserWindow, darkColor: string): void {
  let glass = current.transparentWindow;
  const update = () => {
    if (window.isDestroyed()) return;
    if (current.transparentWindow !== glass) {
      glass = current.transparentWindow;
      window.setVibrancy(glass ? GLASS_VIBRANCY : null);
    }
    window.setBackgroundColor(glass ? "#00000000" : windowBackgroundColor(darkColor));
  };
  update();
  follow(window, update);
}

/**
 * The surface under the top row of a window. The main window draws its top row on the frame
 * (`--openbot-bg-frame`). A chat window has no frame, so its top row is on the canvas
 * (`--openbot-bg-canvas`).
 */
export type TitleBarSurface = "frame" | "canvas";

/**
 * The surfaces and the icons of the top row (`--openbot-text-secondary`): dark in `tokens.css`, light in
 * `tokens-light.css`. The Windows window buttons take these colors, so they look like part of the top row.
 */
const DARK_TITLE_BAR = { frame: "#0d0d0d", canvas: "#1a1a1a", symbolColor: "#dcdcdc" } as const;
const LIGHT_TITLE_BAR = { frame: "#e8e8eb", canvas: LIGHT_WINDOW_BACKGROUND, symbolColor: "#3a3a3c" } as const;

/** The height of the Windows window buttons at 100%: shorter than the top row, so they stay clear of the card edge. */
const TITLE_BAR_CONTROLS_HEIGHT = 32;

/**
 * The colors of the Windows window buttons for the current appearance. A theme palette gives its own
 * surfaces and text, without the alpha: Windows draws the buttons on an opaque background.
 */
function titleBarOverlayColors(surface: TitleBarSurface): { color: string; symbolColor: string } {
  const palette = selectedThemePalette(current);
  if (palette !== null) {
    return { color: palette.colors[surface].slice(0, 7), symbolColor: palette.colors.text.slice(0, 7) };
  }
  const dark = current.appearance === "system" ? nativeTheme.shouldUseDarkColors : current.appearance === "dark";
  const colors = dark ? DARK_TITLE_BAR : LIGHT_TITLE_BAR;
  return { color: colors[surface], symbolColor: colors.symbolColor };
}

/**
 * On Windows the page draws the title bar: the native bar is hidden, and Windows draws only its
 * minimize, maximize and close buttons over the top row of the page. They keep the Windows behavior:
 * the hover and pressed states, the red close button, and the Snap Layouts menu over maximize. The
 * top row is the drag region, so a drag moves the window and a double-click maximizes it. macOS has
 * its own buttons (`window-buttons.ts`), and Linux keeps the native frame of its window manager.
 */
export function titleBarWindowOptions(surface: TitleBarSurface): {
  titleBarStyle?: "hidden";
  titleBarOverlay?: { color: string; symbolColor: string; height: number };
} {
  if (process.platform !== "win32") return {};
  return {
    titleBarStyle: "hidden",
    titleBarOverlay: { ...titleBarOverlayColors(surface), height: TITLE_BAR_CONTROLS_HEIGHT },
  };
}

const titleBarUpdates = new WeakMap<BrowserWindow, () => void>();

/**
 * Keeps the Windows window buttons of `window` on the colors of the current appearance, and on the
 * height of the top row at the zoom of the page, until the window closes. No effect outside Windows.
 */
export function followTitleBarOverlay(window: BrowserWindow, surface: TitleBarSurface): void {
  if (process.platform !== "win32") return;
  const update = () => {
    if (window.isDestroyed()) return;
    const height = Math.round(TITLE_BAR_CONTROLS_HEIGHT * window.webContents.getZoomFactor());
    window.setTitleBarOverlay({ ...titleBarOverlayColors(surface), height });
  };
  titleBarUpdates.set(window, update);
  follow(window, update);
}

/** Sets the height of the window buttons again after a change of the zoom of the page. */
export function resizeTitleBarOverlay(window: BrowserWindow): void {
  titleBarUpdates.get(window)?.();
}

function follow(window: BrowserWindow, update: () => void): void {
  nativeTheme.on("updated", update);
  listeners.add(update);
  window.once("closed", () => {
    nativeTheme.off("updated", update);
    listeners.delete(update);
  });
}
