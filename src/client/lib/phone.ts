import { globalSave } from '../../../Source_TS/Special.ts';

/** As in `chamber.css`: no room for both over the chamber. */
const NARROW = '(max-width: 560px)';
/** Places in the original's list of settings. */
const FOOTER_ON_TOP = 3;
const RESOURCES_IN_FOOTER = 10;

/** On a narrow screen all that floats over the page joins one bar at the bottom: see `phone.css`.
 * Who chose the footer at the top, or placed the resources themselves, keeps that. */
export function keepBarTidy(): void {
  if (globalSave.toggles[FOOTER_ON_TOP]) return;
  const narrow = matchMedia(NARROW);
  const resources = document.getElementById('globalStats')!;
  const place = document.createComment('globalStats');
  const floats = (): boolean => !globalSave.toggles[RESOURCES_IN_FOOTER] && globalSave.resourcesXY.every((at) => at === '');
  const arrange = (): void => {
    document.documentElement.classList.toggle('phone', narrow.matches);
    if (narrow.matches && !place.isConnected && floats()) {
      resources.replaceWith(place);
      document.getElementById('footerStats')!.before(resources);
      resources.classList.add('docked');
    } else if (!narrow.matches && place.isConnected) {
      place.replaceWith(resources);
      resources.classList.remove('docked');
    }
  };
  arrange();
  narrow.addEventListener('change', arrange);
}
