import {
	FIRST_WORLD,
	ITEM_IDS,
	LAND_IDS,
	RARITIES,
	SKIN_IDS,
	getAnimal,
	getSkin,
	landSeed,
	spawnPoint,
	type GameEvent
} from '@mathgame/engine';
import { LocalAuthority } from '../src/authority/local';
import { describe, expect, it } from 'vitest';
import {
	MAX_SEEDED_PARTY,
	authorityOptions,
	parseItems,
	parseNudgeSteps,
	parsePuzzlePreview,
	parseParty,
	parseSkins,
	parseTokens,
	readFlags
} from '../src/flags';

/** The URL switches (CHEATSHEET § Hidden behaviour): a typo must start an ordinary game. */
describe('URL switches', () => {
	it('reads ?zoo, ?debug, ?steps=, ?party=, ?new, ?tokens=, ?shop and ?items=', () => {
		expect(readFlags('')).toEqual({
			zoo: null,
			puzzle: null,
			debug: false,
			nudgeSteps: null,
			party: null,
			fresh: false,
			tokens: null,
			shop: null,
			items: null,
			lands: false,
			land: null,
			day: null,
			skins: null,
			hat: null,
			prizes: null,
			quest: null,
			throwaway: false
		});
		expect(readFlags('?zoo&debug&steps=20&party=fox&new&tokens=40&shop&items=harness')).toEqual({
			zoo: 'standing',
			puzzle: null,
			debug: true,
			nudgeSteps: 20,
			party: [{ id: 'party-1', speciesId: 'fox', hp: getAnimal('fox').maxHp }],
			fresh: true,
			tokens: 40,
			shop: [...ITEM_IDS],
			items: ['harness'],
			lands: false,
			land: null,
			day: null,
			skins: null,
			hat: null,
			prizes: null,
			quest: null,
			throwaway: true
		});
		// `?skins`: every skin won, none worn; `?skins=` a list: those won, the first of each
		// slot worn, an id this build lacks left out. Either is a throwaway game.
		expect(readFlags('?skins')).toMatchObject({
			skins: { owned: [...SKIN_IDS], outfit: {} },
			throwaway: true
		});
		expect(parseSkins('crown,top-hat,sunglasses,crown,future-hat,red-cape')).toEqual({
			owned: ['crown', 'top-hat', 'sunglasses', 'red-cape'],
			outfit: { hat: 'crown', face: 'sunglasses', back: 'red-cape' }
		});
		expect(authorityOptions(readFlags('?skins=tuxedo'))).toMatchObject({
			skins: ['tuxedo'],
			outfit: { shirt: 'tuxedo' }
		});
		expect(authorityOptions(readFlags('')).skins).toBeUndefined();
		// `?prize`: a skin of each rarity won at the start; `?prize=` a list: those.
		const prizes = readFlags('?prize').prizes!;
		expect(prizes.map((id) => getSkin(id)!.rarity)).toEqual([...RARITIES]);
		expect(readFlags('?prize=crown,later,crown,tuxedo')).toMatchObject({
			prizes: ['crown', 'tuxedo'],
			throwaway: true
		});
		expect(authorityOptions(readFlags('?prize=crown'))).toMatchObject({ prizes: ['crown'] });
		expect(authorityOptions(readFlags('')).prizes).toBeUndefined();
		// `?quest=`: a quest under way, or nothing for a kind, a skin or a count that cannot be.
		expect(readFlags('?quest=div:9:crown')).toMatchObject({
			quest: { topic: 'div', skin: 'crown', got: 9, need: 15 },
			throwaway: true
		});
		expect(readFlags('?quest=add').quest).toMatchObject({ skin: 'wizard-hat', got: 0 });
		for (const typo of ['', 'division', 'div:x', 'div:-1', 'div:15:crown', 'div:0:later'])
			expect(readFlags(`?quest=${typo}`).quest, typo).toBeNull();
		// `?lands`: every land open and unlocked, in a throwaway game.
		expect(readFlags('?lands')).toMatchObject({ lands: true, throwaway: true });
		expect(authorityOptions(readFlags('?lands')).lands).toBe(true);
		expect(authorityOptions(readFlags('')).lands).toBeUndefined();
		// `?land=arctic`: start in that land, every land open as with `?lands`.
		expect(readFlags('?land=arctic')).toMatchObject({
			land: 'arctic',
			lands: true,
			throwaway: true
		});
		expect(authorityOptions(readFlags('?land=arctic'))).toMatchObject({
			land: 'arctic',
			lands: true
		});
		// A land this build lacks, or none, is no switch.
		for (const bad of ['?land=', '?land=Arctic', '?land=atlantis', '?land']) {
			expect(readFlags(bad), bad).toMatchObject({ land: null, lands: false, throwaway: false });
		}
		expect(authorityOptions(readFlags('')).land).toBeUndefined();
		// `?day=2026-12-24`: the calendar says that day, in a throwaway game; only a real date counts.
		expect(readFlags('?day=2026-12-24')).toMatchObject({ day: '2026-12-24', throwaway: true });
		for (const bad of ['?day=', '?day=2026-12-32', '?day=2026-02-30', '?day=24-12-2026', '?day']) {
			expect(readFlags(bad), bad).toMatchObject({ day: null, throwaway: false });
		}
	});

	it("?land= starts a game in that land, at its spawn, with its first starter or the party's animals of that land alone", () => {
		const start = (search: string) => {
			const events: GameEvent[] = [];
			const authority = new LocalAuthority(authorityOptions(readFlags(search)));
			authority.subscribe((e) => events.push(e));
			authority.start();
			return authority.snapshot();
		};
		const arctic = start('?land=arctic');
		expect(arctic).toMatchObject({
			land: 'arctic',
			world: FIRST_WORLD,
			unlocked: [...LAND_IDS]
		});
		expect(arctic.pos).toEqual(spawnPoint(landSeed('arctic', FIRST_WORLD)));
		expect(arctic.party.map((a) => a.speciesId)).toEqual(['arctic-fox']);
		// A Nordland animal in the party stays home: the lands are kept apart.
		const mixed = start('?land=arctic&party=bear,puffin,fox');
		expect(mixed.party.map((a) => a.speciesId)).toEqual(['puffin']);
		expect(mixed.caught).toEqual(['puffin']);
		// Only Nordland's: none of them comes, and the land's first starter does instead.
		expect(start('?land=arctic&party=bear').party.map((a) => a.speciesId)).toEqual(['arctic-fox']);
		// And in Nordland, an arctic animal stays in The Arctic.
		expect(start('?party=fox,puffin').party.map((a) => a.speciesId)).toEqual(['fox']);
	});

	it('?puzzle= takes any kind the engine has, and ?d= a difficulty from 1 to 10', () => {
		expect(readFlags('?puzzle=clock&d=5').puzzle).toEqual({ kind: 'clock', difficulty: 5 });
		expect(readFlags('?puzzle=add&d=10').puzzle).toEqual({ kind: 'add', difficulty: 10 });
		expect(readFlags('?puzzle').puzzle).toEqual({ kind: 'thermometer', difficulty: 1 });
		expect(parsePuzzlePreview('clocks', '99')).toEqual({ kind: 'thermometer', difficulty: 10 });
		expect(parsePuzzlePreview('__proto__', '-3')).toEqual({ kind: 'thermometer', difficulty: 1 });
		expect(parsePuzzlePreview('kroner', '2.5')).toEqual({ kind: 'kroner', difficulty: 1 });
		expect(readFlags('?puzzle=clock').throwaway).toBe(false);
	});

	it('?steps= takes whole steps from 5 to 1000, is no throwaway, and anything else is no switch', () => {
		expect(parseNudgeSteps('5')).toBe(5);
		expect(parseNudgeSteps('30')).toBe(30);
		expect(parseNudgeSteps('1000')).toBe(1000);
		for (const bad of [null, '', '4', '0', '1001', '-30', '1.5', 'soon', ' 30']) {
			expect(parseNudgeSteps(bad), String(bad)).toBeNull();
		}
		expect(readFlags('?steps=30').throwaway).toBe(false);
	});

	it('?items= takes item ids, each once, and an id the catalog lacks is no switch', () => {
		expect(parseItems('harness,boat,harness')).toEqual(['harness', 'boat']);
		for (const bad of [null, '', ',', 'teapot', 'harness,teapot']) {
			expect(parseItems(bad), String(bad)).toBeNull();
		}
		expect(readFlags('?items=boat').throwaway).toBe(true);
	});

	it('?tokens= takes a whole number up to 9999, and anything else is no switch', () => {
		expect(parseTokens('0')).toBe(0);
		expect(parseTokens('21')).toBe(21);
		expect(parseTokens('9999')).toBe(9999);
		for (const bad of [null, '', '-3', '1.5', '10000', '1e3', ' 8', 'lots', '0x10']) {
			expect(parseTokens(bad), String(bad)).toBeNull();
		}
	});

	it('?zoo=tired lays the line-up down to rest; any other value is the standing zoo', () => {
		expect(readFlags('?zoo=tired').zoo).toBe('tired');
		expect(readFlags('?zoo=').zoo).toBe('standing');
		expect(readFlags('?zoo=sleepy').zoo).toBe('standing');
		expect(readFlags('?zoo=tired').throwaway).toBe(true);
	});

	it('?new, ?party=, ?zoo, ?tokens= and ?shop each play a throwaway game past the title; ?debug and ?lang do not', () => {
		for (const search of [
			'?new',
			'?party=bear',
			'?zoo',
			'?debug&new',
			'?lang=da&zoo',
			'?tokens=30',
			'?shop'
		]) {
			expect(readFlags(search).throwaway, search).toBe(true);
		}
		// A misspelt party or tokens is no switch: the title, as without it.
		for (const search of ['', '?debug', '?lang=da', '?party=dragon', '?party=', '?tokens=lots']) {
			expect(readFlags(search).throwaway, search).toBe(false);
		}
	});

	it('?party= takes species with an optional HP, clamped to the species', () => {
		expect(parseParty('bear:10,fox:0,rabbit')).toEqual([
			{ id: 'party-1', speciesId: 'bear', hp: 10 },
			{ id: 'party-2', speciesId: 'fox', hp: 0 },
			{ id: 'party-3', speciesId: 'rabbit', hp: getAnimal('rabbit').maxHp }
		]);
		expect(parseParty('squirrel:999,squirrel:-3')).toEqual([
			{ id: 'party-1', speciesId: 'squirrel', hp: 20 },
			{ id: 'party-2', speciesId: 'squirrel', hp: 0 }
		]);
	});

	it('?party= takes a count for many of one kind, as many animals as a kid could catch', () => {
		const big = parseParty('squirrel*3,rabbit:0*2,fox,bear:10*2')!;
		expect(big.map((a) => `${a.speciesId}:${a.hp}`)).toEqual([
			'squirrel:20',
			'squirrel:20',
			'squirrel:20',
			'rabbit:0',
			'rabbit:0',
			`fox:${getAnimal('fox').maxHp}`,
			'bear:10',
			'bear:10'
		]);
		expect(big.map((a) => a.id)).toEqual(big.map((_, i) => `party-${i + 1}`));
		// Seven of a kind, which the six-animal build refused, and the most it seeds.
		expect(parseParty(Array(7).fill('rabbit').join(','))).toHaveLength(7);
		expect(parseParty(`squirrel*${MAX_SEEDED_PARTY - 1},rabbit`)).toHaveLength(MAX_SEEDED_PARTY);
	});

	it('?party= with anything wrong is ignored as a whole', () => {
		for (const bad of [
			'',
			',',
			'dragon',
			'squirrel,dragon',
			'squirrel:',
			'squirrel:abc',
			'squirrel:1.5',
			'squirrel:1:2',
			'squirrel: ', // `?party=squirrel:%20`: Number(' ') is 0, a tired squirrel nobody asked for
			'bear:1e1',
			'bear:0x5',
			'bear:+3',
			'Squirrel',
			'rabbit*0',
			'rabbit*',
			'rabbit*2.5',
			'rabbit*-1',
			'rabbit*2*3',
			'rabbit*3:5',
			`rabbit*${MAX_SEEDED_PARTY + 1}`,
			`rabbit*${MAX_SEEDED_PARTY},fox`
		]) {
			expect(parseParty(bad), bad).toBeNull();
		}
		expect(parseParty(null)).toBeNull();
	});
});

/** ARCHITECTURE § The authority seam: a throwaway game is in World 1, every game of its page. */
describe('authorityOptions', () => {
	const worldsOf = (search: string) => {
		const authority = new LocalAuthority(authorityOptions(readFlags(search)));
		const worlds: number[] = [];
		authority.subscribe((e: GameEvent) => {
			if (e.type === 'welcome') worlds.push(e.world);
		});
		authority.start();
		for (let i = 0; i < 4; i++) {
			authority.dispatch({ type: 'leave-game' });
			authority.dispatch({ type: 'new-game', speciesId: 'rabbit' });
		}
		return worlds;
	};

	it('starts every game on a throwaway page in World 1, New game after Quit to title too', () => {
		for (const search of ['?new', '?party=fox', '?zoo', '?tokens=40', '?shop', '?items=axe']) {
			expect(worldsOf(search), search).toEqual([1, 1, 1, 1, 1].map(() => FIRST_WORLD));
		}
	});

	it('leaves a page that saves to the random home world of the authority', () => {
		expect(authorityOptions(readFlags('')).homeWorld).toBeUndefined();
		expect(authorityOptions(readFlags('?debug&steps=20')).homeWorld).toBeUndefined();
	});

	it('hands the switches to the authority', () => {
		const options = authorityOptions(readFlags('?party=fox&tokens=40&shop&items=axe'));
		expect(options).toMatchObject({ tokens: 40, items: ['axe'] });
		expect(options.party).toHaveLength(1);
		expect(options.shop).toBeDefined();
	});

	it('reads ?hat= as a hat every wild animal wears, in a throwaway game, and only a hat', () => {
		const flags = readFlags('?hat=wizard-hat');
		expect(flags).toMatchObject({ hat: 'wizard-hat', throwaway: true });
		expect(authorityOptions(flags).wildHat).toBe('wizard-hat');
		for (const none of ['', '?hat', '?hat=tuxedo', '?hat=later-hat']) {
			expect(readFlags(none), none).toMatchObject({ hat: null, throwaway: false });
			expect(authorityOptions(readFlags(none)).wildHat).toBeUndefined();
		}
	});

	it('reads ?zoo=hats and ?zoo=<a hat>; any other value is the plain line-up', () => {
		expect(readFlags('?zoo=hats').zoo).toBe('hats');
		expect(readFlags('?zoo=crown').zoo).toBe('crown');
		expect(readFlags('?zoo=tired').zoo).toBe('tired');
		for (const plain of ['?zoo', '?zoo=tuxedo', '?zoo=junk']) {
			expect(readFlags(plain).zoo, plain).toBe('standing');
		}
	});
});
