import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';
import { deepFreeze } from './freeze.js';
import { ANIMALS, canFightIn } from '../src/animals/catalog.js';
import { REALMS, type AnimalInstance, type Realm } from '../src/animals/types.js';
import { startBattle } from '../src/battle/reducer.js';
import { bundled, bundles, isBundled, joinParty } from '../src/party/bundles.js';
import { MAX_NICKNAME_LENGTH, normalizeNickname } from '../src/party/names.js';
import {
	applyPartyIntent,
	leadIndex,
	leadRealmOf,
	leadRefusal,
	speciesLeadRefusal
} from '../src/party/reducer.js';
import type { PartyIntent, PartyRejection, PartyStep, PlayerActivity } from '../src/party/types.js';
import { Rng, hashInts } from '../src/rng.js';
import { turn } from './turn.js';

/**
 * Party management: the nickname cleaner, the bundles, and the party
 * reducer (choosing a lead, moving an animal or a bundle, naming). The cleaner is
 * fuzzed with strings built from the parts of Unicode that break naive name
 * handling (combining marks, compatibility letters that expand under NFKC,
 * Hangul jamo that compose, invisible "letters", emoji sequences, lone
 * surrogates, every kind of space); the reducer is swept over random parties.
 */

const chars = (s: string) => Array.from(s).length;

/**
 * The first few failures of a sweep and how many there were: a broken rule
 * fails every move of a party of 150, and printing them all can outlast the
 * test's bound ([[DEVELOPMENT]] § Testing ideology).
 */
function findings(bad: unknown[]): unknown[] {
	return bad.length > 20 ? [...bad.slice(0, 20), `…and ${bad.length - 20} more`] : bad;
}

// --- a fuzzer for typed names ------------------------------------------------

/** Code point ranges, each as likely as the next, so rare scripts get drawn. */
const RANGES: readonly (readonly [number, number])[] = [
	[0x20, 0x7e], // ASCII
	[0x20, 0x7e],
	[0x00, 0x1f], // control
	[0xa0, 0xff], // Latin-1: NBSP, acute accent, æ ø å, ß
	[0x100, 0x24f], // Latin extended: ŉ, Ǆ ǅ ǆ
	[0x2b0, 0x2ff], // modifier letters
	[0x300, 0x36f], // combining marks
	[0x370, 0x3ff], // Greek, with U+037A (a letter that NFKC turns into a space and a mark)
	[0x400, 0x4ff], // Cyrillic
	[0x591, 0x5f4], // Hebrew points and letters
	[0x600, 0x6ff], // Arabic
	[0xe00, 0xe7f], // Thai, with U+0E33 (a letter that NFKC splits into a mark and a letter)
	[0x1100, 0x11ff], // Hangul jamo, with the invisible fillers
	[0x1e00, 0x1eff], // Latin extended additional
	[0x2000, 0x206f], // spaces, zero-width joiners, dashes, quotes, bidi controls
	[0x2100, 0x214f], // letterlike symbols: ohm, angstrom
	[0x2460, 0x24ff], // circled numbers and letters
	[0x3000, 0x303f], // CJK punctuation, ideographic space
	[0x3130, 0x318f], // Hangul compatibility jamo, with the Hangul filler
	[0x4e00, 0x4e3f], // CJK ideographs
	[0xac00, 0xac3f], // Hangul syllables
	[0xd800, 0xdfff], // lone surrogates
	[0xfb00, 0xfb06], // ligatures: ﬁ ﬂ
	[0xfdf0, 0xfdfd], // Arabic ligatures that expand to whole phrases
	[0xfe00, 0xfe0f], // variation selectors
	[0xff00, 0xffef], // full-width forms, with the half-width Hangul filler
	[0x1d400, 0x1d7ff], // mathematical letters
	[0x1f300, 0x1faff], // emoji, skin tones
	[0xe0000, 0xe007f] // tags
];

function randomText(rng: Rng): string {
	const length = rng.int(0, 40);
	let text = '';
	for (let i = 0; i < length; i++) {
		const [lo, hi] = rng.pick(RANGES);
		text += String.fromCodePoint(rng.int(lo, hi));
	}
	return text;
}

/** Strings a kid actually types: letters, digits, single spaces inside. */
function plainName(rng: Rng): string {
	const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZæøåÆØÅéü0123456789';
	const length = rng.int(1, MAX_NICKNAME_LENGTH);
	let name = '';
	for (let i = 0; i < length; i++) {
		const space = i > 0 && i < length - 1 && name.at(-1) !== ' ' && rng.next() < 0.15;
		name += space ? ' ' : alphabet[rng.int(0, alphabet.length - 1)];
	}
	return name;
}

const FUZZ = 6000;
const fuzzed = Array.from({ length: FUZZ }, (_, i) => randomText(new Rng(hashInts(0x5eed, i))));

/**
 * Whether a mark belongs on the letter under it: the test's own statement of
 * the rule, over more scripts than the cleaner lists. Latin, Greek and
 * Cyrillic letters take only the listed accents.
 */
const TEST_SCRIPTS = [
	'Arabic',
	'Armenian',
	'Balinese',
	'Bengali',
	'Buginese',
	'Cham',
	'Cyrillic',
	'Devanagari',
	'Ethiopic',
	'Georgian',
	'Greek',
	'Gujarati',
	'Gurmukhi',
	'Hangul',
	'Hebrew',
	'Hiragana',
	'Javanese',
	'Kannada',
	'Katakana',
	'Kharoshthi',
	'Khmer',
	'Lao',
	'Latin',
	'Malayalam',
	'Mongolian',
	'Myanmar',
	'Oriya',
	'Sinhala',
	'Sundanese',
	'Syriac',
	'Tamil',
	'Telugu',
	'Thaana',
	'Thai',
	'Tibetan',
	'Vai'
].map((script) => new RegExp(`\\p{Script_Extensions=${script}}`, 'u'));
const GENERIC_LATIN_ACCENT = /[\u0300-\u0304\u0306-\u030C\u0323\u0327\u0328]/u;
function sharesScript(mark: string, letter: string): boolean {
	if (/[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]/u.test(letter)) {
		return GENERIC_LATIN_ACCENT.test(mark);
	}
	if (/\p{Script=Inherited}/u.test(mark)) {
		const arabicVowel = /[\u064B-\u065F\u0670]/u.test(mark);
		const kanaVoicing = /[\u3099\u309A]/u.test(mark);
		return (
			(arabicVowel && /\p{Script_Extensions=Arabic}/u.test(letter)) ||
			(kanaVoicing && /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(letter))
		);
	}
	return TEST_SCRIPTS.some((script) => script.test(mark) && script.test(letter));
}

/** Every promise a cleaned name makes, as the list of the ones it breaks. */
function problems(name: string): string[] {
	const found: string[] = [];
	if (normalizeNickname(name) !== name) found.push('cleaning it again changes it');
	if (chars(name) < 1) found.push('empty');
	if (chars(name) > MAX_NICKNAME_LENGTH) found.push('too long');
	if (name !== name.trim()) found.push('space at an end');
	if (name.includes('  ')) found.push('two spaces in a row');
	if (name !== name.normalize('NFKC')) found.push('not NFKC');
	if (!/[\p{L}\p{Nd}]/u.test(name)) found.push('no letter or digit');
	let letter = ''; // the letter the next marks sit on
	let marks = 0;
	for (const c of name) {
		const code = `U+${c.codePointAt(0)!.toString(16).toUpperCase()}`;
		if (/\p{Default_Ignorable_Code_Point}/u.test(c)) found.push(`holds ${code}`);
		if (/\p{M}/u.test(c)) {
			if (!letter || marks >= 4) found.push(`a mark on no letter, or a fifth on one: ${code}`);
			else if (!sharesScript(c, letter))
				found.push(`a mark that does not belong on ${letter}: ${code}`);
			marks++;
			continue;
		}
		letter = /\p{L}/u.test(c) ? c : '';
		marks = 0;
		if (!/[\p{L}\p{Nd} '.-]/u.test(c)) found.push(`holds ${code}`);
	}
	return found;
}

/** Names in alphabets that put marks on letters, as a kid would type them. */
const SYLLABLES = [
	'र\u093E', // रा
	'म\u093F', // मि
	'क\u0941', // कु
	'स\u094D', // स् (a virama)
	'ש\u05B8\u05C1', // שָׁ
	'ל',
	'ו\u05B9', // וֹ
	'n\u0308', // n̈: no single letter for it
	'ø',
	'ก\u0E34', // กิ
	'ñ',
	'ж'
];

function markedName(rng: Rng): string {
	let name = '';
	while (true) {
		const next = name + rng.pick(SYLLABLES);
		if (Array.from(next).length > MAX_NICKNAME_LENGTH) return name;
		name = next;
		if (rng.next() < 0.2) return name;
	}
}

describe('normalizeNickname', () => {
	it('returns a clean name or no name, for any text at all', () => {
		let named = 0;
		// Collected and asserted once: an `expect` per string cost more than the cleaner.
		const dirty: { raw: string; name: string; problems: string[] }[] = [];
		for (const raw of fuzzed) {
			const name = normalizeNickname(raw);
			if (name === undefined) continue;
			named++;
			const found = problems(name);
			if (found.length > 0) dirty.push({ raw, name, problems: found });
		}
		expect(dirty).toEqual([]);
		// The fuzzer must reach both sides, or the sweep proves little.
		expect(named).toBeGreaterThan(FUZZ / 3);
		expect(named).toBeLessThan(FUZZ);
		// Up to 2 s alone (6,000 hostile strings, cleaned until a pass changes nothing);
		// over vitest's 5 s default when other agents' browsers load the machine.
		// 0.6 s alone at a load average of 10 and 3.0 s in the whole suite at 29 (2026-09-28), which
		// scales to 16 s at 150.
	}, 60_000);

	it('is idempotent', () => {
		const moved: { raw: string; once: string; twice: string | undefined }[] = [];
		for (const raw of fuzzed) {
			const once = normalizeNickname(raw);
			if (once === undefined) continue;
			const twice = normalizeNickname(once);
			if (twice !== once) moved.push({ raw, once, twice });
		}
		expect(moved).toEqual([]);
		// About 1 s alone (12,000 cleanings); over 5 s under a heavy load.
	}, 30_000);

	it('keeps a name a kid typed exactly as typed', () => {
		for (let i = 0; i < 2000; i++) {
			const name = plainName(new Rng(hashInts(0xa11ce, i)));
			expect(normalizeNickname(name)).toBe(name);
		}
	});

	it('drops every mark that decorates a letter rather than spells it', () => {
		// Named, not derived from the rule: underline and overline, the strike-through
		// overlays, arrows and an x below, enclosing circles and a keycap, Vedic and
		// half marks, the deletion mark. Text generators stack these on letters.
		const decorations = [
			0x0305, 0x0332, 0x0333, 0x0334, 0x0335, 0x0336, 0x0337, 0x0338, 0x0353, 0x0354, 0x0355,
			0x0356, 0x0362, 0x0489, 0x1cd4, 0x1ce2, 0x1dfb, 0x20d0, 0x20d2, 0x20dd, 0x20e0, 0x20e3,
			0x20f0, 0xfe20, 0xfe2f
		];
		// On letters of seven scripts: Unicode ties some decorations to a script
		// (the overline to kana), and a decoration is one on every letter.
		const letters = [0x0050, 0x0436, 0x0915, 0x30ab, 0x0628, 0x05e9, 0x0e01];
		for (const cp of decorations) {
			for (const letter of letters) {
				const l = String.fromCodePoint(letter);
				const raw = `${l}${String.fromCodePoint(cp)}${l}`;
				expect({ cp: cp.toString(16), name: normalizeNickname(raw) }).toEqual({
					cp: cp.toString(16),
					name: l + l
				});
			}
		}
	});

	it('keeps the accent marks an alphabet puts on its letters', () => {
		for (let i = 0; i < 2000; i++) {
			const name = markedName(new Rng(hashInts(0xacce, i))).normalize('NFKC');
			if (name === '') continue;
			expect({ name, clean: normalizeNickname(name) }).toEqual({ name, clean: name });
		}
	});

	it('cleans the things kids and keyboards actually do', () => {
		const cases: [unknown, string | undefined][] = [
			['  Pip  ', 'Pip'],
			['Mr   Fluff', 'Mr Fluff'],
			['Mr\tFluff\n', 'Mr Fluff'],
			['Søren', 'Søren'],
			['Æble', 'Æble'],
			['e\u0301clair', '\u00E9clair'],
			['\u{1D4DF}\u{1D4F2}\u{1D4F9}', 'Pip'], // mathematical script letters
			['\uFF30\uFF29\uFF30', 'PIP'], // full-width letters
			['Pip\u{1F600}', 'Pip'],
			['\u{1F600}\u{1F43F}\uFE0F', undefined],
			['\u{1F468}\u200D\u{1F469}\u200D\u{1F467}', undefined], // a family emoji
			['Pip\u2019s', "Pip's"],
			['Ann\u2013Marie', 'Ann-Marie'],
			['R2-D2', 'R2-D2'],
			['Pip\u200BPop', 'PipPop'], // zero-width space
			['\u3164', undefined], // Hangul filler: a "letter" that draws as nothing
			['\u3164Pip', 'Pip'],
			['\u115F\u1160', undefined],
			['\u0301\u0301', undefined],
			['\u1100\u{1F600}\u1161', '\uAC00'], // jamo that meet once the emoji goes
			['र\u093Eम', 'र\u093Eम'], // राम: the vowel sign stays on its letter
			['ש\u05B8\u05C1ל\u05D5\u05B9ם', 'ש\u05B8\u05C1ל\u05D5\u05B9ם'], // שָׁלוֹם
			['n\u0308', 'n\u0308'], // no single letter for n with two dots: the mark stays
			['x\u0301\u0302\u0303\u0304\u0306', 'x\u0301\u0302\u0303\u0304'], // four marks a letter, not a tower
			['\u1000\u103B\u1031\u102C\u103A', '\u1000\u103B\u1031\u102C\u103A'], // Burmese Kyaw: four marks on one letter
			[
				'\u05D9\u05B4\u05E9\u05B8\u05BC\u05C2\u05E9\u05DB\u05B8\u05E8',
				'\u05D9\u05B4\u05E9\u05B8\u05BC\u05C2\u05E9\u05DB\u05B8\u05E8'
			], // Issachar: vowel, dagesh and sin dot
			['\u091C\u093C\u093F\u0902\u0926\u093E', '\u091C\u093C\u093F\u0902\u0926\u093E'], // Hindi zinda: nukta, vowel sign, anusvara
			['\u1789\u17C9\u17B6\u17C6', '\u1789\u17C9\u17B6\u17C6'], // Khmer
			['Pip\u20E0', 'Pip'], // an enclosing "no" sign over the p is a symbol
			['P\u0336i\u0336p\u0336', 'Pip'], // strike-through
			['x\u0489', 'x'], // an enclosing Cyrillic sign
			[
				'\u0645\u064F\u062D\u064E\u0645\u064E\u0651\u062F',
				'\u0645\u064F\u062D\u064E\u0645\u064E\u0651\u062F'
			], // Arabic vowel marks stay on Arabic letters
			['\u0416\u0483', '\u0416'], // Latin, Greek and Cyrillic letters take only the listed accents
			['\u304B\u3099', '\u304C'], // a voicing mark joins its kana
			['n\u0305', 'n'], // an overline, which Unicode also counts as Latin
			['\u0915\u05B8', '\u0915'], // a Hebrew vowel on a Hindi letter
			['\u0301abc', 'abc'], // a mark on nothing
			['1\u0301 2', '1 2'], // a mark on a digit
			['a'.repeat(11) + 'x\u0301', 'a'.repeat(11)], // never cut between a letter and its mark
			['', undefined],
			['     ', undefined],
			['---', undefined],
			['. . .', undefined],
			['Sir Fluffington the Third', 'Sir Fluffing'],
			['abcdefghijk lmn', 'abcdefghijk'],
			['Pip'.repeat(400), 'PipPipPipPip'],
			[7, undefined],
			[undefined, undefined],
			[null, undefined]
		];
		for (const [raw, expected] of cases) {
			expect({ raw, name: normalizeNickname(raw) }).toEqual({ raw, name: expected });
		}
	});
});

// --- the reducer -------------------------------------------------------------

/**
 * A random party in bundles: `size` animals of up to `kinds` species (so
 * most bundles hold several), a quarter of them tired, some named.
 */
function randomParty(rng: Rng, size = rng.int(1, 12), kinds = rng.int(1, 4)): AnimalInstance[] {
	const species = Array.from({ length: kinds }, () => rng.pick(ANIMALS));
	const animals = Array.from({ length: size }, (_, i) => {
		const spec = rng.pick(species);
		const animal: AnimalInstance = {
			id: `${spec.id}-${i}`,
			speciesId: spec.id,
			hp: rng.next() < 0.25 ? 0 : rng.int(1, spec.maxHp)
		};
		const nickname = rng.next() < 0.4 ? normalizeNickname(plainName(rng)) : undefined;
		if (nickname !== undefined) animal.nickname = nickname;
		return animal;
	});
	return bundled(animals);
}

const PARTIES = Array.from({ length: 200 }, (_, i) => deepFreeze(randomParty(new Rng(i + 1))));
/** Parties no cap would have allowed: 60 to 150 animals of up to every species. */
const BIG = Array.from({ length: 12 }, (_, i) => {
	const rng = new Rng(hashInts(0xb16, i));
	return deepFreeze(randomParty(rng, rng.int(60, 150), rng.int(1, ANIMALS.length)));
});

/**
 * Where choosing an animal of the species on land makes it go first, read off
 * the catalog: on land; in the water too when it also swims, since the top of
 * the party leads in both; in the water alone for a sea animal.
 */
function leadsFrom(speciesId: string): Realm[] {
	if (!canFightIn(speciesId, 'land')) return ['water'];
	return canFightIn(speciesId, 'water') ? ['land', 'water'] : ['land'];
}

/** Refused: the very same party back, and one `rejected` event naming what it was about. */
function expectRejected(
	party: readonly AnimalInstance[],
	step: PartyStep,
	reason: PartyRejection,
	about: { animalId?: string; speciesId?: string } = {}
): void {
	expect(step.party).toBe(party);
	expect(step.events).toStrictEqual([{ type: 'rejected', reason, ...about }]);
}

function byId(party: readonly AnimalInstance[]): Map<string, AnimalInstance> {
	return new Map(party.map((a) => [a.id, a]));
}

const ids = (party: readonly AnimalInstance[]) => party.map((a) => a.id);

/** The party's ids with one left out: what must keep its order when that one moves. */
function othersInOrder(party: readonly AnimalInstance[], left: string): string[] {
	return ids(party).filter((id) => id !== left);
}

/** An accepted edit that moves animals: the same animals, nothing about them changed, none shared. */
function expectSameAnimals(before: readonly AnimalInstance[], after: readonly AnimalInstance[]) {
	expect(animalProblems(before, after)).toEqual([]);
}

/** What `expectSameAnimals` checks, as a list of what went wrong, for a hot loop to collect. */
function animalProblems(before: readonly AnimalInstance[], after: readonly AnimalInstance[]) {
	return sameAnimals(before)(after);
}

/**
 * `animalProblems` for many edits of one party: the party is read once, and
 * each edit checked against that, so a sweep over every move of a party of
 * 150 does not write every animal out twice a move.
 */
function sameAnimals(
	before: readonly AnimalInstance[]
): (after: readonly AnimalInstance[]) => string[] {
	const was = new Map(before.map((a) => [a.id, { animal: a, text: JSON.stringify(a) }]));
	return (after) => {
		if (after.length !== before.length) return [`${before.length} animals became ${after.length}`];
		const bad: string[] = [];
		for (const animal of after) {
			const old = was.get(animal.id);
			if (old?.animal === animal) bad.push(`${animal.id} is shared`);
			else if (old?.text !== JSON.stringify(animal)) bad.push(`${animal.id} changed`);
		}
		return bad;
	};
}

/** Whether a step is exactly this one event, the party untouched when it is a refusal. */
function isStep(
	party: readonly AnimalInstance[],
	step: PartyStep,
	event: PartyStep['events'][number]
): boolean {
	const same = JSON.stringify(step.events) === JSON.stringify([event]);
	return event.type === 'rejected' ? same && step.party === party : same;
}

describe('bundles', () => {
	/** Animals of one to five species in any order, not in bundles. */
	function mixed(rng: Rng): AnimalInstance[] {
		const species = Array.from({ length: rng.int(1, 5) }, () => rng.pick(ANIMALS).id);
		return Array.from({ length: rng.int(0, 14) }, (_, i) => ({
			id: `a${i}`,
			speciesId: rng.pick(species),
			hp: rng.int(0, 10)
		}));
	}
	const kinds = (party: readonly AnimalInstance[]) => [...new Set(party.map((a) => a.speciesId))];

	it('gathers each species behind its first animal, keeping every animal, who leads in every realm, and every order it can', () => {
		let reordered = 0;
		let leadKept = 0;
		for (let seed = 1; seed <= 400; seed++) {
			const party = deepFreeze(mixed(new Rng(hashInts(0xb0b, seed))));
			const out = bundled(party);
			expect(isBundled(out)).toBe(true);
			expect([...ids(out)].sort()).toEqual([...ids(party)].sort());
			// The same animal leads on land, on the water and in the air.
			const leads = (p: readonly AnimalInstance[]) =>
				REALMS.map((realm) => p.find((a) => a.hp > 0 && canFightIn(a.speciesId, realm)));
			expect(leads(out)).toEqual(leads(party));
			// The bundles stand in the order their species first did, each in the party's order;
			// but when that order would put a standing animal in front of a lead, the leads'
			// bundles go first, in the order the leads stood.
			const gathered = kinds(party).flatMap((k) => party.filter((a) => a.speciesId === k));
			const moves = leads(gathered).some((lead, i) => lead !== leads(party)[i]);
			if (moves) leadKept++;
			const leading = [
				...new Set(
					leads(party)
						.filter((a) => a !== undefined)
						.sort((a, b) => party.indexOf(a) - party.indexOf(b))
						.map((a) => a.speciesId)
				)
			];
			const order = moves
				? [...leading, ...kinds(party).filter((k) => !leading.includes(k))]
				: kinds(party);
			expect(kinds(out)).toEqual(order);
			for (const species of kinds(party)) {
				const of = (p: readonly AnimalInstance[]) => ids(p.filter((a) => a.speciesId === species));
				expect(of(out)).toEqual(of(party));
			}
			// A party in bundles is left as it is, and only such a party is.
			expect(ids(bundled(out))).toEqual(ids(out));
			expect(isBundled(party)).toBe(ids(out).join() === ids(party).join());
			if (!isBundled(party)) reordered++;
			// Each bundle names its animals' slots, in order.
			for (const bundle of bundles(party)) {
				expect(bundle.slots.map((slot) => party[slot])).toEqual(bundle.animals);
				expect(bundle.animals.every((a) => a.speciesId === bundle.speciesId)).toBe(true);
			}
			expect(bundles(out).flatMap((b) => b.animals)).toEqual(out);
		}
		expect(reordered).toBeGreaterThan(100);
		expect(leadKept).toBeGreaterThan(10);
	});

	it('a fox leads nobody it did not lead: behind a tired fox and a crab, the squirrel still leads on land', () => {
		const party = deepFreeze([
			{ id: 'a0', speciesId: 'fox', hp: 0 },
			{ id: 'a1', speciesId: 'crab', hp: 10 },
			{ id: 'a2', speciesId: 'squirrel', hp: 10 },
			{ id: 'a3', speciesId: 'fox', hp: 10 }
		]);
		const out = bundled(party);
		expect(out[leadIndex(out, 'land')]!.speciesId).toBe('squirrel');
		expect(out[leadIndex(out, 'water')]!.speciesId).toBe('crab');
	});

	it('a caught animal joins the end of its bundle, or starts a bundle at the end', () => {
		for (const party of [...PARTIES, ...BIG]) {
			const rng = new Rng(party.length * 31 + party[0]!.hp);
			const spec = rng.pick(ANIMALS);
			const caught: AnimalInstance = {
				id: 'caught',
				speciesId: spec.id,
				hp: rng.int(1, spec.maxHp)
			};
			const next = joinParty(party, caught);
			expect(isBundled(next)).toBe(true);
			expect(othersInOrder(next, 'caught')).toEqual(ids(party));
			const kin = party.map((a) => a.speciesId).lastIndexOf(spec.id);
			expect(next.findIndex((a) => a.id === 'caught')).toBe(kin < 0 ? party.length : kin + 1);
			expect(next.find((a) => a.id === 'caught')).toStrictEqual(caught);
			expectSameAnimals([...party, caught], next);
		}
	});

	it('has no cap: every catch joins, however many there are', () => {
		const rng = new Rng(0xca7c4);
		let party: AnimalInstance[] = [{ id: 'starter', speciesId: 'squirrel', hp: 20 }];
		for (let i = 0; i < 300; i++) {
			const spec = rng.pick(ANIMALS);
			party = joinParty(party, { id: `c${i}`, speciesId: spec.id, hp: spec.maxHp });
		}
		expect(party).toHaveLength(301);
		expect(isBundled(party)).toBe(true);
		expect(party[0]!.id).toBe('starter');
	});
});

describe('applyPartyIntent: select-lead', () => {
	it('puts a standing animal first, and its bundle with it; refuses a tired one and the lead', () => {
		let chosen = 0;
		let sea = 0;
		let both = 0;
		for (const party of PARTIES) {
			for (const [from, animal] of party.entries()) {
				const step = applyPartyIntent(
					party,
					{ type: 'select-lead', animalId: animal.id },
					'explore'
				);
				// On land a sea animal goes first in the water: it is the one that swims at a fishing
				// hole. One that walks and swims goes first in both, so it leads only when it leads both.
				const where = leadsFrom(animal.speciesId);
				if (animal.hp === 0) {
					expectRejected(party, step, 'tired', { animalId: animal.id });
					continue;
				}
				if (where.every((r) => leadIndex(party, r) === from)) {
					expectRejected(party, step, 'already-lead', { animalId: animal.id });
					continue;
				}
				chosen++;
				if (!where.includes('land')) sea++;
				if (where.length === 2 && leadIndex(party, 'land') === from) both++;
				expect(step.events).toEqual([{ type: 'lead-selected', animalId: animal.id, from }]);
				for (const r of where) expect(leadIndex(step.party, r)).toBe(0);
				// It, the rest of its kind in their order, then the other bundles in theirs.
				const kin = party.filter((a) => a.speciesId === animal.speciesId && a !== animal);
				const rest = party.filter((a) => a.speciesId !== animal.speciesId);
				expect(ids(step.party)).toEqual([animal.id, ...ids(kin), ...ids(rest)]);
				expect(isBundled(step.party)).toBe(true);
				expectSameAnimals(party, step.party);
			}
		}
		expect(chosen).toBeGreaterThan(100);
		expect(sea).toBeGreaterThan(20);
		expect(both).toBeGreaterThan(0);
	});

	it('the chosen lead is the animal that steps into the next battle', () => {
		const wild: AnimalInstance = { id: 'wild', speciesId: 'rabbit', hp: 22 };
		for (const party of PARTIES) {
			for (const animal of party.filter((a) => a.hp > 0 && canFightIn(a.speciesId, 'land'))) {
				const step = applyPartyIntent(
					party,
					{ type: 'select-lead', animalId: animal.id },
					'explore'
				);
				const battle = startBattle(step.party, wild);
				expect(battle.party[battle.active]!.id).toBe(animal.id);
			}
		}
	});

	it('on land a sea animal chosen fights the next battle in the water, and the lead on land stays', () => {
		// A fishing hole is fished from its bank: its battle is in the water, so a kid on land
		// chooses who swims for them there (and the druid's tip, read on land, can be followed).
		const wild: AnimalInstance = { id: 'wild', speciesId: 'polar-cod', hp: 46 };
		let chosen = 0;
		for (const party of PARTIES) {
			const onLand = party[leadIndex(party, 'land')];
			for (const animal of party.filter((a) => a.hp > 0 && !canFightIn(a.speciesId, 'land'))) {
				const step = applyPartyIntent(
					party,
					{ type: 'select-lead', animalId: animal.id },
					'explore',
					'land'
				);
				if (step.events[0]?.type !== 'lead-selected') continue;
				chosen++;
				const battle = startBattle(step.party, wild, { realm: 'water' });
				expect(battle.party[battle.active]!.id).toBe(animal.id);
				expect(step.party[leadIndex(step.party, 'land')]?.id).toBe(onLand?.id);
			}
		}
		expect(chosen).toBeGreaterThan(20);
	});

	it('on land an animal that walks and swims, behind a sea animal, goes first in both', () => {
		// The druid's tip "Make Otter your active animal on the water" names the otter, the biggest
		// swimmer, while a crab chosen on land swims first and the otter leads on land.
		const party: AnimalInstance[] = [
			{ id: 'crab', speciesId: 'crab', hp: 20 },
			{ id: 'otter', speciesId: 'otter', hp: 32 },
			{ id: 'fox', speciesId: 'fox', hp: 30 }
		];
		const step = applyPartyIntent(party, { type: 'select-lead', animalId: 'otter' }, 'explore');
		expect(step.events).toEqual([{ type: 'lead-selected', animalId: 'otter', from: 1 }]);
		expect(ids(step.party)).toEqual(['otter', 'crab', 'fox']);
		const card = applyPartyIntent(party, { type: 'lead-species', speciesId: 'otter' }, 'explore');
		expect(card).toEqual(step);
		// Now it leads in both: choosing it again changes nothing.
		const again = applyPartyIntent(
			step.party,
			{ type: 'select-lead', animalId: 'otter' },
			'explore'
		);
		expectRejected(step.party, again, 'already-lead', { animalId: 'otter' });
		expect(leadRefusal(party, 'otter')).toBeNull();
		expect(speciesLeadRefusal(party, 'otter')).toBeNull();
		expect(leadRefusal(step.party, 'otter')).toBe('already-lead');
		// Out on the water only the water counts: behind a land animal, it leads there already.
		const swimming = [party[2]!, party[1]!, party[0]!];
		expect(leadRefusal(swimming, 'otter', 'water')).toBe('already-lead');
	});

	it('leadRealmOf: where it can fight, else on land a swimmer in the water, else nowhere', () => {
		for (const spec of ANIMALS) {
			for (const realm of REALMS) {
				const where = leadRealmOf(spec.id, realm);
				if (canFightIn(spec.id, realm)) expect(where).toBe(realm);
				else if (realm === 'land') expect(where).toBe('water');
				else expect(where).toBeNull();
			}
		}
	});

	it('refuses an animal that is not in the party', () => {
		const party = PARTIES[0]!;
		for (const animalId of ['nobody', '', 3, null, undefined]) {
			const intent = { type: 'select-lead', animalId } as unknown as PartyIntent;
			expectRejected(party, applyPartyIntent(party, intent, 'explore'), 'unknown-animal');
		}
	});

	it('out on the water, only an animal that swims goes first, and it is the one that fights there', () => {
		const swims = (a: AnimalInstance) => ANIMALS.find((s) => s.id === a.speciesId)!.realms;
		const wild: AnimalInstance = { id: 'wild', speciesId: 'otter', hp: 32 };
		let chosen = 0;
		let cannot = 0;
		for (const party of PARTIES) {
			for (const [from, animal] of party.entries()) {
				const step = applyPartyIntent(
					party,
					{ type: 'select-lead', animalId: animal.id },
					'explore',
					'water'
				);
				if (!swims(animal).includes('water')) {
					cannot++;
					expectRejected(party, step, 'cannot-fight-here', { animalId: animal.id });
					continue;
				}
				if (animal.hp === 0) {
					expectRejected(party, step, 'tired', { animalId: animal.id });
					continue;
				}
				if (leadIndex(party, 'water') === from) {
					expectRejected(party, step, 'already-lead', { animalId: animal.id });
					continue;
				}
				chosen++;
				expect(step.events).toEqual([{ type: 'lead-selected', animalId: animal.id, from }]);
				expect(leadIndex(step.party, 'water')).toBe(0);
				const battle = startBattle(step.party, wild, { realm: 'water' });
				expect(battle.party[battle.active]!.id).toBe(animal.id);
			}
		}
		expect(chosen).toBeGreaterThan(20);
		expect(cannot).toBeGreaterThan(100);
	});
});

describe('applyPartyIntent: lead-species', () => {
	it("leads with the bundle's first animal standing; refuses a bundle of tired ones, and the lead's own", () => {
		const seen = new Set<string>();
		for (const party of PARTIES) {
			for (const bundle of bundles(party)) {
				const { speciesId } = bundle;
				// On land a sea animal's card goes first in the water; one that walks and swims, in both.
				const where = leadsFrom(speciesId);
				const sea = !where.includes('land');
				const leads = where.every((r) => party[leadIndex(party, r)]?.speciesId === speciesId);
				const lead = party[leadIndex(party, where[0]!)];
				const step = applyPartyIntent(party, { type: 'lead-species', speciesId }, 'explore');
				const standing = bundle.animals.find((a) => a.hp > 0);
				if (sea && standing && !leads) seen.add('sea');
				if (leads && lead) {
					expectRejected(party, step, 'already-lead', { animalId: lead.id, speciesId });
					seen.add('already');
				} else if (!standing) {
					expectRejected(party, step, 'tired', { speciesId });
					seen.add('tired');
				} else {
					// Exactly what choosing that animal would do.
					const chosen = applyPartyIntent(
						party,
						{ type: 'select-lead', animalId: standing.id },
						'explore'
					);
					expect(step).toEqual(chosen);
					for (const r of where) expect(step.party[leadIndex(step.party, r)]!.id).toBe(standing.id);
					seen.add('led');
				}
			}
		}
		expect([...seen].sort()).toEqual(['already', 'led', 'sea', 'tired']);
	});

	it('out on the water, leads only with a species that swims, as choosing its animal would', () => {
		const seen = new Set<string>();
		for (const party of PARTIES) {
			const lead = party[leadIndex(party, 'water')];
			for (const bundle of bundles(party)) {
				const { speciesId } = bundle;
				const step = applyPartyIntent(
					party,
					{ type: 'lead-species', speciesId },
					'explore',
					'water'
				);
				const standing = bundle.animals.find((a) => a.hp > 0);
				if (!ANIMALS.find((a) => a.id === speciesId)!.realms.includes('water')) {
					expectRejected(party, step, 'cannot-fight-here', { speciesId });
					seen.add('cannot');
				} else if (lead?.speciesId === speciesId) {
					expectRejected(party, step, 'already-lead', { animalId: lead.id, speciesId });
					seen.add('already');
				} else if (!standing) {
					expectRejected(party, step, 'tired', { speciesId });
					seen.add('tired');
				} else {
					const chosen = applyPartyIntent(
						party,
						{ type: 'select-lead', animalId: standing.id },
						'explore',
						'water'
					);
					expect(step).toEqual(chosen);
					expect(step.party[leadIndex(step.party, 'water')]!.id).toBe(standing.id);
					seen.add('led');
				}
			}
		}
		expect([...seen].sort()).toEqual(['already', 'cannot', 'led', 'tired']);
	});

	it('refuses a species that is not in the party, and anything that is not a species', () => {
		for (const party of PARTIES.slice(0, 40)) {
			const absent = ANIMALS.map((a) => a.id).filter(
				(id) => !party.some((a) => a.speciesId === id)
			);
			for (const speciesId of [...absent, 'dragon', '', 3, null, undefined]) {
				const intent = { type: 'lead-species', speciesId } as unknown as PartyIntent;
				expectRejected(party, applyPartyIntent(party, intent, 'explore'), 'unknown-species');
			}
		}
	});
});

describe('leadRefusal and speciesLeadRefusal', () => {
	/** What the reducer says to `intent`: the reason it refuses, or null when it takes it. */
	const said = (party: readonly AnimalInstance[], intent: PartyIntent, realm: 'land' | 'water') => {
		const [event] = applyPartyIntent(party, intent, 'explore', realm).events;
		return event?.type === 'rejected' ? event.reason : null;
	};

	it('say what select-lead and lead-species say, for every animal and card, on land and on the water', () => {
		const bad: unknown[] = [];
		let refused = 0;
		for (const party of PARTIES) {
			for (const realm of ['land', 'water'] as const) {
				for (const animal of party) {
					const why = leadRefusal(party, animal.id, realm);
					const reducer = said(party, { type: 'select-lead', animalId: animal.id }, realm);
					if (why !== reducer) bad.push({ animal: animal.id, realm, why, reducer });
					if (why) refused++;
				}
				for (const { speciesId } of bundles(bundled(party))) {
					const why = speciesLeadRefusal(party, speciesId, realm);
					const reducer = said(party, { type: 'lead-species', speciesId }, realm);
					if (why !== reducer) bad.push({ speciesId, realm, why, reducer });
				}
			}
		}
		expect(findings(bad)).toEqual([]);
		expect(refused).toBeGreaterThan(100);
	});

	it('refuse nothing about an animal or a species not in the party: the reducer calls that unknown', () => {
		const party = PARTIES[0]!;
		expect(leadRefusal(party, 'nobody')).toBeNull();
		const absent = ANIMALS.find((a) => !party.some((p) => p.speciesId === a.id))!;
		expect(speciesLeadRefusal(party, absent.id)).toBeNull();
	});
});

describe('applyPartyIntent: reorder', () => {
	it('moves one animal to the slot asked for within its bundle, and keeps everyone else in order', () => {
		const bad: unknown[] = [];
		let moves = 0;
		for (const party of PARTIES) {
			const bundleOf = new Map(bundles(party).map((b) => [b.speciesId, b]));
			const problems = sameAnimals(party);
			for (const [from, animal] of party.entries()) {
				const slots = bundleOf.get(animal.speciesId)!.slots;
				const animalId = animal.id;
				for (let to = 0; to < party.length; to++) {
					const step = applyPartyIntent(party, { type: 'reorder', animalId, to }, 'explore');
					const refusal = !slots.includes(to)
						? 'no-such-slot'
						: to === from
							? 'already-there'
							: null;
					if (refusal) {
						const event = { type: 'rejected', reason: refusal, animalId } as const;
						if (!isStep(party, step, event)) bad.push({ animalId, to, events: step.events });
						continue;
					}
					moves++;
					const order = othersInOrder(party, animalId);
					order.splice(to, 0, animalId);
					if (
						!isStep(party, step, { type: 'reordered', animalId, from, to }) ||
						ids(step.party).join() !== order.join() ||
						!isBundled(step.party)
					) {
						bad.push({ animalId, to, got: ids(step.party), events: step.events });
					}
					bad.push(...problems(step.party));
				}
			}
		}
		expect(findings(bad)).toEqual([]);
		expect(moves).toBeGreaterThan(500);
	});

	it('refuses a slot off either end, a slot that is not a whole number, and an unknown animal', () => {
		for (const party of PARTIES.slice(0, 40)) {
			const id = party[0]!.id;
			for (const to of [-1, party.length, party.length + 5, 0.5, NaN, Infinity, '1', null]) {
				const intent = { type: 'reorder', animalId: id, to } as unknown as PartyIntent;
				const step = applyPartyIntent(party, intent, 'explore');
				expectRejected(party, step, 'no-such-slot', { animalId: id });
			}
			for (const animalId of ['nobody', '', 3, null, undefined]) {
				const intent = { type: 'reorder', animalId, to: 0 } as unknown as PartyIntent;
				expectRejected(party, applyPartyIntent(party, intent, 'explore'), 'unknown-animal');
			}
		}
	});

	it('whoever is first and standing after a move steps into the next battle', () => {
		const wild: AnimalInstance = { id: 'wild', speciesId: 'rabbit', hp: 22 };
		for (const party of PARTIES) {
			for (const bundle of bundles(party)) {
				for (const animal of bundle.animals) {
					const intent: PartyIntent = {
						type: 'reorder',
						animalId: animal.id,
						to: bundle.slots[0]!
					};
					const next = applyPartyIntent(party, intent, 'explore').party;
					if (leadIndex(next) < 0) continue;
					const battle = startBattle(next, wild);
					expect(battle.active).toBe(leadIndex(next));
				}
			}
		}
	});
});

describe('applyPartyIntent: move-species', () => {
	it('moves a whole bundle to the place asked for, every bundle keeping its own order', () => {
		const bad: unknown[] = [];
		let moves = 0;
		for (const party of [...PARTIES, ...BIG]) {
			const list = bundles(party);
			const problems = sameAnimals(party);
			for (const [from, bundle] of list.entries()) {
				const { speciesId } = bundle;
				for (let to = 0; to < list.length; to++) {
					const step = applyPartyIntent(party, { type: 'move-species', speciesId, to }, 'explore');
					if (to === from) {
						const event = { type: 'rejected', reason: 'already-there', speciesId } as const;
						if (!isStep(party, step, event)) bad.push({ speciesId, to, events: step.events });
						continue;
					}
					moves++;
					const order = list.filter((b) => b !== bundle);
					order.splice(to, 0, bundle);
					if (
						!isStep(party, step, { type: 'species-moved', speciesId, from, to }) ||
						ids(step.party).join() !== order.flatMap((b) => ids(b.animals)).join() ||
						!isBundled(step.party)
					) {
						bad.push({ speciesId, to, got: ids(step.party), events: step.events });
					}
					bad.push(...problems(step.party));
				}
			}
		}
		expect(findings(bad)).toEqual([]);
		expect(moves).toBeGreaterThan(300);
		// A big party holds up to one kind per species, and every kind moves to every place: the
		// sweep grows with the catalog's square. With #89's 41 animals it took 3.8 s at a load
		// average of 100 and 7 s at 120, past vitest's 5 s default; reading each party once for
		// all its moves (`sameAnimals`), 0.96 s alone at 10 and 3.3 s in the whole suite at 34;
		// up to ten times its run alone at 150, and half as much again with #89's last eight.
	}, 60_000);

	it('refuses a place off the list, a place that is not a whole number, and a species not in the party', () => {
		for (const party of PARTIES.slice(0, 40)) {
			const speciesId = party[0]!.speciesId;
			const places = bundles(party).length;
			for (const to of [-1, places, places + 3, 0.5, NaN, Infinity, '0', null]) {
				const intent = { type: 'move-species', speciesId, to } as unknown as PartyIntent;
				const step = applyPartyIntent(party, intent, 'explore');
				expectRejected(party, step, 'no-such-slot', { speciesId });
			}
			for (const other of ['dragon', '', 3, null, undefined]) {
				const intent = { type: 'move-species', speciesId: other, to: 0 } as unknown as PartyIntent;
				expectRejected(party, applyPartyIntent(party, intent, 'explore'), 'unknown-species');
			}
		}
	});

	it('a bundle of tired animals can go first; the first animal standing behind it leads', () => {
		const wild: AnimalInstance = { id: 'wild', speciesId: 'rabbit', hp: 22 };
		let tried = 0;
		for (const party of PARTIES) {
			const list = bundles(party);
			for (const [from, bundle] of list.entries()) {
				if (from === 0 || bundle.animals.some((a) => a.hp > 0)) continue;
				const intent: PartyIntent = { type: 'move-species', speciesId: bundle.speciesId, to: 0 };
				const next = applyPartyIntent(party, intent, 'explore').party;
				expect(next[0]!.speciesId).toBe(bundle.speciesId);
				if (leadIndex(next) < 0) continue;
				tried++;
				expect(next[leadIndex(next)]!.speciesId).not.toBe(bundle.speciesId);
				expect(startBattle(next, wild).active).toBe(leadIndex(next));
			}
		}
		expect(tried).toBeGreaterThan(10);
	});
});

describe('applyPartyIntent: rename', () => {
	const typed = [
		'Pip',
		'  Rusty  ',
		'Mr   Fluff',
		'Pip\u{1F600}',
		'\u{1F600}',
		'',
		'   ',
		'Sir Fluffington the Third'
	];

	it('stores the cleaned name, or no nickname at all when nothing usable is left', () => {
		// Thirty parties of up to twelve: about the animals the sixty parties of up to six held.
		const bad: string[] = [];
		for (const party of PARTIES.slice(0, 30)) {
			const was = byId(party);
			for (const animal of party) {
				for (const raw of typed) {
					const intent: PartyIntent = { type: 'rename', animalId: animal.id, nickname: raw };
					const step = applyPartyIntent(party, intent, 'explore');
					const clean = normalizeNickname(raw);
					const where = `${animal.id} named ${JSON.stringify(raw)}`;
					// Strict: no nickname is no key, as in a save; never `nickname: undefined`.
					const event =
						clean === undefined
							? { type: 'renamed', animalId: animal.id }
							: { type: 'renamed', animalId: animal.id, nickname: clean };
					if (!isDeepStrictEqual(step.events, [event]))
						bad.push(`${where}: ${JSON.stringify(step.events)}`);
					const renamed = step.party.find((a) => a.id === animal.id);
					const rest = { id: animal.id, speciesId: animal.speciesId, hp: animal.hp };
					if (
						!isDeepStrictEqual(renamed, clean === undefined ? rest : { ...rest, nickname: clean })
					)
						bad.push(`${where}: ${JSON.stringify(renamed)}`);
					// Everyone else, and the order, stay exactly as they were.
					if (ids(step.party).join() !== ids(party).join()) bad.push(`${where}: the order moved`);
					for (const other of step.party) {
						if (other.id !== animal.id && !isDeepStrictEqual(other, was.get(other.id)))
							bad.push(`${where}: ${other.id} changed`);
					}
				}
			}
		}
		expect(findings(bad)).toEqual([]);
		// Some 200 animals, each renamed eight ways and checked in full, collected and asserted
		// once: an `expect` for each check took 2.2 s alone at a load average of 10, and past
		// vitest's 5 s in the whole suite at 77.
	}, 30_000);

	it('refuses a name that is not text, and an unknown animal', () => {
		const party = PARTIES[0]!;
		for (const nickname of [7, null, undefined, ['Pip'], { name: 'Pip' }]) {
			const id = party[0]!.id;
			const intent = { type: 'rename', animalId: id, nickname } as unknown as PartyIntent;
			expectRejected(party, applyPartyIntent(party, intent, 'explore'), 'not-text', {
				animalId: id
			});
		}
		const intent: PartyIntent = { type: 'rename', animalId: 'nobody', nickname: 'Pip' };
		expectRejected(party, applyPartyIntent(party, intent, 'explore'), 'unknown-animal');
	});
});

/** One random intent for `party`, of every kind, slots and places anywhere near the party's. */
function randomIntent(rng: Rng, party: readonly AnimalInstance[]): PartyIntent {
	const animal = rng.pick(party);
	const roll = rng.next();
	if (roll < 0.2) return { type: 'select-lead', animalId: animal.id };
	if (roll < 0.35) return { type: 'lead-species', speciesId: animal.speciesId };
	if (roll < 0.55) return { type: 'reorder', animalId: animal.id, to: rng.int(-1, party.length) };
	if (roll < 0.75) {
		const to = rng.int(-1, bundles(party).length);
		return { type: 'move-species', speciesId: animal.speciesId, to };
	}
	return { type: 'rename', animalId: animal.id, nickname: randomText(rng) };
}

describe('applyPartyIntent: when', () => {
	it('changes nothing outside explore, whatever the intent', () => {
		for (const activity of ['battle', 'doctor', 'flight', 'shopping'] as PlayerActivity[]) {
			for (const party of PARTIES.slice(0, 40)) {
				const animal = party.at(-1)!;
				const intents: PartyIntent[] = [
					{ type: 'select-lead', animalId: animal.id },
					{ type: 'lead-species', speciesId: animal.speciesId },
					{ type: 'reorder', animalId: animal.id, to: 0 },
					{ type: 'move-species', speciesId: animal.speciesId, to: 0 },
					{ type: 'rename', animalId: animal.id, nickname: 'Pip' },
					{ type: 'rename', animalId: animal.id, nickname: '' }
				];
				for (const intent of intents) {
					expectRejected(party, applyPartyIntent(party, intent, activity), 'not-exploring');
				}
			}
		}
	});

	it('refuses anything that is not a party intent', () => {
		const party = PARTIES[0]!;
		for (const intent of [null, undefined, 42, 'reorder', {}, { type: 'fly' }]) {
			const step = applyPartyIntent(party, intent as unknown as PartyIntent, 'explore');
			expectRejected(party, step, 'not-an-intent');
		}
	});

	it('keeps every animal, its HP, a clean name and the bundles through any run of edits', async () => {
		const bad: string[] = [];
		for (let seed = 1; seed <= 100; seed++) {
			const rng = new Rng(hashInts(0xed17, seed));
			let party: readonly AnimalInstance[] = deepFreeze(randomParty(rng, rng.int(1, 40)));
			const hp = new Map(party.map((a) => [a.id, a.hp]));
			for (let i = 0; i < 30; i++) {
				party = deepFreeze(applyPartyIntent(party, randomIntent(rng, party), 'explore').party);
				const where = `seed ${seed}, edit ${i}`;
				// The same animals, each once, each at its HP.
				if (
					party.length !== hp.size ||
					new Set(ids(party)).size !== hp.size ||
					party.some((a) => hp.get(a.id) !== a.hp)
				)
					bad.push(`${where}: ${JSON.stringify(party)}`);
				if (!isBundled(party)) bad.push(`${where}: not in bundles, ${ids(party)}`);
				for (const a of party) {
					if (a.nickname !== undefined && problems(a.nickname).length > 0)
						bad.push(`${where}: ${JSON.stringify(a.nickname)} ${problems(a.nickname)}`);
				}
			}
			await turn();
		}
		expect(findings(bad)).toEqual([]);
		// 3,000 edits, a fifth of them cleaning a hostile name, collected and asserted once: 1.4 s
		// alone at a load average of 10, 2.4 s in the whole suite at 34, and up to ten times its
		// run alone at 150; its loop turns after each party.
	}, 60_000);

	it('puts a party that is not in bundles into them before it moves anyone, keeping who leads', () => {
		// Rabbit (tired), squirrel, rabbit, fox: the squirrel leads. Gathered, the second rabbit
		// would stand in front of it, so in bundles it is squirrel, rabbit, rabbit, fox.
		const party: AnimalInstance[] = deepFreeze([
			{ id: 'r1', speciesId: 'rabbit', hp: 0 },
			{ id: 's', speciesId: 'squirrel', hp: 20 },
			{ id: 'r2', speciesId: 'rabbit', hp: 5 },
			{ id: 'f', speciesId: 'fox', hp: 30 }
		]);
		expect(ids(bundled(party))).toEqual(['s', 'r1', 'r2', 'f']);
		const apply = (intent: PartyIntent) => applyPartyIntent(party, intent, 'explore');
		expect(apply({ type: 'select-lead', animalId: 'f' })).toEqual({
			party: [party[3], party[1], party[0], party[2]],
			events: [{ type: 'lead-selected', animalId: 'f', from: 3 }]
		});
		// The squirrel already leads; the rabbits' card goes first with its first rabbit standing.
		expectRejected(party, apply({ type: 'select-lead', animalId: 's' }), 'already-lead', {
			animalId: 's'
		});
		expect(apply({ type: 'lead-species', speciesId: 'rabbit' })).toEqual({
			party: [party[2], party[0], party[1], party[3]],
			events: [{ type: 'lead-selected', animalId: 'r2', from: 2 }]
		});
		expect(ids(apply({ type: 'move-species', speciesId: 'fox', to: 0 }).party)).toEqual([
			'f',
			's',
			'r1',
			'r2'
		]);
		expect(apply({ type: 'reorder', animalId: 'r2', to: 1 })).toEqual({
			party: [party[1], party[2], party[0], party[3]],
			events: [{ type: 'reordered', animalId: 'r2', from: 2, to: 1 }]
		});
		// A name changes no one's place.
		expect(ids(apply({ type: 'rename', animalId: 's', nickname: 'Pip' }).party)).toEqual(
			ids(party)
		);
	});
});

describe('a party with no cap', () => {
	it('takes every edit in a party of a hundred and more, in bundles, the lead the one that fights', () => {
		const wild: AnimalInstance = { id: 'wild', speciesId: 'bear', hp: 60 };
		for (const [i, start] of BIG.entries()) {
			const rng = new Rng(hashInts(0xb1d, i));
			let party: readonly AnimalInstance[] = start;
			for (let n = 0; n < 40; n++) {
				party = deepFreeze(applyPartyIntent(party, randomIntent(rng, party), 'explore').party);
				expect(isBundled(party)).toBe(true);
			}
			expect(party).toHaveLength(start.length);
			if (leadIndex(party) >= 0) {
				expect(startBattle(party, wild).active).toBe(leadIndex(party));
			}
		}
	});
});

describe('leadIndex', () => {
	it('is the first animal that is not tired, or -1 when all are', () => {
		const at = (...hp: number[]) =>
			hp.map((h, i) => ({ id: `${i}`, speciesId: 'squirrel', hp: h }));
		expect(leadIndex(at(20, 20))).toBe(0);
		expect(leadIndex(at(0, 5, 20))).toBe(1);
		expect(leadIndex(at(0, 0, 1))).toBe(2);
		expect(leadIndex(at(0, 0))).toBe(-1);
		expect(leadIndex([])).toBe(-1);
	});

	it('is the first animal that is standing and can fight where the player stands, or -1', () => {
		for (const party of PARTIES) {
			for (const realm of ['land', 'water'] as const) {
				const expected = party.findIndex(
					(a) => a.hp > 0 && ANIMALS.find((s) => s.id === a.speciesId)!.realms.includes(realm)
				);
				expect(leadIndex(party, realm)).toBe(expected);
			}
			// Land unless said otherwise.
			expect(leadIndex(party)).toBe(leadIndex(party, 'land'));
		}
	});
});
