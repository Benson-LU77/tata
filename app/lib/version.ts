declare const __APP_VERSION__: string | undefined;

/** the number the App Store shows, read from the Xcode project when the app
 *  is built; empty where there was none to read */
export const APP_VERSION = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "";
