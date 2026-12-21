import { canFightIn } from '../animals/catalog.js';
import type { AnimalInstance, Realm } from '../animals/types.js';
import { bundled, bundles, leadIndex } from './bundles.js';
import { normalizeNickname } from './names.js';
import type {
	LeadRefusal,
	PartyEvent,
	PartyIntent,
	PartyRejection,
	PartyStep,
	PlayerActivity
} from './types.js';

export { leadIndex };

/**
 * Apply one party intent: choose the lead (an animal, or a bundle's first
 * animal standing), move an animal within its bundle, move a bundle, or name
 * an animal.
 *
 * Pure: the input party is never changed, and an accepted intent returns a
 * new party (fresh animal objects, same ids, HP and species), in bundles. An
 * intent that does not fit — anything outside explore, an animal or a
 * species not in the party, a tired animal chosen to lead, a slot off its
 * bundle, a move to where it already is — returns the same party reference
 * with a single `rejected` event.
 */
export function applyPartyIntent(
	party: readonly AnimalInstance[],
	intent: PartyIntent,
	activity: PlayerActivity,
	realm: Realm = 'land'
): PartyStep {
	if (activity !== 'explore') return reject(party, 'not-exploring');
	if (!intent || typeof intent !== 'object') return reject(party, 'not-an-intent');
	switch (intent.type) {
		case 'select-lead':
			return selectLead(party, intent.animalId, realm);
		case 'lead-species':
			return leadSpecies(party, intent.speciesId, realm);
		case 'reorder':
			return reorder(party, intent.animalId, intent.to);
		case 'move-species':
			return moveSpecies(party, intent.speciesId, intent.to);
		case 'rename':
			return rename(party, intent.animalId, intent.nickname);
		default:
			return reject(party, 'not-an-intent');
	}
}

/**
 * Where choosing an animal of `speciesId` makes it go first, for a player
 * standing in `realm`: there, when it can fight there; on land, a sea animal
 * goes first in the water, since a fishing hole is fished from its bank and
 * its battle is in the water (the human, of a kid: "it's impossible to catch
 * water animals in the arctic world", when the druid's tip named a sea animal
 * to put first and the game refused it at the druid's and at the hole); null
 * where it can't go first at all (out on the water, one that can't swim).
 */
export function leadRealmOf(speciesId: string, realm: Realm): Realm | null {
	if (canFightIn(speciesId, realm)) return realm;
	return realm === 'land' && canFightIn(speciesId, 'water') ? 'water' : null;
}

/**
 * Every realm where choosing an animal of `speciesId` from `realm` makes it go
 * first: `leadRealmOf`'s, and on land the water too for one that also swims,
 * since the top of the party leads in both. An otter chosen on land behind a
 * crab goes first at the fishing hole too, as the druid's tip "Make Otter your
 * active animal on the water" asks. Empty where it can't go first at all.
 */
function leadRealmsOf(speciesId: string, realm: Realm): Realm[] {
	const where = leadRealmOf(speciesId, realm);
	if (!where) return [];
	return realm === 'land' && where === 'land' && canFightIn(speciesId, 'water')
		? ['land', 'water']
		: [where];
}

/**
 * Why `select-lead` refuses the animal `animalId` where the player stands in
 * `realm`, in the order it refuses in: it can't go first from there (out on
 * the water, it can't swim), it is tired, or it leads already everywhere it
 * would (`leadRealmsOf`: on land, a sea animal in the water, and one that
 * walks and swims on land and in the water). Null when it would be
 * chosen, and for an animal not in the party (refused as `unknown-animal`).
 * What the pause menu greys "Make active" by, so it offers only what the
 * engine accepts.
 */
export function leadRefusal(
	party: readonly AnimalInstance[],
	animalId: string,
	realm: Realm = 'land'
): LeadRefusal | null {
	const base = bundled(party);
	const from = indexOf(base, animalId);
	return from < 0 ? null : refusalAt(base, from, realm);
}

/**
 * Why `lead-species` refuses the card of `speciesId` where the player stands
 * in `realm`, in the order it refuses in: it can't go first from there, one of
 * its kind leads already everywhere it would (`leadRealmsOf`), or every one of
 * its kind is tired. Null when it would be chosen, and for a species not in the
 * party (refused as `unknown-species`).
 */
export function speciesLeadRefusal(
	party: readonly AnimalInstance[],
	speciesId: string,
	realm: Realm = 'land'
): LeadRefusal | null {
	return speciesRefusal(bundled(party), speciesId, realm);
}

/** Why `base[from]` can't go first from `realm`, `base` a party in bundles; null if it can. */
function refusalAt(
	base: readonly AnimalInstance[],
	from: number,
	realm: Realm
): LeadRefusal | null {
	const animal = base[from]!;
	const where = leadRealmsOf(animal.speciesId, realm);
	if (where.length === 0) return 'cannot-fight-here';
	if (animal.hp <= 0) return 'tired';
	return where.every((r) => leadIndex(base, r) === from) ? 'already-lead' : null;
}

/** Why the species can't go first from `realm`, `base` a party in bundles holding it; null if it can. */
function speciesRefusal(
	base: readonly AnimalInstance[],
	speciesId: string,
	realm: Realm
): LeadRefusal | null {
	if (!base.some((a) => a.speciesId === speciesId)) return null;
	const where = leadRealmsOf(speciesId, realm);
	if (where.length === 0) return 'cannot-fight-here';
	if (where.every((r) => base[leadIndex(base, r)]?.speciesId === speciesId)) return 'already-lead';
	return base.some((a) => a.speciesId === speciesId && a.hp > 0) ? null : 'tired';
}

/**
 * Choose who goes first: an animal that isn't tired and can go first from
 * where the player stands (`leadRealmOf`: out on the water, one that swims; on
 * land any, a sea animal to go first in the water) goes to the front, unless
 * it leads already everywhere it would (`leadRealmsOf`).
 */
function selectLead(party: readonly AnimalInstance[], animalId: unknown, realm: Realm): PartyStep {
	const base = bundled(party);
	const from = indexOf(base, animalId);
	if (from < 0) return reject(party, 'unknown-animal');
	const animal = base[from]!;
	const refusal = refusalAt(base, from, realm);
	if (refusal) return reject(party, refusal, { animalId: animal.id });
	return leadFrom(base, from);
}

function leadSpecies(
	party: readonly AnimalInstance[],
	speciesId: unknown,
	realm: Realm
): PartyStep {
	const base = bundled(party);
	if (typeof speciesId !== 'string' || !base.some((a) => a.speciesId === speciesId)) {
		return reject(party, 'unknown-species');
	}
	const refusal = speciesRefusal(base, speciesId, realm);
	if (refusal === 'already-lead') {
		// The one of its kind that leads: the same animal in every realm it leads in.
		const where = leadRealmOf(speciesId, realm)!;
		return reject(party, refusal, { animalId: base[leadIndex(base, where)]!.id, speciesId });
	}
	if (refusal) return reject(party, refusal, { speciesId });
	return leadFrom(
		base,
		base.findIndex((a) => a.speciesId === speciesId && a.hp > 0)
	);
}

/**
 * `base[from]` goes first: its bundle moves to the front, and it to the
 * front of its bundle; every other animal keeps its order.
 */
function leadFrom(base: readonly AnimalInstance[], from: number): PartyStep {
	const animal = base[from]!;
	const kin = base.filter((a) => a.speciesId === animal.speciesId && a !== animal);
	const rest = base.filter((a) => a.speciesId !== animal.speciesId);
	return {
		party: [animal, ...kin, ...rest].map((a) => ({ ...a })),
		events: [{ type: 'lead-selected', animalId: animal.id, from }]
	};
}

function reorder(party: readonly AnimalInstance[], animalId: unknown, to: unknown): PartyStep {
	const base = bundled(party);
	const from = indexOf(base, animalId);
	if (from < 0) return reject(party, 'unknown-animal');
	const { id, speciesId } = base[from]!;
	// The animal's bundle: the slots of its species, one after another in a party in bundles.
	const first = base.findIndex((a) => a.speciesId === speciesId);
	let last = first;
	while (base[last + 1]?.speciesId === speciesId) last++;
	if (typeof to !== 'number' || !Number.isInteger(to) || to < first || to > last) {
		return reject(party, 'no-such-slot', { animalId: id });
	}
	if (to === from) return reject(party, 'already-there', { animalId: id });
	return {
		party: moved(base, from, to),
		events: [{ type: 'reordered', animalId: id, from, to }]
	};
}

function moveSpecies(party: readonly AnimalInstance[], speciesId: unknown, to: unknown): PartyStep {
	// The bundles of the party in bundles, as every other move sees it.
	const list = bundles(bundled(party));
	const from = list.findIndex((b) => b.speciesId === speciesId);
	if (typeof speciesId !== 'string' || from < 0) return reject(party, 'unknown-species');
	if (typeof to !== 'number' || !Number.isInteger(to) || to < 0 || to >= list.length) {
		return reject(party, 'no-such-slot', { speciesId });
	}
	if (to === from) return reject(party, 'already-there', { speciesId });
	const [bundle] = list.splice(from, 1);
	list.splice(to, 0, bundle!);
	return {
		party: list.flatMap((b) => b.animals).map((a) => ({ ...a })),
		events: [{ type: 'species-moved', speciesId, from, to }]
	};
}

function rename(party: readonly AnimalInstance[], animalId: unknown, raw: unknown): PartyStep {
	const index = indexOf(party, animalId);
	if (index < 0) return reject(party, 'unknown-animal');
	if (typeof raw !== 'string') return reject(party, 'not-text', { animalId: party[index]!.id });
	const nickname = normalizeNickname(raw);
	const next = party.map((a) => ({ ...a }));
	const animal = next[index]!;
	// No nickname is no key at all, as in a save, rather than `nickname: undefined`.
	delete animal.nickname;
	if (nickname !== undefined) animal.nickname = nickname;
	return {
		party: next,
		events: [
			nickname === undefined
				? { type: 'renamed', animalId: animal.id }
				: { type: 'renamed', animalId: animal.id, nickname }
		]
	};
}

/** A copy of the party with the animal in slot `from` moved to slot `to`. */
function moved(party: readonly AnimalInstance[], from: number, to: number): AnimalInstance[] {
	const next = party.map((a) => ({ ...a }));
	const [animal] = next.splice(from, 1);
	next.splice(to, 0, animal!);
	return next;
}

function indexOf(party: readonly AnimalInstance[], animalId: unknown): number {
	return typeof animalId === 'string' ? party.findIndex((a) => a.id === animalId) : -1;
}

function reject(
	party: readonly AnimalInstance[],
	reason: PartyRejection,
	about: { animalId?: string; speciesId?: string } = {}
): PartyStep {
	const event: PartyEvent = { type: 'rejected', reason, ...about };
	return { party, events: [event] };
}
