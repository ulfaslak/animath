import { ANIMALS, ITEM_IDS, LAND_IDS, Rng, getLand, type LandId } from '@mathgame/engine';
import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../src/copy/languages';
import { flatten, paramsOf, textsOf, type CopyTree, type Message } from '../src/copy/translate';
import type { KeyValueStore } from '../src/save/storage';
import {
	TIPS,
	TIPS_KEY,
	TipMemory,
	applies,
	nextTip,
	pickTip,
	readShown,
	remember,
	tipKey,
	tipParams,
	type TipContext
} from '../src/tips';

/**
 * The "Did you know?" card's tips (`tips.ts`): every tip has its words, in
 * every language and for both kinds of controls; the card goes through every
 * tip that applies before it shows one again, never shows the same one twice
 * in a row while two apply, and keeps to each tip's condition.
 */

// Loaded through the YAML plugin in vite.config.ts, exactly as the game loads them.
const files = import.meta.glob('../src/copy/*.yaml', { eager: true, import: 'default' });
const messages = new Map<string, Map<string, Message>>(
	Object.entries(files).map(([path, tree]) => [
		path.replace(/^.*\/(.+)\.yaml$/, '$1'),
		flatten((tree ?? {}) as CopyTree)
	])
);

/**
 * The most a tip may say, in characters: on a phone held sideways the card stands between the
 * D-pad and the thumb buttons, 203 px wide at 667×375, and a longer tip grows tall enough to
 * reach the party cards.
 */
const MAX_TIP_LENGTH = 90;

/** A kid with nothing: a new game's land, no team, no tools, nobody about, no calendar. */
const BLANK: TipContext = {
	land: 'nordland',
	items: [],
	skins: [],
	outfit: {},
	party: [],
	caught: [],
	told: [],
	unlocked: ['nordland'],
	open: ['nordland', 'arctic'],
	world: 7,
	home: 7,
	others: 0,
	canMakeAccount: false,
	festival: null
};

const at = (over: Partial<TipContext>): TipContext => ({ ...BLANK, ...over });

/** The ids of the tips that apply in `context`, in `TIPS`' order. */
const fitting = (context: TipContext) => TIPS.filter((t) => applies(t, context)).map((t) => t.id);

/** Tips picked one after another from `shown`, until one comes again: the first of them, a round. */
function round(context: TipContext, shown: readonly string[] = []): string[] {
	const out: string[] = [];
	for (;;) {
		const id = pickTip(context, shown);
		if (out.includes(id)) return out;
		out.push(id);
		shown = remember(shown, id);
	}
}

const SPECIES = ANIMALS.map((a) => a.id);
const LANDS: readonly LandId[] = LAND_IDS;

/** A kid in any state the conditions read, each part on or off at random. */
function anyContext(rng: Rng): TipContext {
	const land = rng.pick(LANDS);
	return {
		land,
		items: ITEM_IDS.filter(() => rng.chance(0.3)),
		skins: rng.chance(0.5) ? ['jetpack', 'crown'] : ['crown'],
		outfit: rng.chance(0.3) ? { back: 'jetpack' } : {},
		party: Array.from({ length: rng.int(0, 4) }, () => rng.pick(SPECIES)),
		caught: rng.chance(0.3) ? [...getLand(land).species] : SPECIES.filter(() => rng.chance(0.5)),
		told: SPECIES.filter(() => rng.chance(0.03)),
		unlocked: LANDS.slice(0, rng.int(1, LANDS.length)),
		open: LANDS.slice(0, rng.int(2, LANDS.length)),
		world: rng.int(1, 3),
		home: rng.int(1, 3),
		others: rng.int(0, 2),
		canMakeAccount: rng.chance(0.5),
		festival: rng.pick([null, 'fastelavn', 'easter', 'halloween', 'christmas'] as const)
	};
}

class MemoryStore implements KeyValueStore {
	readonly map = new Map<string, string>();
	constructor(private readonly writable = true) {}
	get(key: string) {
		return this.map.get(key) ?? null;
	}
	set(key: string, value: string) {
		if (this.writable) this.map.set(key, value);
		return this.writable;
	}
	remove(key: string) {
		this.map.delete(key);
	}
}

describe('the tips', () => {
	it('every tip has its words in every language, for the keys and the touch controls', () => {
		expect(new Set(TIPS.map((t) => t.id)).size).toBe(TIPS.length);
		expect([...messages.keys()].sort()).toEqual([...LANGUAGES].sort());
		const problems: string[] = [];
		for (const tip of TIPS) {
			const keys = [tipKey(tip.id, false), tipKey(tip.id, true)];
			// A tip that names a key is worded twice; any other, once.
			if (tip.keys ? keys[0] === keys[1] : keys[0] !== keys[1])
				problems.push(`${tip.id}: ${keys.join(' and ')}`);
			for (const [lang, copy] of messages) {
				for (const key of keys) {
					const message = copy.get(key);
					if (message === undefined) {
						problems.push(`${lang}.yaml lacks ${key}`);
						continue;
					}
					// Only what the card hands it: the kinds the next land asks for.
					const params = tipParams(key);
					for (const param of paramsOf(message).keys())
						if (!(param in params)) problems.push(`${lang}.yaml ${key} reads ${param}`);
					for (const text of textsOf(message)) {
						if ([...text].length > MAX_TIP_LENGTH)
							problems.push(`${lang}.yaml ${key} is ${[...text].length} long`);
					}
				}
			}
		}
		expect(problems).toEqual([]);
	});

	it('a tip towards the next land tells how many animals its rule asks for, or one of every where it is all of them', () => {
		for (const land of LANDS.filter((l) => l !== 'nordland')) {
			const before = LANDS[LANDS.indexOf(land) - 1]!;
			const lacking = at({ land: before, unlocked: [], open: [...LANDS] });
			const tip = fitting(lacking).find((id) => id === land)!;
			const key = tipKey(tip, false);
			const { opensAt } = getLand(land);
			if (opensAt !== 'all') expect(tipParams(key)).toEqual({ of: opensAt });
			for (const copy of messages.values())
				expect(paramsOf(copy.get(key)!).has('of'), key).toBe(opensAt !== 'all');
		}
		expect(tipParams('tips.list.druid')).toEqual({});
	});

	it('every tip in the copy files is one of TIPS, worded once or for both controls', () => {
		const words = new Set(TIPS.flatMap((t) => [tipKey(t.id, false), tipKey(t.id, true)]));
		const problems: string[] = [];
		for (const [lang, copy] of messages) {
			for (const key of copy.keys()) {
				if (key.startsWith('tips.list.') && !words.has(key))
					problems.push(`${lang}.yaml has ${key}, but no tip shows it`);
			}
		}
		expect(problems).toEqual([]);
	});

	it('a kid with nothing gets a tip, and always some tip applies', () => {
		expect(TIPS.some((t) => t.when === undefined)).toBe(true);
		expect(fitting(BLANK)).toContain(pickTip(BLANK, []));
		expect(pickTip(BLANK, [])).toBe(fitting(BLANK)[0]);
	});

	it('goes through every tip that applies in its order, then again from the one shown longest ago', () => {
		const rng = new Rng(4);
		const problems: string[] = [];
		for (const context of [BLANK, ...Array.from({ length: 200 }, () => anyContext(rng))]) {
			const first = round(context);
			const second = round(context, first);
			if (first.join() !== fitting(context).join() || second.join() !== first.join())
				problems.push(`${JSON.stringify(context)}: ${first.join()} then ${second.join()}`);
		}
		expect(problems.slice(0, 5)).toEqual([]);
	});

	it('never repeats a tip while one that applies is unshown, nor shows one twice in a row while two apply', () => {
		// The kid's game changes between tips: a tool bought, a land flown to, a friend come by.
		const rng = new Rng(11);
		const problems: string[] = [];
		for (let walk = 0; walk < 300; walk++) {
			let shown: string[] = rng.chance(0.5)
				? []
				: TIPS.map((t) => t.id).filter(() => rng.chance(0.5));
			let context = anyContext(rng);
			for (let step = 0; step < 50; step++) {
				if (rng.chance(0.3)) context = anyContext(rng);
				const id = pickTip(context, shown);
				const fits = fitting(context);
				const last = shown[shown.length - 1];
				if (!fits.includes(id)) problems.push(`${id} does not apply`);
				if (shown.includes(id) && fits.some((other) => !shown.includes(other)))
					problems.push(`${id} again, with ${fits.find((o) => !shown.includes(o))} unshown`);
				if (fits.length >= 2 && id === last) problems.push(`${id} twice in a row`);
				shown = remember(shown, id);
			}
		}
		expect(problems.slice(0, 5)).toEqual([]);
		expect(problems.length).toBe(0);
	});

	it('no longer says a bird may follow while the jetpack keeps them away', () => {
		const flyer = { items: ['glider'], party: ['robin'], skins: ['jetpack'] };
		expect(fitting(at(flyer))).toContain('birds');
		expect(fitting(at({ ...flyer, outfit: { back: 'jetpack' } }))).not.toContain('birds');
		expect(fitting(at({ ...flyer, outfit: { back: 'jetpack' } }))).toContain('jet');
	});

	it('leads a kid new in the Desert to a dune and the sandboard right after the scrub', () => {
		expect(round(at({ land: 'desert' })).slice(0, 3)).toEqual(['scrub', 'dunes', 'sandboard']);
	});

	it('keeps to each condition', () => {
		const nordland = [...getLand('nordland').species];
		// Each tip with a condition: a kid it applies to, and one it doesn't.
		const conditions: Record<string, [Partial<TipContext>, Partial<TipContext>]> = {
			grass: [{ land: 'nordland' }, { land: 'arctic' }],
			deepSnow: [{ land: 'arctic' }, { land: 'nordland' }],
			scrub: [{ land: 'desert' }, { land: 'arctic' }],
			christmas: [{ festival: 'christmas' }, { festival: null }],
			fastelavn: [{ festival: 'fastelavn' }, { festival: 'easter' }],
			easter: [{ festival: 'easter' }, { festival: 'halloween' }],
			halloween: [{ festival: 'halloween' }, { festival: 'christmas' }],
			active: [{ party: ['squirrel', 'rabbit'] }, { party: ['squirrel', 'squirrel'] }],
			switch: [{ party: ['squirrel', 'squirrel'] }, { party: ['squirrel'] }],
			lead: [{ party: ['squirrel', 'rabbit'] }, { party: ['rabbit', 'rabbit'] }],
			tokens: [{ land: 'nordland' }, { land: 'arctic' }],
			iceDollars: [{ land: 'arctic' }, { land: 'nordland' }],
			opals: [{ land: 'desert' }, { land: 'arctic' }],
			shop: [{ items: [] }, { items: ['axe'] }],
			ask: [{ caught: nordland.slice(1) }, { caught: nordland }],
			told: [
				{ told: ['fox'], caught: ['squirrel'] },
				{ told: ['fox'], caught: ['fox'] }
			],
			notCaught: [{ caught: nordland.slice(1) }, { caught: nordland }],
			account: [{ canMakeAccount: true }, { canMakeAccount: false }],
			boat: [{ items: ['axe'] }, { items: ['boat'] }],
			sea: [{ items: ['boat'] }, { items: ['axe'] }],
			glider: [{ items: ['glider'] }, { items: ['boat'] }],
			gliderChop: [{ items: ['glider', 'axe'] }, { items: ['glider', 'pickaxe'] }],
			birds: [
				{ items: ['glider'], party: ['squirrel', 'robin'] },
				{ items: ['glider'], party: ['squirrel', 'fox'] }
			],
			jet: [
				{ items: ['glider'], skins: ['jetpack'] },
				{ items: ['boat'], skins: ['jetpack'] }
			],
			harness: [{ items: ['harness'] }, { items: ['glider'] }],
			dunes: [{ land: 'desert' }, { land: 'arctic' }],
			sandboard: [
				{ land: 'desert', items: [] },
				{ land: 'desert', items: ['sandboard'] }
			],
			shovel: [
				{ land: 'desert', items: [] },
				{ land: 'desert', items: ['shovel'] }
			],
			geyser: [{ land: 'desert' }, { land: 'arctic' }],
			buggy: [
				{ land: 'desert', items: ['buggy'] },
				{ land: 'desert', items: ['sandboard'] }
			],
			cactus: [
				{ land: 'desert', items: ['shovel'] },
				{ land: 'desert', items: ['gloves'] }
			],
			quicksand: [{ land: 'desert' }, { land: 'nordland' }],
			mirage: [{ land: 'desert' }, { land: 'nordland' }],
			saddle: [
				{ land: 'desert', items: ['saddle'] },
				{ land: 'desert', items: ['buggy'] }
			],
			slide: [{ land: 'arctic' }, { land: 'nordland' }],
			fishing: [
				{ land: 'arctic', items: ['ice-pick'] },
				{ land: 'arctic', items: ['fishing-rod'] }
			],
			skis: [
				{ land: 'arctic', items: ['skis'] },
				{ land: 'arctic', items: ['sled'] }
			],
			home: [
				{ world: 8, home: 7 },
				{ world: 7, home: 7 }
			],
			whosHere: [{ others: 1 }, { others: 0 }],
			arctic: [{ unlocked: ['nordland'] }, { unlocked: ['nordland', 'arctic'] }],
			// Towards a land the game flies to alone, so never while it is being built.
			desert: [
				{ land: 'arctic', unlocked: ['nordland', 'arctic'], open: [...LAND_IDS] },
				{ land: 'arctic', unlocked: ['nordland', 'arctic'], open: ['nordland', 'arctic'] }
			],
			lands: [{ unlocked: ['nordland', 'arctic'] }, { unlocked: ['nordland'] }]
		};
		expect(Object.keys(conditions).sort()).toEqual(
			TIPS.filter((t) => t.when !== undefined)
				.map((t) => t.id)
				.sort()
		);
		const problems: string[] = [];
		for (const [id, [yes, no]] of Object.entries(conditions)) {
			if (!round(at(yes)).includes(id))
				problems.push(`${id} never shows for ${JSON.stringify(yes)}`);
			if (round(at(no)).includes(id)) problems.push(`${id} shows for ${JSON.stringify(no)}`);
		}
		expect(problems).toEqual([]);
	});
});

describe('the tips shown, on this device', () => {
	it('carry on after a reload where the last visit stopped', () => {
		const store = new MemoryStore();
		const before = new TipMemory(store);
		const shown = [before.next(BLANK, false), before.next(BLANK, false)];
		const after = new TipMemory(store);
		const order = fitting(BLANK).map((id) => tipKey(id, false));
		expect([...shown, after.next(BLANK, false)]).toEqual(order.slice(0, 3));
		expect(readShown(store.get(TIPS_KEY))).toEqual(fitting(BLANK).slice(0, 3));
	});

	it('go round without a repeat where nothing can be kept', () => {
		for (const store of [null, new MemoryStore(false)]) {
			const memory = new TipMemory(store);
			const keys = fitting(BLANK).map(() => memory.next(BLANK, false));
			expect(keys).toEqual(fitting(BLANK).map((id) => tipKey(id, false)));
		}
	});

	it('are worded for the controls on screen as each tip is picked', () => {
		const memory = new TipMemory(new MemoryStore());
		const english = messages.get('en')!;
		for (const [i, id] of fitting(BLANK).entries()) {
			const touch = i % 2 === 1;
			const key = memory.next(BLANK, touch);
			expect(key).toBe(tipKey(id, touch));
			expect(english.has(key)).toBe(true);
		}
	});

	it('read only tips this build has, each once, from whatever the store holds', () => {
		expect(readShown(null)).toEqual([]);
		expect(readShown('not json')).toEqual([]);
		expect(readShown('{"druid":1}')).toEqual([]);
		expect(readShown('["druid", 7, "gone", "druid", "hint"]')).toEqual(['druid', 'hint']);
	});

	it('nextTip picks from the game on screen, with no localStorage at all', () => {
		const first = nextTip();
		const second = nextTip();
		expect(first).not.toBe(second);
		expect(messages.get('en')!.has(first) && messages.get('en')!.has(second)).toBe(true);
	});
});
