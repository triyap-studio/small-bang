import { gameSpeed } from '../../../Source_TS/Speed.ts';

/* Development only: speed panel from x1 to x1000 */
const storageKey = 'localSpeedBoost';
const max = 1000;

const limit = (value: number): number => Number.isFinite(value) ? Math.min(Math.max(Math.round(value), 1), max) : 1;
const load = (): number => {
    try {
        return limit(Number(localStorage.getItem(storageKey) ?? 1));
    } catch { return 1; }
};

gameSpeed.value = load();

const panel = document.createElement('div');
panel.id = 'speedBoost';
panel.setAttribute('role', 'group');
panel.setAttribute('aria-label', 'Game speed');
panel.style.cssText = 'position: fixed; left: 6px; z-index: 50; display: flex; flex-direction: column; gap: 4px; padding: 6px 8px; width: 196px; box-sizing: border-box; background: #12121c; border: 2px solid #6495ed; border-radius: 6px; color: #fff; font-size: 14px;';

const label = document.createElement('label');
label.htmlFor = 'speedBoostRange';
const range = document.createElement('input');
range.type = 'range';
range.id = 'speedBoostRange';
range.min = '0';
range.max = '300';
range.style.cssText = 'width: 100%; margin: 0;';
const presets = document.createElement('div');
presets.style.cssText = 'display: flex; gap: 4px;';

const show = () => {
    label.textContent = `Speed ×${gameSpeed.value}`;
    range.value = `${Math.log10(gameSpeed.value) * 100}`;
    range.setAttribute('aria-valuetext', `${gameSpeed.value} times`);
};
const setSpeed = (value: number) => {
    gameSpeed.value = limit(value);
    try { localStorage.setItem(storageKey, `${gameSpeed.value}`); } catch { /* Kept until reload only */ }
    show();
};
range.addEventListener('input', () => setSpeed(10 ** (Number(range.value) / 100)));
range.addEventListener('change', () => range.blur()); //Gives the keyboard back to the game's hotkeys
for (const value of [1, 10, 100, 1000]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `×${value}`;
    button.style.cssText = 'flex: 1; min-width: 0; width: auto; padding: 2px 0; font-size: 12px;';
    button.addEventListener('click', () => {
        setSpeed(value);
        button.blur();
    });
    presets.append(button);
}
const style = document.createElement('style');
//Beside the game when there is room, otherwise above the footer
style.textContent = '#speedBoost { top: 6px; } @media (max-width: 1240px) { #speedBoost { top: auto; bottom: 110px; } }';
document.head.append(style);
panel.append(label, range, presets);
document.body.append(panel);
show();
