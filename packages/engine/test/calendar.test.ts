import { describe, expect, it } from 'vitest';
import { EMPTY_BOOK, bookOf, catchSpecies, recordObserved } from '../src/animals/book.js';
import { ANIMALS } from '../src/animals/catalog.js';
import {
	CALENDAR,
	DOORS,
	FESTIVALS,
	doorAnimal,
	doorDate,
	doorsOpen,
	doorsOpened,
	doorsWaiting,
	easterSunday,
	festivalUp,
	isChristmasSkinDate,
	isDoorDate,
	todaysDoor
} from '../src/doctor/calendar.js';
import type { DoctorEvent } from '../src/doctor/types.js';
import { getLand } from '../src/lands/lands.js';

describe('the calendar', () => {
	it('has 24 doors, a different animal of the catalog behind each, and the reindeer on Christmas Eve', () => {
		expect(DOORS).toBe(24);
		const ids = new Set(ANIMALS.map((a) => a.id));
		for (const id of CALENDAR) expect(ids.has(id), id).toBe(true);
		expect(new Set(CALENDAR).size).toBe(DOORS);
		expect(doorAnimal('christmas', 24)).toBe('reindeer');
		for (const door of [0, 25, 1.5]) expect(() => doorAnimal('christmas', door)).toThrow();
	});

	it('holds the animals of every land', () => {
		for (const land of ['nordland', 'arctic'] as const) {
			const here = new Set(getLand(land).species);
			expect(CALENDAR.filter((id) => here.has(id)).length).toBe(12);
		}
	});

	it('opens from 1 to 27 December only, a door a day up to Christmas Eve', () => {
		expect(doorsOpen(null)).toBe(0);
		expect(doorsOpen('2026-11-30')).toBe(0);
		expect(doorsOpen('2026-12-01')).toBe(1);
		expect(doorsOpen('2026-12-17')).toBe(17);
		expect(doorsOpen('2026-12-24')).toBe(24);
		expect(doorsOpen('2026-12-27')).toBe(24);
		// After the 27th the calendar, the hat and the button are gone until next December.
		expect(doorsOpen('2026-12-28')).toBe(0);
		expect(doorsOpen('2026-12-31')).toBe(0);
		expect(festivalUp('2026-12-27')?.id).toBe('christmas');
		expect(festivalUp('2026-12-28')).toBeNull();
		expect(todaysDoor('2026-12-28')).toBe(null);
		expect(doorsOpen('2027-01-01')).toBe(0);
		expect(doorsOpen('2026-12')).toBe(0);
		expect(festivalUp('2026-12-01')?.id).toBe('christmas');
		expect(festivalUp('2026-11-01')?.id).toBe('halloween');
		expect(todaysDoor('2026-12-07')).toBe(7);
		expect(todaysDoor('2026-12-24')).toBe(24);
		expect(todaysDoor('2026-12-25')).toBe(null);
		expect(todaysDoor('2026-10-07')).toBe(null);
	});

	it("keeps a door by its date, and reads only this year's doors back", () => {
		expect(doorDate('2026-12-15', 3)).toBe('2026-12-03');
		expect(isDoorDate('2026-12-03')).toBe(true);
		for (const v of ['2026-12-00', '2026-12-25', '2026-11-03', '2026-12-3', 3, null]) {
			expect(isDoorDate(v)).toBe(false);
		}
		const kept = ['2025-12-02', '2026-12-05', '2026-12-01', '2026-12-05', 'soon', '2026-12-30'];
		expect(doorsOpened(kept, '2026-12-10')).toEqual([1, 5]);
		expect(doorsOpened(kept, '2027-01-02')).toEqual([]);
		expect(doorsWaiting(kept, '2026-12-06')).toEqual([2, 3, 4, 6]);
		// A door opened on a day the clock was set ahead to is not waiting, nor counted as opened,
		// until its day comes: the card's count and its rows agree with the visit's refusal.
		expect(doorsWaiting(['2026-12-09'], '2026-12-03')).toEqual([1, 2, 3]);
		expect(doorsOpened(['2026-12-09', '2026-12-02'], '2026-12-03')).toEqual([2]);
		expect(doorsOpened(['2026-12-09', '2026-12-02'], '2026-12-09')).toEqual([2, 9]);
	});

	it('the book sees the animal behind a door opened, and nothing else', () => {
		const events: DoctorEvent[] = [
			{ type: 'door-shown', door: 2, puzzle: undefined as never },
			{
				type: 'door-opened',
				festival: 'christmas',
				door: 2,
				speciesId: 'arctic-fox',
				observed: true,
				skin: null
			}
		];
		const book = recordObserved(bookOf([], ['squirrel']), events);
		expect(book.seen).toEqual(['squirrel', 'arctic-fox']);
		expect(book.caught).toEqual(['squirrel']);
		expect(book.told).toEqual([]);
		const caught = catchSpecies(EMPTY_BOOK, 'arctic-fox');
		expect(recordObserved(caught, events)).toBe(caught);
		expect(recordObserved(EMPTY_BOOK, [])).toBe(EMPTY_BOOK);
	});
});

describe('the holidays', () => {
	/** `[year, month, day]` of Easter Sunday, from the published tables: the earliest and latest there are among them. */
	const EASTERS = [
		[1818, 3, 22],
		[1943, 4, 25],
		[1954, 4, 18],
		[1981, 4, 19],
		[2000, 4, 23],
		[2016, 3, 27],
		[2017, 4, 16],
		[2018, 4, 1],
		[2019, 4, 21],
		[2020, 4, 12],
		[2021, 4, 4],
		[2022, 4, 17],
		[2023, 4, 9],
		[2024, 3, 31],
		[2025, 4, 20],
		[2026, 4, 5],
		[2027, 3, 28],
		[2028, 4, 16],
		[2029, 4, 1],
		[2030, 4, 21],
		[2031, 4, 13],
		[2032, 3, 28],
		[2033, 4, 17],
		[2034, 4, 9],
		[2035, 3, 25],
		[2036, 4, 13],
		[2037, 4, 5],
		[2038, 4, 25],
		[2039, 4, 10],
		[2040, 4, 1],
		[2049, 4, 18],
		[2076, 4, 19],
		[2285, 3, 22]
	] as const;
	const utc = (year: number, month: number, day: number) =>
		new Date(Date.UTC(year, month - 1, day));
	const iso = (date: Date) => date.toISOString().slice(0, 10);
	const plus = (date: Date, days: number) => new Date(date.getTime() + days * 86_400_000);
	/** Every day of `year`, `YYYY-MM-DD`, by the platform's calendar. */
	function daysOf(year: number): string[] {
		const out: string[] = [];
		for (let d = utc(year, 1, 1); d.getUTCFullYear() === year; d = plus(d, 1)) out.push(iso(d));
		return out;
	}

	it('knows Easter Sunday in the years the tables give', () => {
		for (const [year, month, day] of EASTERS) {
			expect(easterSunday(year), String(year)).toEqual([month, day]);
		}
		for (let year = 1900; year <= 2400; year++) {
			const sunday = utc(year, ...easterSunday(year));
			expect(sunday.getUTCDay(), String(year)).toBe(0);
			expect(iso(sunday) >= `${year}-03-22` && iso(sunday) <= `${year}-04-25`).toBe(true);
		}
	});

	it('runs a week to its main day and one day more, day by day, over 200 years', () => {
		for (let year = 1990; year < 2190; year++) {
			const easter = utc(year, ...easterSunday(year));
			const main = {
				fastelavn: plus(easter, -49),
				easter,
				halloween: utc(year, 10, 31),
				christmas: utc(year, 12, 24)
			};
			// What each day should be, from the platform's calendar.
			const want = new Map<string, [string, number]>();
			for (const { id, animals } of FESTIVALS) {
				const after = id === 'christmas' ? 3 : 1;
				for (let i = 1 - animals.length; i <= after; i++) {
					const date = iso(plus(main[id], i));
					expect(want.has(date), `${date} is in two festivals`).toBe(false);
					want.set(date, [id, i + animals.length]);
				}
			}
			for (const date of daysOf(year)) {
				const [id, door] = want.get(date) ?? [null, 0];
				const doors = id === null ? 0 : id === 'christmas' ? 24 : 7;
				if ((festivalUp(date)?.id ?? null) !== id) expect(festivalUp(date)?.id, date).toBe(id);
				if (doorsOpen(date) !== Math.min(doors, door)) expect(doorsOpen(date), date).toBe(door);
				const own = door >= 1 && door <= doors;
				if (isDoorDate(date) !== own) expect(isDoorDate(date), date).toBe(own);
				if (todaysDoor(date) !== (own ? door : null)) expect(todaysDoor(date), date).toBe(door);
				if (own && doorDate(date, door) !== date) expect(doorDate(date, door)).toBe(date);
			}
		}
	});

	it('is up on the days of 2027', () => {
		for (const [id, first, last] of [
			['fastelavn', '2027-02-01', '2027-02-08'],
			['easter', '2027-03-22', '2027-03-29'],
			['halloween', '2027-10-25', '2027-11-01'],
			['christmas', '2027-12-01', '2027-12-27']
		] as const) {
			const up = daysOf(2027).filter((date) => festivalUp(date)?.id === id);
			expect([up[0], up.at(-1)]).toEqual([first, last]);
		}
		for (const day of [null, '2027-02-31', '2027-13-01', 'soon'])
			expect(festivalUp(day)).toBe(null);
		expect(() => doorDate('2027-06-01', 1)).toThrow();
	});

	it('has seven animals of the catalog each, none behind two doors of the year, and three skin doors', () => {
		const ids = new Set(ANIMALS.map((a) => a.id));
		const all = FESTIVALS.flatMap((f) => f.animals);
		expect(new Set(all).size).toBe(all.length);
		for (const id of all) expect(ids.has(id), id).toBe(true);
		for (const f of FESTIVALS) {
			expect(f.animals.length).toBe(f.id === 'christmas' ? 24 : 7);
			expect(f.skinDoors.length).toBe(3);
			expect(f.skinDoors.at(-1)).toBe(f.animals.length);
			expect(f.pool).toEqual(f.id === 'christmas' ? {} : { holiday: f.id });
		}
	});

	it("keeps every festival's doors in one list, each read back as its own", () => {
		const kept = [
			'2027-02-01',
			'2027-02-07',
			'2027-03-22',
			'2027-10-27',
			'2027-12-01',
			'2026-10-25'
		];
		expect(doorsOpened(kept, '2027-02-08')).toEqual([1, 7]);
		expect(doorsOpened(kept, '2027-03-29')).toEqual([1]);
		expect(doorsOpened(kept, '2027-10-31')).toEqual([3]);
		expect(doorsWaiting(kept, '2027-10-28')).toEqual([1, 2, 4]);
		expect(doorsOpened(kept, '2027-12-05')).toEqual([1]);
		expect(doorsOpened(kept, '2027-06-05')).toEqual([]);
	});

	it('calls only 22 to 24 December a Christmas skin date (the v7 → v8 upgrade reopens those alone)', () => {
		const dates = daysOf(2027).filter(isChristmasSkinDate);
		expect(dates).toEqual(['2027-12-22', '2027-12-23', '2027-12-24']);
	});
});
