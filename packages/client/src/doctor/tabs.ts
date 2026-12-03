/**
 * The doctor's card's tabs, left to right ([[UI_SPEC]] § Doctor): **heal**
 * the hurt animals, help animals **home** to the wild for tokens, the
 * **shop**, **ask** about an animal not caught yet, and **fly** to another
 * land (#191), shown only where there is another land to list. And the
 * **calendar**, 1 to 27 December: the Christmas calendar's doors, on the card
 * of its own the Christmas button opens, never in the strip.
 */
export type DoctorTab = 'heal' | 'home' | 'shop' | 'ask' | 'fly' | 'calendar';

/** The tabs of the strip, in its order: every tab but the calendar. */
export const DOCTOR_TABS: readonly DoctorTab[] = ['heal', 'home', 'shop', 'ask', 'fly'];
