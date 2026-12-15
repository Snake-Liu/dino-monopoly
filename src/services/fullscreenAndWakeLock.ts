export interface FullscreenState {
  isFullscreen: boolean;
  isImmersiveFallback: boolean;
}

export interface WakeLockState {
  isLocked: boolean;
  isSupported: boolean;
}

export class DeviceDisplayController {
  private immersiveMode = false;
  private wakeLockSentinel: WakeLockSentinel | null = null;
  private wantWakeLock = false;

  private onFullscreenChange?: (state: FullscreenState) => void;
  private onWakeLockChange?: (state: WakeLockState) => void;

  constructor(callbacks?: {
    onFullscreenChange?: (state: FullscreenState) => void;
    onWakeLockChange?: (state: WakeLockState) => void;
  }) {
    this.onFullscreenChange = callbacks?.onFullscreenChange;
    this.onWakeLockChange = callbacks?.onWakeLockChange;

    document.addEventListener('fullscreenchange', this.handleNativeFullscreenChange);
    document.addEventListener('webkitfullscreenchange', this.handleNativeFullscreenChange);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private get nativeFullscreenElement(): Element | null {
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
  }

  public getFullscreenState(): FullscreenState {
    return {
      isFullscreen: Boolean(this.nativeFullscreenElement) || this.immersiveMode,
      isImmersiveFallback: this.immersiveMode && !this.nativeFullscreenElement,
    };
  }

  public async toggleFullscreen(): Promise<FullscreenState> {
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    const doc = document as Document & {
      webkitExitFullscreen?: () => Promise<void> | void;
    };

    if (this.nativeFullscreenElement) {
      try {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } catch {
        // Fallback cleanup
      }
      this.setImmersive(false);
      return this.getFullscreenState();
    }

    if (this.immersiveMode) {
      this.setImmersive(false);
      return this.getFullscreenState();
    }

    // Try native Fullscreen API first (Android Chrome, Desktop, iPadOS)
    const canNative = Boolean(el.requestFullscreen || el.webkitRequestFullscreen);
    if (canNative) {
      try {
        if (el.requestFullscreen) {
          await el.requestFullscreen({ navigationUI: 'hide' });
        } else if (el.webkitRequestFullscreen) {
          await el.webkitRequestFullscreen();
        }
        if (this.nativeFullscreenElement) {
          this.notifyFullscreen();
          return this.getFullscreenState();
        }
      } catch {
        // iOS Safari rejects or lacks native fullscreen — fall through to immersive mode
      }
    }

    // iOS Safari immersive fullscreen fallback
    this.setImmersive(true);
    window.scrollTo(0, 1);
    return this.getFullscreenState();
  }

  private setImmersive(active: boolean): void {
    this.immersiveMode = active;
    document.body.classList.toggle('immersive-fullscreen', active);
    this.notifyFullscreen();
  }

  private handleNativeFullscreenChange = (): void => {
    if (!this.nativeFullscreenElement && this.immersiveMode) {
      this.immersiveMode = false;
      document.body.classList.remove('immersive-fullscreen');
    }
    this.notifyFullscreen();
  };

  private notifyFullscreen(): void {
    this.onFullscreenChange?.(this.getFullscreenState());
  }

  public getWakeLockState(): WakeLockState {
    const isSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
    return {
      isLocked: this.wantWakeLock && this.wakeLockSentinel !== null && !this.wakeLockSentinel.released,
      isSupported,
    };
  }

  public async toggleWakeLock(): Promise<WakeLockState> {
    if (this.wantWakeLock) {
      this.wantWakeLock = false;
      await this.releaseWakeLock();
      this.notifyWakeLock();
      return this.getWakeLockState();
    }

    this.wantWakeLock = true;
    await this.requestWakeLock();
    this.notifyWakeLock();
    return this.getWakeLockState();
  }

  private async requestWakeLock(): Promise<void> {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      this.wantWakeLock = false;
      return;
    }
    try {
      this.wakeLockSentinel = await navigator.wakeLock.request('screen');
      this.wakeLockSentinel.addEventListener('release', () => {
        this.notifyWakeLock();
      });
    } catch {
      this.wakeLockSentinel = null;
      this.wantWakeLock = false;
    }
  }

  private async releaseWakeLock(): Promise<void> {
    if (this.wakeLockSentinel) {
      try {
        await this.wakeLockSentinel.release();
      } catch {
        // Ignore
      }
      this.wakeLockSentinel = null;
    }
  }

  private handleVisibilityChange = (): void => {
    if (document.visibilityState === 'visible' && this.wantWakeLock) {
      void this.requestWakeLock().then(() => this.notifyWakeLock());
    }
  };

  private notifyWakeLock(): void {
    this.onWakeLockChange?.(this.getWakeLockState());
  }

  public dispose(): void {
    document.removeEventListener('fullscreenchange', this.handleNativeFullscreenChange);
    document.removeEventListener('webkitfullscreenchange', this.handleNativeFullscreenChange);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    void this.releaseWakeLock();
  }
}
