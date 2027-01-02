import { globalSave } from '../../../Source_TS/Special.ts';

/** As in `chamber.css`: no room for both over the chamber. */
const NARROW = '(max-width: 560px)';
/** Places in the original's list of settings. */
const FOOTER_ON_TOP = 3;
const RESOURCES_IN_FOOTER = 10;

/** Give navigation and resources space in the bottom bar. Keep explicit placements. */
export function keepBarTidy(): void {
  if (globalSave.toggles[FOOTER_ON_TOP]) return;
  const root = document.documentElement;
  root.classList.add('bottom-bar');

  if (!globalSave.toggles[RESOURCES_IN_FOOTER] && globalSave.resourcesXY.every((at) => at === '')) {
    const resources = document.getElementById('globalStats')!;
    document.getElementById('footerStats')!.before(resources);
    resources.classList.add('docked');
  }

  const narrow = matchMedia(NARROW);
  const arrange = (): void => {
    root.classList.toggle('phone', narrow.matches);
  };
  arrange();
  narrow.addEventListener('change', arrange);
}
