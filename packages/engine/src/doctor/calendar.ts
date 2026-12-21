import { isTallyDay } from '../badges/tally.js';

/**
 * The druid's Christmas calendar ([[PRODUCT]] §4 "The Christmas calendar"):
 * 24 doors, one for each day from 1 December to Christmas Eve, each with an
 * animal behind it. A door opens on its own day or any day after it up to
 * 27 December (`LAST_DAY`), so a kid who missed a day catches up, for one puzzle at that
 * animal's healing difficulty; then the druid tells a fact about the animal
 * (the words are the client's), and a kind the kid had not seen goes in the
 * animal book as seen.
 *
 * The day is the kid's own calendar, which the host tells the authority
 * (`day`): the engine reads no clock. The doors a kid has opened are kept as
 * their dates, `YYYY-12-DD`, so each year's calendar starts shut.
 */

/**
 * The animal behind each door, door 1 first: every kid's calendar is the
 * same, so friends can talk about today's animal. Small animals first and the
 * big ones nearer Christmas, so the puzzles grow with the month, a land each
 * in turn, and the reindeer on Christmas Eve. Every id is a species of the
 * catalog, each once (`calendar.test.ts`).
 */
export const CALENDAR: readonly string[] = [
	'robin',
	'arctic-fox',
	'hedgehog',
	'puffin',
	'squirrel',
	'arctic-hare',
	'starfish',
	'arctic-tern',
	'stoat',
	'icefish',
	'beaver',
	'snowy-owl',
	'fox',
	'emperor-penguin',
	'tawny-owl',
	'beluga',
	'wild-boar',
	'narwhal',
	'octopus',
	'greenland-shark',
	'wolf',
	'polar-bear',
	'bear',
	'reindeer'
];

/** How many doors the calendar has: one a day, 1 to 24 December. */
export const DOORS = CALENDAR.length;

/**
 * The first door with a skin behind it as well as its animal: the last three
 * doors before Christmas, 22, 23 and 24, each give a random skin the kid does
 * not have yet (`drawSkin`), the human's ask (2026-12-21: "make the last three
 * days until christmas drop a random skin"). Only these, so no door opened
 * before skins existed owes a prize.
 */
export const FIRST_SKIN_DOOR = 22;

/** Whether door `door` gives a skin as well as its animal's fact: 22, 23 or 24. */
export function isSkinDoor(door: number): boolean {
	return Number.isInteger(door) && door >= FIRST_SKIN_DOOR && door <= DOORS;
}

const DECEMBER = '12';

/**
 * The last day of December the calendar is up: the doors, the druid's
 * Christmas hat and the button that opens the calendar all go after it, and
 * come back on 1 December.
 */
export const LAST_DAY = 27;

/**
 * The doors open on `today` (`YYYY-MM-DD`, the kid's calendar): from
 * 1 December, every door up to today's, all 24 from Christmas Eve to
 * `LAST_DAY`; none on any other day, nor before the host has told the day
 * (null).
 */
export function doorsOpen(today: string | null): number {
	if (!isTallyDay(today) || today.slice(5, 7) !== DECEMBER) return 0;
	const day = Number(today.slice(8, 10));
	return day > LAST_DAY ? 0 : Math.max(0, Math.min(DOORS, day));
}

/**
 * Whether the calendar is up on `today` (1 to `LAST_DAY` December): some
 * door is open, the druid wears his Christmas hat and his card has the
 * calendar's button.
 */
export function calendarUp(today: string | null): boolean {
	return doorsOpen(today) > 0;
}

/** The species behind door `door` (1 to 24). Throws for any other number. */
export function doorAnimal(door: number): string {
	const id = Number.isInteger(door) ? CALENDAR[door - 1] : undefined;
	if (id === undefined) throw new Error(`doorAnimal: no door ${door}`);
	return id;
}

/** Door `door`'s date in `today`'s year, `YYYY-12-DD`: how an opened door is kept. */
export function doorDate(today: string, door: number): string {
	return `${today.slice(0, 4)}-${DECEMBER}-${String(door).padStart(2, '0')}`;
}

const DOOR_DATE = /^\d{4}-12-(\d{2})$/;

/** Whether `value` is a door's date as a save keeps it: `YYYY-12-DD`, DD from 01 to 24. */
export function isDoorDate(value: unknown): value is string {
	if (typeof value !== 'string') return false;
	const m = DOOR_DATE.exec(value);
	if (!m) return false;
	const day = Number(m[1]);
	return day >= 1 && day <= DOORS;
}

/**
 * The doors of `today`'s year that `opened` (door dates, as kept) holds and
 * that are open today, by number, smallest first. Empty outside December:
 * last year's doors are last year's. A door opened on a day a clock was set
 * ahead to is not counted until that day comes again, so the card's count,
 * its rows and the visit's refusal (`door-not-yet`) agree.
 */
export function doorsOpened(opened: readonly string[], today: string | null): number[] {
	const open = doorsOpen(today);
	if (open === 0) return [];
	const year = today!.slice(0, 4);
	const doors = new Set<number>();
	for (const date of opened) {
		const door = Number(date.slice(8, 10));
		if (isDoorDate(date) && date.slice(0, 4) === year && door <= open) doors.add(door);
	}
	return [...doors].sort((a, b) => a - b);
}

/** The doors open on `today` that `opened` does not hold yet this year, by number, smallest first: the ones a kid can still open. */
export function doorsWaiting(opened: readonly string[], today: string | null): number[] {
	const done = new Set(doorsOpened(opened, today));
	const waiting: number[] = [];
	for (let door = 1; door <= doorsOpen(today); door++) if (!done.has(door)) waiting.push(door);
	return waiting;
}

/** Today's own door, 1 to 24 December: null on any other day (Christmas Day and after too). */
export function todaysDoor(today: string | null): number | null {
	if (!calendarUp(today)) return null;
	const day = Number(today!.slice(8, 10));
	return day <= DOORS ? day : null;
}
