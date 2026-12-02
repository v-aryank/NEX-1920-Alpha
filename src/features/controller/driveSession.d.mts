export function maySendDrive(connected: boolean, armAcknowledged: boolean): boolean;
export function startDriveFrameLoop(schedule: (tick: () => void, intervalMs: number) => number, isAuthorized: () => boolean, getCommand: () => { throttle: number; steering: number }, sendDrive: (throttle: number, steering: number) => void): number;
