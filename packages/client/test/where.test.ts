import { getAnimal, type AnimalInstance } from '@mathgame/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { language } from '../src/copy';
import { leadLines, whereLines } from '../src/where';

const team = (...ids: string[]): AnimalInstance[] =>
	ids.map((speciesId, i) => ({ id: `t${i}`, speciesId, hp: getAnimal(speciesId).maxHp }));

describe("the druid's tip on which animal to make active", () => {
	afterEach(() => language.set('en'));

	it("names the kid's own animal, as the lead's tag calls it: active, aktiv", () => {
		language.set('da');
		expect(leadLines('badger', team('squirrel', 'fox'), [])).toEqual([
			'Gør ræven til dit aktive dyr, så møder du en grævling oftere.'
		]);
		expect(leadLines('bear', team('squirrel'), [])).toEqual([
			'Behold egernet som dit aktive dyr, så møder du en bjørn oftere.',
			'Egernet er mindre end bjørnen, så du skal lede langt væk fra der, hvor du startede.'
		]);
	});

	it('says the first that swims leads on the water, not that the animal tagged on land should stay', () => {
		// The squirrel wears the tag on land; out in the boat the frog is the active one.
		expect(leadLines('crab', team('squirrel', 'frog'), [])).toEqual([
			'On the water Frog is already your active animal. Good, then you meet a Crab more often.'
		]);
		expect(leadLines('crab', team('squirrel', 'fox'), [])).toEqual([
			'None of your animals can swim yet. Catch one that can first!'
		]);
	});

	it('names a swimmer to make active on the water, as the kid can from land, by a fishing hole', () => {
		// The son's tip for the krill: his polar cod, a sea animal, behind his ringed seal.
		expect(
			leadLines('antarctic-krill', team('arctic-fox', 'ringed-seal', 'polar-cod'), [])
		).toEqual([
			'Make Polar cod your active animal on the water, and you meet an Antarctic krill more often.'
		]);
		language.set('da');
		expect(
			leadLines('antarctic-krill', team('arctic-fox', 'ringed-seal', 'polar-cod'), [])
		).toEqual(['Gør polartorsken til dit aktive dyr på vandet, så møder du en krill oftere.']);
	});

	it('says to heal a tired one, and to catch a smaller one when the team is too big', () => {
		const [bear, squirrel] = team('bear', 'squirrel');
		expect(leadLines('shrew', [{ ...bear!, hp: 0 }, squirrel!], [])).toEqual([
			'Make Squirrel your active animal, and you meet a Shrew more often.'
		]);
		expect(leadLines('shrew', [{ ...squirrel!, hp: 0 }, bear!], [])).toEqual([
			'Keep Squirrel as your active animal, and you meet a Shrew more often.',
			'Squirrel is tired. Heal it first!'
		]);
		language.set('da');
		expect(leadLines('shrew', [bear!], [])).toEqual([
			'Bjørnen er meget større end spidsmusen. Fang et mindre dyr og gør det til dit aktive dyr, så møder du spidsmusen oftere.'
		]);
	});
});

describe("the druid's tip on where to look", () => {
	afterEach(() => language.set('en'));

	it("says where The Arctic's open sea is, for an animal met there, and only there", () => {
		const below = 'just below y 0';
		const sea = (id: string) => whereLines(id).find((l) => l.startsWith('Sail out'));
		// Only out at sea: the lumpsucker, north; the elephant seal, south.
		expect(sea('lumpsucker')).toBe(
			'Sail out in your boat on the deep water in the north half of the open sea, just below y 0, with an animal that can swim.'
		);
		expect(sea('elephant-seal')).toContain(below);
		// Under the ice and at sea, under a frozen lake and at sea: the sea's line says it too.
		expect(sea('narwhal')).toContain(below);
		expect(sea('arctic-char')).toContain(below);
		// Not for Nordland's sea, the middle of its lakes; nor any line for an animal of the land.
		expect(sea('crab')).toBe(
			'Sail out on the deep water in the middle of the lakes in your boat, with an animal that can swim.'
		);
		expect(whereLines('polar-bear').join(' ')).not.toContain(below);
		language.set('da');
		expect(whereLines('lumpsucker').find((l) => l.startsWith('Sejl ud'))).toBe(
			'Sejl ud på havet mod nord i din båd, lige under y 0, hvor vandet er dybt. Du skal have et dyr med, der kan svømme.'
		);
	});
});
