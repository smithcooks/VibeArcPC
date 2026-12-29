import { ipcMain, type BrowserWindow } from 'electron';
import type { ConnectEvent, DeviceForm, SessionMessage } from '@vibearc/shared/connect';
import { ConnectManager } from './manager';

type FromPage = (event: { sender: Electron.WebContents; senderFrame?: Electron.WebFrameMain | null }) => boolean;

/** The page's door to VibeArc Connect (preload.ts's `vibearcDesktop.connect`). */
export function serveConnect(window: () => BrowserWindow | null, fromPage: FromPage): ConnectManager {
  const manager = new ConnectManager((event: ConnectEvent) => {
    const contents = window()?.webContents;
    if (contents && !contents.isDestroyed()) contents.send('vibearc-connect:event', event);
  });

  ipcMain.handle('vibearc-connect:snapshot', (event) => (fromPage(event) ? manager.snapshot() : null));
  ipcMain.handle('vibearc-connect:set', (event, change: unknown) => {
    if (!fromPage(event) || !change || typeof change !== 'object') return null;
    const c = change as { enabled?: unknown; name?: unknown; form?: unknown };
    manager.set({
      enabled: typeof c.enabled === 'boolean' ? c.enabled : undefined,
      name: typeof c.name === 'string' || c.name === null ? (c.name as string | null) : undefined,
      form: c.form === 'laptop' || c.form === 'desktop' ? (c.form as DeviceForm) : undefined,
    });
    return manager.snapshot();
  });
  ipcMain.handle('vibearc-connect:pair', (event, id: unknown) => {
    if (fromPage(event) && typeof id === 'string') void manager.pair(id);
  });
  ipcMain.handle('vibearc-connect:cancel-pairing', (event) => {
    if (fromPage(event)) manager.cancelPairing();
  });
  ipcMain.handle('vibearc-connect:forget', (event, id: unknown) => {
    if (fromPage(event) && typeof id === 'string') manager.forget(id);
  });
  ipcMain.handle('vibearc-connect:rescan', (event) => {
    if (fromPage(event)) manager.rescan();
  });
  ipcMain.handle('vibearc-connect:send', (event, id: unknown, message: unknown) => {
    if (!fromPage(event) || typeof id !== 'string' || !message || typeof message !== 'object') return false;
    return manager.send(id, message as SessionMessage);
  });

  manager.start();
  return manager;
}
