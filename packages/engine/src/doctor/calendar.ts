import { isTallyDay } from '../badges/tally.js';
import type { SkinHoliday } from '../skins/catalog.js';

/**
 * The druid's festivals ([[PRODUCT]] §4 "The Christmas calendar" and "The
 * holidays"): Christmas, with 24 doors from 1 December to Christmas Eve, and
 * Fastelavn, Easter and Halloween, with seven each, the last on the
 * holiday's main day. A "door" is what a festival opens one of a day: a door
 * at Christmas, a knock on the barrel at Fastelavn, an egg, a pumpkin. Each
 * has an animal behind it. A door opens on its own day or any day after it
 * while the festival is up, so a kid who missed a day catches up, for one
 * puzzle at that animal's healing difficulty; then the druid tells a fact
 * about the animal (the words are the client's), and a kind the kid had not
 * seen goes in the animal book as seen.
 *
 * The day is the kid's own calendar, which the host tells the authority
 * (`day`): the engine reads no clock. No two festivals are ever up on one
 * day, so the day says which festival a door is of, and the doors a kid has
 * opened, every festival's, are kept as their dates, `YYYY-MM-DD`: each
 * year's start shut.
 */

/** A festival's id: its words' key in the copy files too. */
export type FestivalId = 'christmas' | SkinHoliday;

/**
 * The animal behind each door of the Christmas calendar, door 1 first: every kid's calendar is the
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

/**
 * Behind Fastelavn's seven knocks on the barrel: animals that look dressed
 * up (a crest, a mask, a red balloon), and on Fastelavn Sunday the lynx, the
 * cat in the barrel. No animal of one festival is another's
 * (`calendar.test.ts`), so each has a fact of its own.
 */
const FASTELAVN: readonly string[] = [
	'waxwing',
	'wood-mouse',
	'chinstrap',
	'lumpsucker',
	'raccoon',
	'hooded-seal',
	'lynx'
];

/** Behind Easter's seven eggs: animals that lay eggs, and on Easter Sunday the rabbit. */
const EASTER: readonly string[] = [
	'frog',
	'adelie-penguin',
	'rock-ptarmigan',
	'turtle',
	'barnacle-goose',
	'mute-swan',
	'rabbit'
];

/** Behind Halloween's seven pumpkins: animals of the dark, and at Halloween the eagle owl. */
const HALLOWEEN: readonly string[] = [
	'moon-jellyfish',
	'common-toad',
	'mole',
	'raven',
	'badger',
	'great-grey-owl',
	'eagle-owl'
];

/** How many doors the Christmas calendar has: one a day, 1 to 24 December. */
export const DOORS = CALENDAR.length;

/**
 * The first Christmas door with a skin behind it as well as its animal: the last three
 * doors before Christmas, 22, 23 and 24, each give a random skin the kid does
 * not have yet (`drawSkin`), the human's ask (2026-12-21: "make the last three
 * days until christmas drop a random skin"). Only these, so no door opened
 * before skins existed owes a prize.
 */
export const FIRST_SKIN_DOOR = 22;

/**
 * The last day of December the calendar is up: the doors, the druid's
 * Christmas hat and the button that opens the calendar all go after it, and
 * come back on 1 December.
 */
export const LAST_DAY = 27;

/** The doors of a holiday with a skin of its pool behind them: two on the way, and the main day's. */
const HOLIDAY_SKIN_DOORS: readonly number[] = [3, 5, 7];

export interface Festival {
	readonly id: FestivalId;
	/** The animal behind each door, door 1 first: the same for every kid. Its length is the doors'. */
	readonly animals: readonly string[];
	/** The doors with a skin behind them too. */
	readonly skinDoors: readonly number[];
	/** The holiday whose own skins the doors give (`drawSkin`), or null: any skin of no holiday. */
	readonly pool: SkinHoliday | null;
	/** Days it is up from door 1's: the doors' own, and those after them to catch up. */
	readonly days: number;
	/** Door 1's day in `year`, counted as `dayNumber` counts. */
	first(year: number): number;
}

// --- days, counted without a clock --------------------------------------------

/** The days from 1 March of year 0 to `year`-`month`-`day` (Gregorian): two days' difference is the days between them. */
function dayNumber(year: number, month: number, day: number): number {
	// The year starts in March, so a leap day is its last.
	const y = month > 2 ? year : year - 1;
	const m = (month + 9) % 12;
	return (
		365 * y +
		Math.floor(y / 4) -
		Math.floor(y / 100) +
		Math.floor(y / 400) +
		Math.floor((153 * m + 2) / 5) +
		day -
		1
	);
}

/** The date `YYYY-MM-DD` of day `n` of `year`, its months tried in turn. */
function dateIn(year: number, n: number): string {
	let month = 12;
	while (month > 1 && dayNumber(year, month, 1) > n) month--;
	const day = n - dayNumber(year, month, 1) + 1;
	const pad = (value: number, width: number) => String(value).padStart(width, '0');
	return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

/**
 * Easter Sunday of `year`, as `[month, day]`: the Gregorian rule (the first
 * Sunday after the first full moon of spring, by the church's tables), in the
 * "anonymous" form of Meeus, Jones and Butcher. Always 22 March to 25 April.
 */
export function easterSunday(year: number): readonly [month: number, day: number] {
	const a = year % 19;
	const b = Math.floor(year / 100);
	const c = year % 100;
	const f = Math.floor((b + 8) / 25);
	const g = Math.floor((b - f + 1) / 3);
	const h = (19 * a + b - Math.floor(b / 4) - g + 15) % 30;
	const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
	const m = Math.floor((a + 11 * h + 22 * l) / 451);
	const n = h + l - 7 * m + 114;
	return [Math.floor(n / 31), (n % 31) + 1];
}

/** Fastelavn Sunday is this many days before Easter Sunday. */
const FASTELAVN_BEFORE_EASTER = 49;

/** A holiday of seven doors, the seventh on its main day, and one more day to catch up. */
function holiday(
	id: SkinHoliday,
	animals: readonly string[],
	mainDay: (year: number) => number
): Festival {
	return {
		id,
		animals,
		skinDoors: HOLIDAY_SKIN_DOORS,
		pool: id,
		days: animals.length + 1,
		first: (year) => mainDay(year) - (animals.length - 1)
	};
}

const easterDay = (year: number) => dayNumber(year, ...easterSunday(year));

/** Every festival, in the year's order. Each lies within one calendar year, and no two share a day. */
export const FESTIVALS: readonly Festival[] = [
	holiday('fastelavn', FASTELAVN, (year) => easterDay(year) - FASTELAVN_BEFORE_EASTER),
	holiday('easter', EASTER, easterDay),
	holiday('halloween', HALLOWEEN, (year) => dayNumber(year, 10, 31)),
	{
		id: 'christmas',
		animals: CALENDAR,
		skinDoors: [FIRST_SKIN_DOOR, FIRST_SKIN_DOOR + 1, FIRST_SKIN_DOOR + 2],
		pool: null,
		days: LAST_DAY,
		first: (year) => dayNumber(year, 12, 1)
	}
];

/** The festival `id` names. */
export function getFestival(id: FestivalId): Festival {
	return FESTIVALS.find((f) => f.id === id)!;
}

/** The festival up on `date` and how far into it that is (0 on door 1's day), or null. */
function placeOf(date: string | null): { festival: Festival; year: number; into: number } | null {
	if (!isTallyDay(date)) return null;
	const [year, month, day] = date.split('-').map(Number) as [number, number, number];
	const n = dayNumber(year, month, day);
	for (const festival of FESTIVALS) {
		const into = n - festival.first(year);
		// A day no calendar has (31 February) is none, rather than one in March.
		if (into >= 0 && into < festival.days) {
			return dateIn(year, n) === date ? { festival, year, into } : null;
		}
	}
	return null;
}

/**
 * The festival up on `today` (`YYYY-MM-DD`, the kid's calendar), or null on
 * any other day, and before the host has told the day (null): while one is
 * up, some door is open, the druid is dressed for it and his card has its
 * button.
 */
export function festivalUp(today: string | null): Festival | null {
	return placeOf(today)?.festival ?? null;
}

/** Whether the Christmas calendar is up on `today`: 1 to `LAST_DAY` December. */
export function calendarUp(today: string | null): boolean {
	return festivalUp(today)?.id === 'christmas';
}

/**
 * The doors open on `today`: every door up to today's, all of them from the
 * main day to the festival's last; none while no festival is up.
 */
export function doorsOpen(today: string | null): number {
	const place = placeOf(today);
	return place ? Math.min(place.festival.animals.length, place.into + 1) : 0;
}

/** Whether door `door` of festival `id` gives a skin as well as its animal's fact. */
export function isSkinDoor(id: FestivalId, door: number): boolean {
	return getFestival(id).skinDoors.includes(door);
}

/** The species behind door `door` (from 1) of festival `id`. Throws for a number that is no door. */
export function doorAnimal(id: FestivalId, door: number): string {
	const species = Number.isInteger(door) ? getFestival(id).animals[door - 1] : undefined;
	if (species === undefined) throw new Error(`doorAnimal: no door ${door} at ${id}`);
	return species;
}

/**
 * Door `door`'s date in the festival up on `today`, `YYYY-MM-DD`: how an
 * opened door is kept. Throws when no festival is up.
 */
export function doorDate(today: string, door: number): string {
	const place = placeOf(today);
	if (!place) throw new Error(`doorDate: no festival on ${today}`);
	return dateIn(place.year, place.festival.first(place.year) + door - 1);
}

/** The door whose own day `date` is, and its festival; null for any other day. */
function doorOn(date: unknown): { id: FestivalId; year: number; door: number } | null {
	const place = typeof date === 'string' ? placeOf(date) : null;
	if (!place || place.into >= place.festival.animals.length) return null;
	return { id: place.festival.id, year: place.year, door: place.into + 1 };
}

/** Whether `value` is a door's date as a save keeps it: the own day of some festival's door. */
export function isDoorDate(value: unknown): value is string {
	return doorOn(value) !== null;
}

/** Whether `value` is the date of a Christmas door with a skin behind it: 22 to 24 December. */
export function isChristmasSkinDate(value: unknown): boolean {
	const on = doorOn(value);
	return on !== null && on.id === 'christmas' && isSkinDoor(on.id, on.door);
}

/**
 * The doors of the festival up on `today`, this year's, that `opened` (door
 * dates, as kept) holds and that are open today, by number, smallest first.
 * Empty while none is up: last year's doors are last year's. A door opened on
 * a day a clock was set ahead to is not counted until that day comes again, so the card's count,
 * its rows and the visit's refusal (`door-not-yet`) agree.
 */
export function doorsOpened(opened: readonly string[], today: string | null): number[] {
	const place = placeOf(today);
	if (!place) return [];
	const open = doorsOpen(today);
	const doors = new Set<number>();
	for (const date of opened) {
		const on = doorOn(date);
		if (on && on.id === place.festival.id && on.year === place.year && on.door <= open) {
			doors.add(on.door);
		}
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

/** Today's own door: null on a day after the last one's (Christmas Day, Easter Monday), and while no festival is up. */
export function todaysDoor(today: string | null): number | null {
	return doorOn(today)?.door ?? null;
}
