import { describe, expect, it } from 'vitest';
import { EMPTY_BOOK, bookOf, catchSpecies, recordObserved } from '../src/animals/book.js';
import { ANIMALS } from '../src/animals/catalog.js';
import {
	CALENDAR,
	DOORS,
	calendarUp,
	doorAnimal,
	doorDate,
	doorsOpen,
	doorsOpened,
	doorsWaiting,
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
		expect(doorAnimal(24)).toBe('reindeer');
		for (const door of [0, 25, 1.5]) expect(() => doorAnimal(door)).toThrow();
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
		expect(calendarUp('2026-12-27')).toBe(true);
		expect(calendarUp('2026-12-28')).toBe(false);
		expect(todaysDoor('2026-12-28')).toBe(null);
		expect(doorsOpen('2027-01-01')).toBe(0);
		expect(doorsOpen('2026-12')).toBe(0);
		expect(calendarUp('2026-12-01')).toBe(true);
		expect(calendarUp('2026-11-01')).toBe(false);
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
			{ type: 'door-opened', door: 2, speciesId: 'arctic-fox', observed: true, skin: null }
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
