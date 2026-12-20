export const input = {
  studioYaw: 0,
  keys: new Set<string>(),
  azimuth: 0,
  elevation: 0,
  drag: false,
  scroll: 0,
  reset: 0,
  jump: 0,
  horn: 0,
  x: 0,
  y: 0,
  tour: false,
  goal: -1,
  zone: -1,
  reading: false,
  speed: 0,
  cam: 0,
  paused: false,
  started: false,
  steering: 0,
  loaded: false,
  px: 0,
  pz: 0,
  yaw: 0,
};
export function reset() {
  input.keys.clear();
  Object.assign(input, {
    x: 0,
    y: 0,
    tour: false,
    goal: -1,
    zone: -1,
    reading: false,
    started: false,
    speed: 0,
    scroll: 0,
    loaded: false,
  });
  input.reset++;
}
export const heard = (sound: string, value = 1) =>
  window.dispatchEvent(new CustomEvent("sound", { detail: { sound, value } }));
