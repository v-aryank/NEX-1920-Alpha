/** A drive frame is permitted only for a connected, acknowledged armed session. */
export function maySendDrive(connected, armAcknowledged) {
  return connected && armAcknowledged;
}

/** Keep one periodic frame loop while reading authorization and axes fresh each tick. */
export function startDriveFrameLoop(schedule, isAuthorized, getCommand, sendDrive) {
  return schedule(() => {
    if (!isAuthorized()) return;
    const command = getCommand();
    sendDrive(command.throttle, command.steering);
  }, 100);
}
