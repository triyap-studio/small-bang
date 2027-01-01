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
    /** Called when player has erased the first slot, right before the page is reloaded */
    deleted: (): void => undefined
};
