/* Push subscriptions and service workers are only valid on the first-party
 * production origin; embedded and preview contexts must not block startup. */
const isFirstPartyPage = window.self === window.top
  && window.location.protocol === "https:"
  && window.location.hostname === "jackme.in";

thoriumCorePlugin.app.initializeServiceWorker = function () {
  if (!isFirstPartyPage) {
    thoriumapi.logEvent(1, "[com.thoriumbuilder.core] Skipping push setup outside the first-party production page");
    return;
  }

  if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
    if (navigator.serviceWorker.controller) {
      thoriumapi.logEvent(0, "[com.thoriumbuilder.core] Thorium Service worker found");
    } else {
      const workerUrl = new URL("OneSignalSDKWorker.js", window.location.href);
      const scope = new URL("./", window.location.href).pathname;
      navigator.serviceWorker.register(workerUrl, { scope }).then((registration) => {
        thoriumapi.logEvent(0, `[com.thoriumbuilder.core] Thorium Service worker registered for scope:${registration.scope}`);
      }).catch((error) => {
        thoriumapi.logEvent(1, `[com.thoriumbuilder.core] Service worker unavailable: ${error.message}`);
      });
    }
  } else {
    thoriumapi.logEvent(1, "[com.thoriumbuilder.core] No Service Worker Support on this Device");
  }

  const oneSignal = window.OneSignal || [];
  oneSignal.push(() => oneSignal.init({ appId: kOneSignalAppId }));
  thoriumapi.logEvent(0, `[com.thoriumbuilder.core] One Signal Plugin Initialization with ID [${kOneSignalAppId}]`);
};
