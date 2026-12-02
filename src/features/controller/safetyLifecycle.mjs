/** Register best-effort browser lifecycle handling for an active control session. */
export function bindSafetyLifecycle({ windowTarget, documentTarget, stop }) {
  const pagehide = () => stop('pagehide');
  const visibilitychange = () => {
    if (documentTarget.hidden) stop('visibilitychange');
  };

  windowTarget.addEventListener('pagehide', pagehide);
  documentTarget.addEventListener('visibilitychange', visibilitychange);

  return () => {
    windowTarget.removeEventListener('pagehide', pagehide);
    documentTarget.removeEventListener('visibilitychange', visibilitychange);
  };
}

/** Apply the local half of device-reported disarm before another drive tick. */
export function applyDeviceDisarm(isLocallyArmed, actions) {
  if (!isLocallyArmed) return false;
  actions.clearAuthorization();
  actions.lockControls();
  actions.neutralizeInputs();
  actions.stopDriveLoop();
  return true;
}
