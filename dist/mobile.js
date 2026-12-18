// Fullscreen and orientation lock both depend on the browser and user gesture.
// CSS also lays out the entire game sideways if the phone stays in portrait.
export function phoneDisplay(
  game,
  doc = document,
  screenDevice = screen,
  hasTouch = () =>
    matchMedia("(any-pointer: coarse)").matches || navigator.maxTouchPoints > 0,
) {
  let generation = 0,
    entered = false,
    locked = false;
  const orientation = screenDevice.orientation;
  async function enter() {
    const mobile = hasTouch();
    game.classList.toggle("mobile", mobile);
    if (!mobile) return;
    const id = ++generation;
    if (!doc.fullscreenElement && doc.documentElement.requestFullscreen) {
      try {
        await doc.documentElement.requestFullscreen({ navigationUI: "hide" });
        if (id !== generation) {
          if (doc.fullscreenElement === doc.documentElement)
            await doc.exitFullscreen();
          return;
        }
        entered = true;
      } catch {
        /* Embedded browsers may only support the CSS layout. */
      }
    }
    if (id !== generation || !orientation?.lock) return;
    try {
      await orientation.lock("landscape");
      if (id === generation) locked = true;
      else orientation.unlock();
    } catch {
      /* Safari and some WebViews disallow locking. */
    }
  }
  function exit() {
    generation++;
    if (locked) orientation.unlock?.();
    if (entered && doc.fullscreenElement === doc.documentElement)
      doc.exitFullscreen().catch(() => {});
    entered = locked = false;
  }
  return { enter, exit };
}

export function touchControls(root, send) {
  const active = new Map();
  function release(id) {
    const button = active.get(id);
    if (!button) return;
    active.delete(id);
    if ([...active.values()].includes(button)) return;
    button.classList.remove("pressed");
    send(Number(button.dataset.key), false);
  }
  for (const button of root.querySelectorAll("button[data-key]")) {
    button.oncontextmenu = (e) => e.preventDefault();
    button.onpointerdown = (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      active.set(e.pointerId, button);
      button.classList.add("pressed");
      send(Number(button.dataset.key), true);
    };
    button.onpointerup =
      button.onpointercancel =
      button.onlostpointercapture =
        (e) => release(e.pointerId);
  }
  return () => {
    for (const id of active.keys()) release(id);
  };
}
