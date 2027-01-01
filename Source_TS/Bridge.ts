/** The only door between the game and the rest of Small Bang: the game fills it, our code uses it */
export const bridge = {
    /** Which save slot is being played */
    slot: (): number => 0,
    /** Saves now, unless the game cannot */
    save: (): void => undefined,
    /** Stops the game for good, it never saves again: another one is about to be loaded with the page */
    stop: (): void => undefined,
    /** True once it was stopped */
    stopped: false,
    /** Called when player has erased the first slot, which holds nothing any more */
    deleted: (): void => undefined,
    /** Called each time the game refreshes what is on screen, never while time away is computed */
    refreshed: (): void => undefined,
    /** Tabs without a button, because their content is elsewhere: the tab keys skip them */
    hides: (() => false) as (tab: string) => boolean
};

/** What can be heard: an action of the player, or a rare moment. Never what autos do */
export type Moment = 'made' | 'upgrade' | 'unlock' | 'refused' | 'discharge' | 'vaporization' | 'rank' | 'collapse' |
    'galaxy' | 'merge' | 'nucleation' | 'stage' | 'universe' | 'end';

let hear: null | ((moment: Moment) => void) = null;
export const listen = (heard: (moment: Moment) => void) => { hear = heard; };
/** Must never change or delay the game, even when whoever listens fails */
export const tell = (moment: Moment) => {
    try { hear?.(moment); } catch { /* Silence */ }
};
