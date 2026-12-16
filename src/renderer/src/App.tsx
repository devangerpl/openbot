import { NotificationObserver, Toaster } from "@openbot/ui";
import { Show } from "solid-js";
import { AppAccessGate } from "./AppView";
import { type AppProps, AppProviders } from "./app-providers";
import { reportNotification } from "./error-reports";
import { connectionBarToastOffset } from "./features/servers/connection-bar";
import { WindowButtons, windowButtonsToastOffset } from "./features/window/WindowButtons";
import { FileWindowGuard } from "./file-window-guard";
import {
  NARROW_TOAST_EDGE_OFFSET,
  nativeBrowserPageShown,
  nativeBrowserPageToastOffset,
  TOAST_EDGE_OFFSET,
} from "./native-browser-page";
import { WindowAmbientMotion } from "./window-ambient-motion";

function toastTopOffset(edge: number): { top?: number } {
  const tops = [connectionBarToastOffset().top, windowButtonsToastOffset(edge).top].filter(
    (top): top is number => top !== undefined,
  );
  return tops.length === 0 ? {} : { top: Math.max(...tops) };
}

export function App(props: AppProps = {}) {
  return (
    <NotificationObserver onShown={reportNotification}>
      <AppProviders
        landingPreview={props.landingPreview}
        peopleEnabled={props.peopleEnabled}
        chatWindow={props.chatWindow}
        emailWindow={props.emailWindow}
        dashboardWindow={props.dashboardWindow}
      >
        <Show when={!props.landingPreview}>
          <FileWindowGuard />
        </Show>
        <WindowAmbientMotion>
          <AppAccessGate />
        </WindowAmbientMotion>
        <WindowButtons />
      </AppProviders>
      <Toaster
        hidden={nativeBrowserPageShown()}
        offset={{ ...nativeBrowserPageToastOffset(), ...toastTopOffset(TOAST_EDGE_OFFSET) }}
        mobileOffset={toastTopOffset(NARROW_TOAST_EDGE_OFFSET)}
        onToastShown={reportNotification}
      />
    </NotificationObserver>
  );
}
