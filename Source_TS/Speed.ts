declare global {
    /** True only in development builds */
    const DEV_SPEED: boolean;
}

/** How many times faster than real time the game runs, always 1 in the public build */
export const gameSpeed = { value: 1 };
