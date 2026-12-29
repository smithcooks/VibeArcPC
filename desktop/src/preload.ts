import { contextBridge, ipcRenderer } from 'electron';
import {
  BRIDGE_CHANNEL,
  errorResponse,
  isBridgeRequest,
  type BridgeEvent,
  type BridgeEventMessage,
} from '@vibearc/shared/bridge';

/**
 * The desktop app's half of the bridge's relay transport, the one the
 * Firefox extension's content script (extension/entrypoints/relay.content.ts)
 * provides: the page's window messages go to the main process over IPC, and
 * the answers and pushes come back as window messages. The page's own code
 * (detectExtension, relayBridge) is unchanged.
 *
 * It runs in an isolated world, so the page can't reach ipcRenderer.
 */

/**
 * Tells the site it's the desktop app (app/src/config.ts), so it doesn't
 * ask for the extension, and gives its Settings page the app's own settings
 * (app/src/desktop.ts).
 */
contextBridge.exposeInMainWorld('vibearcDesktop', {
  platform: process.platform,
  deviceHeading: () => ipcRenderer.invoke('vibearc-desktop:device-heading'),
  settings: {
    get: () => ipcRenderer.invoke('vibearc-desktop:settings'),
    set: (change: unknown) => ipcRenderer.invoke('vibearc-desktop:set-settings', change),
  },
  paths: {
    root: () => ipcRenderer.invoke('vibearc-app:get-root'),
  },
  downloads: {
    save: (name: string, extension: string, bytes: Uint8Array) =>
      ipcRenderer.invoke('vibearc-downloads:save', name, extension, bytes),
    saveLyrics: (name: string, extension: string, content: string) =>
      ipcRenderer.invoke('vibearc-downloads:save-lyrics', name, extension, content),
    readLyrics: (path: string) => ipcRenderer.invoke('vibearc-downloads:read-lyrics', path),
    saveAnimatedArt: (name: string, extension: string, bytes: Uint8Array) =>
      ipcRenderer.invoke('vibearc-downloads:save-animated-art', name, extension, bytes),
    findAnimatedArt: (query: { songPath?: string | null; title?: string | null; artist?: string | null; album?: string | null }) =>
      ipcRenderer.invoke('vibearc-downloads:find-animated-art', query),
    exists: (path: string) => ipcRenderer.invoke('vibearc-downloads:exists', path),
    list: () => ipcRenderer.invoke('vibearc-downloads:list'),
    remove: (path: string) => ipcRenderer.invoke('vibearc-downloads:remove', path),
    reveal: (path: string | null) => ipcRenderer.invoke('vibearc-downloads:reveal', path),
  },
  config: {
    get: () => ipcRenderer.invoke('vibearc-config:get'),
    set: (patch: unknown) => ipcRenderer.invoke('vibearc-config:set', patch),
  },
  playback: {
    get: () => ipcRenderer.invoke('vibearc-playback:get'),
    set: (state: unknown) => ipcRenderer.invoke('vibearc-playback:set', state),
    saveNow: (state: unknown) => ipcRenderer.send('vibearc-playback:save-now', state),
    updateThumbar: (state: {
      hasTrack: boolean;
      playing: boolean;
      hasNext: boolean;
      shuffle: boolean;
      repeat: 'off' | 'all' | 'one';
    }) => ipcRenderer.send('vibearc-playback:thumbar', state),
    onThumbarAction: (callback: (action: 'toggleShuffle' | 'previous' | 'togglePlay' | 'next' | 'cycleRepeat') => void) => {
      const handler = (_event: unknown, action: 'toggleShuffle' | 'previous' | 'togglePlay' | 'next' | 'cycleRepeat') =>
        callback(action);
      ipcRenderer.on('vibearc-playback:thumbar-action', handler);
      return () => ipcRenderer.removeListener('vibearc-playback:thumbar-action', handler);
    },
    updateTray: (state: {
      hasTrack: boolean;
      playing: boolean;
      hasNext: boolean;
      shuffle: boolean;
      repeat: 'off' | 'all' | 'one';
      muted: boolean;
      canRate: boolean;
      canRadio?: boolean;
      radioActive?: boolean;
      liked: boolean;
      title: string | null;
      artist: string | null;
      artworkUrl: string | null;
    }) => ipcRenderer.send('vibearc-playback:tray', state),
    onTrayAction: (
      callback: (
        action:
          | 'togglePlay'
          | 'previous'
          | 'next'
          | 'toggleShuffle'
          | 'cycleRepeat'
          | 'repeatOff'
          | 'repeatAll'
          | 'repeatOne'
          | 'toggleMute'
          | 'toggleLike'
          | 'startRadio'
          | 'openArtist'
          | 'openSong',
      ) => void,
    ) => {
      const handler = (
        _event: unknown,
        action:
          | 'togglePlay'
          | 'previous'
          | 'next'
          | 'toggleShuffle'
          | 'cycleRepeat'
          | 'repeatOff'
          | 'repeatAll'
          | 'repeatOne'
          | 'toggleMute'
          | 'toggleLike'
          | 'startRadio'
          | 'openArtist'
          | 'openSong',
      ) => callback(action);
      ipcRenderer.on('vibearc-playback:tray-action', handler);
      return () => ipcRenderer.removeListener('vibearc-playback:tray-action', handler);
    },
    onTrayRpc: (
      callback: (request: { id: number; type: 'getPlaylists' } | { id: number; type: 'addToPlaylist'; playlistId: string }) => void,
    ) => {
      const handler = (
        _event: unknown,
        request: { id: number; type: 'getPlaylists' } | { id: number; type: 'addToPlaylist'; playlistId: string },
      ) => callback(request);
      ipcRenderer.on('vibearc-playback:tray-rpc', handler);
      return () => ipcRenderer.removeListener('vibearc-playback:tray-rpc', handler);
    },
    sendTrayRpcResult: (result: {
      id: number;
      ok: boolean;
      playlists?: { playlistId: string; title: string }[];
      error?: string;
    }) => ipcRenderer.send('vibearc-playback:tray-rpc-result', result),
  },
  connect: {
    snapshot: () => ipcRenderer.invoke('vibearc-connect:snapshot'),
    set: (change: unknown) => ipcRenderer.invoke('vibearc-connect:set', change),
    pair: (id: string) => ipcRenderer.invoke('vibearc-connect:pair', id),
    cancelPairing: () => ipcRenderer.invoke('vibearc-connect:cancel-pairing'),
    forget: (id: string) => ipcRenderer.invoke('vibearc-connect:forget', id),
    rescan: () => ipcRenderer.invoke('vibearc-connect:rescan'),
    send: (id: string, message: unknown) => ipcRenderer.invoke('vibearc-connect:send', id, message),
    onEvent: (callback: (event: unknown) => void) => {
      const handler = (_event: unknown, value: unknown) => callback(value);
      ipcRenderer.on('vibearc-connect:event', handler);
      return () => ipcRenderer.removeListener('vibearc-connect:event', handler);
    },
  },
  updates: {
    snapshot: () => ipcRenderer.invoke('vibearc-update:snapshot'),
    check: () => ipcRenderer.invoke('vibearc-update:check'),
    download: () => ipcRenderer.invoke('vibearc-update:download'),
    cancel: () => ipcRenderer.invoke('vibearc-update:cancel'),
    install: () => ipcRenderer.invoke('vibearc-update:install'),
    openRelease: () => ipcRenderer.invoke('vibearc-update:open-release'),
    notes: () => ipcRenderer.invoke('vibearc-update:notes'),
    onChange: (callback: (snapshot: unknown) => void) => {
      const handler = (_event: unknown, value: unknown) => callback(value);
      ipcRenderer.on('vibearc-update:event', handler);
      return () => ipcRenderer.removeListener('vibearc-update:event', handler);
    },
  },
  windowControls: {
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close: () => ipcRenderer.send('window:close'),
    // macOS only: its native traffic lights, hidden while the full-screen player covers the window.
    setVisible: (on: boolean) => ipcRenderer.send('window:set-buttons-visible', on),
  },
  window: {
    state: () => ipcRenderer.invoke('vibearc-window:state'),
    setFullScreen: (on: boolean) => ipcRenderer.invoke('vibearc-window:set-fullscreen', on),
    onStateChange: (callback: (state: { maximized: boolean; fullscreen: boolean }) => void) => {
      const handler = (_event: unknown, value: { maximized: boolean; fullscreen: boolean }) => callback(value);
      ipcRenderer.on('vibearc-desktop:window-state', handler);
      return () => ipcRenderer.removeListener('vibearc-desktop:window-state', handler);
    },
  },
  openExternal: (url: string) => ipcRenderer.send('vibearc-desktop:open-external', url),
  // Bit-Perfect (WASAPI Exclusive) is Windows-only: elsewhere the page sees no bridge and keeps shared output.
  exclusiveAudio: process.platform !== 'win32' ? undefined : {
    supported: () => ipcRenderer.invoke('vibearc-exclusive:supported'),
    capabilities: () => ipcRenderer.invoke('vibearc-exclusive:capabilities'),
    listDevices: () => ipcRenderer.invoke('vibearc-exclusive:devices'),
    state: () => ipcRenderer.invoke('vibearc-exclusive:state'),
    start: (options: unknown) => ipcRenderer.invoke('vibearc-exclusive:start', options),
    pause: () => ipcRenderer.invoke('vibearc-exclusive:pause'),
    resume: () => ipcRenderer.invoke('vibearc-exclusive:resume'),
    seek: (sec: number) => ipcRenderer.invoke('vibearc-exclusive:seek', sec),
    stop: () => ipcRenderer.invoke('vibearc-exclusive:stop'),
    onStateChange: (callback: (state: unknown) => void) => {
      const handler = (_event: unknown, state: unknown) => callback(state);
      ipcRenderer.on('vibearc-exclusive:state', handler);
      return () => ipcRenderer.removeListener('vibearc-exclusive:state', handler);
    },
  },
});

window.addEventListener('message', (event: MessageEvent) => {
  if (event.source !== window || event.origin !== location.origin) return;
  if (!isBridgeRequest(event.data)) return;
  const request = event.data;
  ipcRenderer
    .invoke('vibearc-bridge:call', request)
    .then((response: unknown) => {
      if (response) window.postMessage(response, location.origin);
    })
    .catch((error: unknown) => window.postMessage(errorResponse(request.id, 'internal', String(error)), location.origin));
});

ipcRenderer.on('vibearc-bridge:event', (_event, payload: BridgeEvent) => {
  const message: BridgeEventMessage = { channel: BRIDGE_CHANNEL, direction: 'event', payload };
  window.postMessage(message, location.origin);
});
