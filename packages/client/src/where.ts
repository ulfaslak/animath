import {
	LAND_IDS,
	bestLead,
	getAnimal,
	getLand,
	meetingPlaces,
	type AnimalInstance,
	type Biome,
	type LandId
} from '@mathgame/engine';
import { language, t } from './copy';
import { animalWords } from './names';

/**
 * Where to look for an animal, as the druid tells it (his Ask tab) and the
 * animal book shows it for an animal he told about: a line for each way it
 * is met, from the engine's own rules (`meetingPlaces`), so the words never
 * send a kid where it cannot be met. Worded when shown, in the language on
 * screen.
 */
export function whereLines(speciesId: string): string[] {
	const spec = getAnimal(speciesId);
	const places = meetingPlaces(speciesId);
	const lines: string[] = [];
	if (places.grass.length > 0) {
		const where = {
			grass: t(`grass.${landOf(speciesId)}`),
			places: placesWords(places.grass)
		};
		switch (spec.favours) {
			case 'water':
				lines.push(t('where.grassWater', where));
				break;
			case 'trees':
				lines.push(t('where.grassTrees', where));
				break;
			case 'rocks':
				lines.push(t('where.grassRocks', where));
				break;
			case 'open':
				lines.push(t('where.grassOpen', where));
				break;
		}
	}
	if (places.sea.length > 0) {
		// The Arctic's open sea is one band of water by the start, whatever the kid sees around them.
		const key = places.sea.some((b) => OPEN_SEA.has(b)) ? 'where.seaOpen' : 'where.sea';
		lines.push(t(key, { places: placesWords(places.sea) }));
	}
	if (places.ice.length > 0) lines.push(t('where.ice', { places: placesWords(places.ice) }));
	// A bird met in the grass is met in the sky too: the one line that says so.
	if (places.sky.length > 0) lines.push(t('where.sky', { animal: animalWords({ speciesId }) }));
	return lines;
}

/**
 * Which of the kid's own animals to put first to meet an animal most often
 * (the engine's `bestLead`, read off the encounter rules), by its name: put
 * it first, or keep it first when it is there already (out on the water,
 * where the first that swims leads, that it does there). When it is tired,
 * to heal it: the tip counts the team as healed. When the animal is bigger,
 * also that it is to be looked for far from home: near the spawn an animal
 * bigger than the lead hardly ever comes out (the distance rule), so a kid
 * with only small animals is not sent to wait for a bear by the tent. When
 * the kid's animals are all so big that it hardly comes out for them, to
 * catch a smaller one instead; with nobody who swims for an animal of the
 * water, to catch one that swims.
 */
export function leadLines(
	speciesId: string,
	party: readonly AnimalInstance[],
	caught: readonly string[]
): string[] {
	const best = bestLead(party, speciesId, caught);
	if (best === null) return [t('where.noSwimmer')];
	const lead = party[best.index]!;
	const words = { lead: animalWords(lead), animal: animalWords({ speciesId }) };
	const water = best.realm === 'water';
	if (best.big) return [t(water ? 'where.tooBigSwim' : 'where.tooBig', words)];
	const keep = water ? 'where.leadKeepSwim' : 'where.leadKeep';
	const make = water ? 'where.leadSwim' : 'where.lead';
	const lines = [t(best.leads ? keep : make, words)];
	if (lead.hp === 0) lines.push(t('where.tired', words));
	if (best.far) lines.push(t('where.far', words));
	return lines;
}

/**
 * The open sea of The Arctic: the band of deep water that runs east to west
 * just south of every Arctic world's start ([[PRODUCT]] §4 "The Arctic's
 * map"), north half and south half. Far from it the sea ice's leads are
 * water too, but shallow, where nothing comes out, so the druid says where
 * the open sea is, by the corner's coordinates, in the line that sends the
 * kid out to sea: a line of its own would leave his tip on who to put first
 * no room on the card.
 */
const OPEN_SEA: ReadonlySet<Biome> = new Set<Biome>(['arctic-ocean', 'southern-ocean']);

/** What an animal is like, as the druid tells it. */
export function aboutWords(speciesId: string): string {
	return t(`about.${speciesId}`);
}

/** Something amazing about the animal behind a door of the druid's Christmas calendar. */
export function factWords(speciesId: string): string {
	return t(`facts.${speciesId}`);
}

/** One more true thing about an animal the kid has caught: on the catch's card, and on the animal's own after. */
export function triviaWords(speciesId: string): string {
	return t(`trivia.${speciesId}`);
}

/** The land a species lives in. */
export function landOf(speciesId: string): LandId {
	return LAND_IDS.find((land) => getLand(land).species.includes(speciesId)) ?? LAND_IDS[0]!;
}

/** Places as a sentence lists them: "in the meadow or in the forest", "på engen eller i skoven". */
function placesWords(biomes: readonly Biome[]): string {
	return new Intl.ListFormat(language.current, { type: 'disjunction' }).format(
		biomes.map((b) => t(`places.${b}`))
	);
}
