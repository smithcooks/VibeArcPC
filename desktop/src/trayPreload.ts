import { contextBridge, ipcRenderer } from 'electron';

export type TrayPopupAction =
  | 'togglePlay'
  | 'previous'
  | 'next'
  | 'toggleShuffle'
  | 'cycleRepeat'
  | 'toggleMute'
  | 'toggleLike'
  | 'startRadio'
  | 'openArtist'
  | 'openSong'
  | 'show'
  | 'hide'
  | 'quit';

contextBridge.exposeInMainWorld('vibearcTray', {
  getState: () => ipcRenderer.invoke('vibearc-tray:get-state'),
  onState: (callback: (state: unknown) => void) => {
    const handler = (_event: unknown, state: unknown) => callback(state);
    ipcRenderer.on('vibearc-tray:state', handler);
    return () => ipcRenderer.removeListener('vibearc-tray:state', handler);
  },
  onReset: (callback: () => void) => {
    const handler = () => callback();
    ipcRenderer.on('vibearc-tray:reset', handler);
    return () => ipcRenderer.removeListener('vibearc-tray:reset', handler);
  },
  getPlaylists: () => ipcRenderer.invoke('vibearc-tray:get-playlists'),
  addToPlaylist: (playlistId: string) => ipcRenderer.invoke('vibearc-tray:add-to-playlist', playlistId),
  sendAction: (action: TrayPopupAction) => ipcRenderer.send('vibearc-tray:action', action),
  resize: (height: number) => ipcRenderer.send('vibearc-tray:resize', height),
  dismiss: () => ipcRenderer.send('vibearc-tray:dismiss'),
});
