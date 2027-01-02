import { describe, expect, it } from 'vitest';
import { getItem } from '../src/items/catalog.js';
import { SKINS, getSkin } from '../src/skins/catalog.js';
import {
	NO_POWERS,
	SKIN_POWERS,
	activePowers,
	combineTraits,
	powersOfSkin,
	traitsOf
} from '../src/skins/powers.js';

describe('skin powers', () => {
	it('each belong to a skin and a tool of this build, have an id of their own, and change something', () => {
		expect(new Set(SKIN_POWERS.map((p) => p.id)).size).toBe(SKIN_POWERS.length);
		for (const p of SKIN_POWERS) {
			expect(getSkin(p.skin), p.id).toBeDefined();
			if (p.needs) expect(getItem(p.needs), p.id).toBeDefined();
			expect(powersOfSkin(p.skin)).toContain(p);
			expect(combineTraits([p]), p.id).not.toEqual(NO_POWERS);
			for (const factor of Object.values(p.traits)) {
				expect(Number.isFinite(factor) && factor >= 0, p.id).toBe(true);
			}
		}
	});

	it('work only while the skin is worn and the tool it needs is owned', () => {
		const items = ['glider', 'boat'];
		const wrong: string[] = [];
		for (const skin of SKINS) {
			const outfit = { [skin.slot]: skin.id };
			const active = activePowers({ outfit, items: [] }).map((p) => p.id);
			const free = SKIN_POWERS.filter((p) => p.skin === skin.id && !p.needs).map((p) => p.id);
			if (active.join() !== free.join()) wrong.push(skin.id);
			if (powersOfSkin(skin.id).length === 0 && activePowers({ outfit, items }).length > 0)
				wrong.push(skin.id);
		}
		expect(wrong).toEqual([]);
		expect(traitsOf({ outfit: { back: 'jetpack' }, items })).toEqual({
			flightPace: 3,
			birdNotice: 0
		});
		expect(traitsOf({ outfit: { back: 'jetpack' }, items: ['boat'] })).toEqual(NO_POWERS);
		expect(traitsOf({ outfit: { back: 'red-cape' }, items })).toEqual(NO_POWERS);
		// In a slot it is no skin of, or with nothing worn at all, it does nothing.
		expect(traitsOf({ outfit: { hat: 'jetpack' }, items })).toEqual(NO_POWERS);
		expect(traitsOf({ items })).toEqual(NO_POWERS);
	});

	it('over one trait multiply, and leave the others alone', () => {
		expect(combineTraits([])).toEqual(NO_POWERS);
		expect(
			combineTraits([{ traits: { flightPace: 3 } }, { traits: { flightPace: 0.5, birdNotice: 2 } }])
		).toEqual({ flightPace: 1.5, birdNotice: 2 });
		expect(NO_POWERS).toEqual({ flightPace: 1, birdNotice: 1 });
	});
});
