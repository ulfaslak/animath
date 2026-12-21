import { leadIndex, type AnimalInstance, type PartyIntent } from '@mathgame/engine';
import { describe, expect, it } from 'vitest';
import type { CueName } from '../src/audio/cues';
import { sfx } from '../src/audio/sfx.svelte';
import { LocalAuthority } from '../src/authority/local';
import { t } from '../src/copy';
import { parseParty } from '../src/flags';
import { animalWords } from '../src/names';
import { game } from '../src/state/game.svelte';
import { hud, leadNotice } from '../src/state/hud.svelte';

/**
 * The message line's word on who goes first. The authority sends only facts
 * (`party-edited`); the HUD turns them into a line, worded when shown. What it
 * must never do is keep a line that no longer matches the cards.
 */
function setup(startingParty: string) {
	const authority = new LocalAuthority({ party: parseParty(startingParty)! });
	authority.subscribe((e) => {
		game.apply(e);
		hud.apply(e);
	});
	authority.start();
	hud.tick(0);
	const edit = (intent: PartyIntent) => {
		authority.dispatch({ type: 'party', intent });
		hud.tick(0);
	};
	return { authority, edit };
}

/** A name is every form of itself, as a nickname is. */
const chosen = (name: string) => t('party.leadChosen', { animal: name });

describe('the line about who goes first', () => {
	it('names the lead after any edit that changes who it is, and only then', () => {
		const { edit } = setup('squirrel,rabbit,fox');
		const [squirrel, rabbit, fox] = game.party;
		expect(hud.message).toBe('');

		edit({ type: 'select-lead', animalId: fox!.id });
		expect(hud.message).toBe(chosen('Fox'));
		// The fox's card goes to the back (dragged, or the pause menu): the squirrel leads again.
		edit({ type: 'move-species', speciesId: fox!.speciesId, to: 2 });
		expect(hud.message).toBe(chosen('Squirrel'));
		// A new name for the lead shows in the line at once.
		edit({ type: 'rename', animalId: squirrel!.id, nickname: 'Pip' });
		expect(hud.message).toBe(chosen('Pip'));
		// Edits that leave the lead where it was say nothing new.
		edit({ type: 'rename', animalId: rabbit!.id, nickname: 'Hop' });
		edit({ type: 'move-species', speciesId: rabbit!.speciesId, to: 2 });
		expect(hud.message).toBe(chosen('Pip'));
	});

	it('names the lead a card chose, and the one a card dropped at the top leads with', () => {
		const { edit } = setup('squirrel,rabbit*3,fox');
		const [, hop] = game.party.filter((a) => a.speciesId === 'rabbit');
		edit({ type: 'rename', animalId: hop!.id, nickname: 'Hop' });
		// The rabbits' card goes first: its first rabbit standing leads.
		edit({ type: 'lead-species', speciesId: 'rabbit' });
		expect(hud.message).toBe(chosen('Rabbit'));
		// Chosen from the open card: that rabbit.
		edit({ type: 'select-lead', animalId: hop!.id });
		expect(hud.message).toBe(chosen('Hop'));
		// The fox's card dropped at the top.
		edit({ type: 'move-species', speciesId: 'fox', to: 0 });
		expect(hud.message).toBe(chosen('Fox'));
	});

	it('says why a lead was not chosen', () => {
		const { edit } = setup('squirrel,rabbit:0');
		const [squirrel, rabbit] = game.party;
		edit({ type: 'select-lead', animalId: rabbit!.id });
		expect(hud.message).toBe(t('party.leadTired', { animal: 'Rabbit' }));
		edit({ type: 'select-lead', animalId: squirrel!.id });
		expect(hud.message).toBe(t('party.leadAlready', { animal: 'Squirrel' }));
	});

	it('on land, a sea animal chosen by its number or its card goes first in the water, and says so', () => {
		// The otter swims first, until the crab is chosen.
		const { edit } = setup('squirrel,otter,crab,whale,whale');
		const cues: CueName[] = [];
		const stop = sfx.onCue((cue) => cues.push(cue));
		const crab = game.party.find((a) => a.speciesId === 'crab')!;
		const swims = (animal: string) => t('party.leadChosenSwim', { animal });
		edit({ type: 'select-lead', animalId: crab.id });
		expect(hud.message).toBe(swims('Crab'));
		expect(game.party[0]!.speciesId).toBe('crab');
		// The squirrel still goes first on land: its card is the one tagged active there.
		expect(game.party[leadIndex(game.party, 'land')]!.speciesId).toBe('squirrel');
		expect(game.party[leadIndex(game.party, 'water')]!.speciesId).toBe('crab');
		expect(cues).toEqual(['lead']);
		// Again: it swims first already.
		edit({ type: 'lead-species', speciesId: 'crab' });
		expect(hud.message).toBe(t('party.leadAlreadySwim', { animal: 'Crab' }));
		// A card of two: its first whale goes first in the water.
		edit({ type: 'lead-species', speciesId: 'whale' });
		expect(hud.message).toBe(swims('Humpback whale'));
		expect(game.party[0]!.speciesId).toBe('whale');
		expect(cues).toEqual(['lead', 'lead']);
		stop();
	});

	it('on land, a sea animal’s card put at the top goes first in the water, and a tired one says so', () => {
		const { edit } = setup('squirrel,rabbit,otter,crab,whale:0*2');
		const cues: CueName[] = [];
		const stop = sfx.onCue((cue) => cues.push(cue));
		// Dropped at the top, or moved up to it in the pause menu: on top, and it swims first, not
		// the otter.
		edit({ type: 'move-species', speciesId: 'crab', to: 0 });
		expect(game.party[0]!.speciesId).toBe('crab');
		expect(hud.message).toBe(t('party.leadChosenSwim', { animal: 'Crab' }));
		expect(cues).toEqual(['lead']);
		// The whales are tired: on top, nobody of them swims first, and no ding.
		edit({ type: 'move-species', speciesId: 'whale', to: 0 });
		expect(hud.message).toBe(t('party.leadAllTired'));
		expect(cues).toEqual(['lead']);
		stop();
		// Anywhere below the top it makes no promise, and says nothing new.
		edit({
			type: 'rename',
			animalId: game.party.find((a) => a.speciesId === 'rabbit')!.id,
			nickname: 'Hop'
		});
		edit({ type: 'move-species', speciesId: 'crab', to: 2 });
		expect(hud.message).toBe(t('party.leadAllTired'));
		// A land animal's card at the top goes first, as ever.
		edit({ type: 'move-species', speciesId: 'rabbit', to: 0 });
		expect(hud.message).toBe(chosen('Hop'));
	});

	it('on land, an edit that changes only who swims first says so; one that changes nothing, quietly', () => {
		// The druid's tip for a sea animal names the biggest swimmer: here the otter, which walks too.
		const { edit } = setup('otter,fox,crab');
		const cues: CueName[] = [];
		const stop = sfx.onCue((cue) => cues.push(cue));
		const swims = (animal: string) => t('party.leadChosenSwim', { animal });
		const led = (where: 'land' | 'water') => game.party[leadIndex(game.party, where)]!.speciesId;
		edit({ type: 'select-lead', animalId: game.party.find((a) => a.speciesId === 'crab')!.id });
		expect(hud.message).toBe(swims('Crab'));
		expect([led('land'), led('water')]).toEqual(['otter', 'crab']);
		// The otter chosen, as the tip asks: it leads on land already, and now swims first too.
		const otter = game.party.find((a) => a.speciesId === 'otter')!;
		edit({ type: 'select-lead', animalId: otter.id });
		expect(hud.message).toBe(swims('Otter'));
		expect([led('land'), led('water')]).toEqual(['otter', 'otter']);
		expect(cues).toEqual(['lead', 'lead']);
		// Now it leads in both.
		edit({ type: 'select-lead', animalId: otter.id });
		expect(hud.message).toBe(t('party.leadAlready', { animal: 'Otter' }));
		// The crab's card dropped at the top swims first again; moved off it, the otter does.
		edit({ type: 'move-species', speciesId: 'crab', to: 0 });
		expect(hud.message).toBe(swims('Crab'));
		edit({ type: 'move-species', speciesId: 'crab', to: 2 });
		expect(hud.message).toBe(swims('Otter'));
		// The otter's card dropped back over the crab's: it swims first again.
		edit({ type: 'move-species', speciesId: 'crab', to: 0 });
		edit({ type: 'move-species', speciesId: 'otter', to: 0 });
		expect(hud.message).toBe(swims('Otter'));
		expect(cues).toEqual(['lead', 'lead', 'lead', 'lead', 'lead', 'lead']);
		stop();
	});

	it('on land, a sea card that swims first already says so when put at the top, and dings no more', () => {
		const { edit } = setup('fox,crab*2');
		const cues: CueName[] = [];
		const stop = sfx.onCue((cue) => cues.push(cue));
		edit({ type: 'move-species', speciesId: 'crab', to: 0 });
		expect(hud.message).toBe(t('party.leadAlreadySwim', { animal: 'Crab' }));
		expect(cues).toEqual([]);
		// The second crab moved to the front of its card: it swims first now.
		const second = game.party.filter((a) => a.speciesId === 'crab')[1]!;
		edit({ type: 'rename', animalId: second.id, nickname: 'Pinch' });
		edit({ type: 'reorder', animalId: second.id, to: 0 });
		expect(hud.message).toBe(t('party.leadChosenSwim', { animal: 'Pinch' }));
		expect(cues).toEqual(['lead']);
		stop();
	});

	it('a new lead dings with its line; a refusal, or an edit that keeps the lead, is quiet', () => {
		const { edit } = setup('squirrel,rabbit:0,fox');
		const [squirrel, rabbit, fox] = game.party;
		const cues: CueName[] = [];
		const stop = sfx.onCue((cue) => cues.push(cue));
		edit({ type: 'select-lead', animalId: rabbit!.id }); // tired
		edit({ type: 'select-lead', animalId: squirrel!.id }); // already first
		edit({ type: 'rename', animalId: squirrel!.id, nickname: 'Pip' });
		expect(cues).toEqual([]);
		edit({ type: 'select-lead', animalId: fox!.id });
		expect(cues).toEqual(['lead']);
		// Moving the fox to the back puts the squirrel in front: a new lead too.
		edit({ type: 'move-species', speciesId: fox!.speciesId, to: 2 });
		expect(cues).toEqual(['lead', 'lead']);
		stop();
	});

	it('the newest line is the one shown', () => {
		const { authority, edit } = setup('squirrel,fox');
		const fox = game.party[1]!;
		authority.dispatch({ type: 'interact' }); // no tent in front: how to find one
		hud.tick(0);
		expect(hud.message).toBe(t('explore.notAtTent'));
		edit({ type: 'select-lead', animalId: fox.id });
		expect(hud.message).toBe(chosen('Fox'));
		authority.dispatch({ type: 'interact' });
		hud.tick(0);
		expect(hud.message).toBe(t('explore.notAtTent'));
	});

	it('goes when the world changes the party, since the lead may have changed with it', () => {
		const { edit } = setup('squirrel,fox');
		edit({ type: 'select-lead', animalId: game.party[1]!.id });
		expect(hud.message).toBe(chosen('Fox'));
		const tired = game.party.map((a) => ({ ...a, hp: 0 }));
		game.apply({ type: 'party-changed', party: tired });
		hud.apply({ type: 'party-changed', party: tired });
		expect(hud.message).toBe('');
	});
});

describe('leadNotice', () => {
	const at = (...hp: number[]): AnimalInstance[] =>
		hp.map((h, i) => ({ id: `a${i}`, speciesId: 'squirrel', hp: h }));
	const party = (...kinds: [string, number][]): AnimalInstance[] =>
		kinds.map(([speciesId, hp], i) => ({ id: `${speciesId}${i}`, speciesId, hp }));

	it('names whoever leads after a move that changed it, from the party before and after', () => {
		const [a0, a1, a2] = at(20, 20, 20);
		// a0 moved from the front to the back: a1 leads now.
		const reordered = { type: 'reordered', animalId: 'a0', from: 0, to: 2 } as const;
		expect(leadNotice([a0!, a1!, a2!], [a1!, a2!, a0!], [reordered])).toEqual({
			lead: 'chosen',
			animalId: 'a1'
		});
		// Behind a tired a0, a2 moved up past a1: a2 leads now.
		const [t0, t1, t2] = at(0, 20, 20);
		const up = { type: 'reordered', animalId: 'a2', from: 2, to: 1 } as const;
		expect(leadNotice([t0!, t1!, t2!], [t0!, t2!, t1!], [up])).toEqual({
			lead: 'chosen',
			animalId: 'a2'
		});
		// The tired a0 moved to the front: a1 still leads, so there is nothing to say.
		const front = { type: 'reordered', animalId: 'a0', from: 1, to: 0 } as const;
		expect(leadNotice([t1!, t0!, t2!], [t0!, t1!, t2!], [front])).toBeNull();
	});

	it('names the lead of a card moved to the top, and nothing for a card of tired ones', () => {
		const [rabbit0, rabbit1, fox] = party(['rabbit', 20], ['rabbit', 20], ['fox', 30]);
		const moved = { type: 'species-moved', speciesId: 'fox', from: 1, to: 0 } as const;
		expect(leadNotice([rabbit0!, rabbit1!, fox!], [fox!, rabbit0!, rabbit1!], [moved])).toEqual({
			lead: 'chosen',
			animalId: 'fox2'
		});
		const [tired0, tired1, fox2] = party(['rabbit', 0], ['rabbit', 0], ['fox', 30]);
		const back = { type: 'species-moved', speciesId: 'rabbit', from: 1, to: 0 } as const;
		expect(leadNotice([fox2!, tired0!, tired1!], [tired0!, tired1!, fox2!], [back])).toBeNull();
	});

	it('out on the water, a card that can’t swim put at the top says so; one that swims goes first', () => {
		const [squirrel, otter, frog] = party(['squirrel', 20], ['otter', 32], ['frog', 21]);
		const up = { type: 'species-moved', speciesId: 'squirrel', from: 2, to: 0 } as const;
		const before = [otter!, frog!, squirrel!];
		const after = [squirrel!, otter!, frog!];
		expect(leadNotice(before, after, [up], 'water')).toEqual({
			lead: 'cantSwim',
			speciesId: 'squirrel'
		});
		// The same card on land leads.
		expect(leadNotice(before, after, [up], 'land')).toEqual({
			lead: 'chosen',
			animalId: 'squirrel0'
		});
		// The frog's card put above the otter's, out on the water: the frog leads there now.
		const frogUp = { type: 'species-moved', speciesId: 'frog', from: 1, to: 0 } as const;
		expect(leadNotice(after, [frog!, squirrel!, otter!], [frogUp], 'water')).toEqual({
			lead: 'chosen',
			animalId: 'frog2'
		});
	});

	it('on land, a new lead in the water alone is said to be on the water', () => {
		const [crab, otter, fox] = party(['crab', 20], ['otter', 32], ['fox', 30]);
		// The crab's card moved off the top: the otter, which led on land, swims first now.
		const down = { type: 'species-moved', speciesId: 'crab', from: 0, to: 2 } as const;
		expect(leadNotice([crab!, otter!, fox!], [otter!, fox!, crab!], [down])).toEqual({
			lead: 'chosenSwim',
			animalId: 'otter1'
		});
		// Out on the water the same move is a new lead there, said as ever.
		expect(leadNotice([crab!, otter!, fox!], [otter!, fox!, crab!], [down], 'water')).toEqual({
			lead: 'chosen',
			animalId: 'otter1'
		});
	});
});
