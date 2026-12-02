type LifecycleTarget = {
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
};

export function bindSafetyLifecycle(options: {
  windowTarget: LifecycleTarget;
  documentTarget: LifecycleTarget & { hidden: boolean };
  stop: (reason: 'pagehide' | 'visibilitychange') => void;
}): () => void;

export function applyDeviceDisarm(
  isLocallyArmed: boolean,
  actions: {
    clearAuthorization(): void;
    lockControls(): void;
    neutralizeInputs(): void;
    stopDriveLoop(): void;
  },
): boolean;
