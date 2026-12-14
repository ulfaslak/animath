import { afterEach, describe, expect, it } from 'vitest';
import { watchTip } from '../src/explore/tip-card';
import { match } from '../src/state/match.svelte';
import { tip } from '../src/state/tip.svelte';

/**
 * The tip card stays only while explore has the keys and no friend's invite
 * is up: the invite's No and the tip's cross are both Escape, so a tap on the
 * cross must never answer the invite ([[INVARIANTS]] § Input).
 */
describe('watchTip', () => {
	afterEach(() => {
		tip.shown = null;
		match.stage = 'none';
	});

	it('keeps a tip while explore has the keys', () => {
		tip.shown = 'tips.list.druid';
		watchTip('explore');
		expect(tip.shown).toBe('tips.list.druid');
	});

	it('puts the tip away when another screen takes the keys, or none does', () => {
		for (const screen of ['pause', 'battle', 'doctor', 'match', 'account', 'title', null]) {
			tip.shown = 'tips.list.druid';
			watchTip(screen);
			expect(tip.shown, String(screen)).toBeNull();
		}
	});

	it("puts the tip away when a friend's invite comes, though explore still has the keys", () => {
		tip.shown = 'tips.list.druid';
		match.stage = 'invited';
		watchTip('explore');
		expect(tip.shown).toBeNull();
	});
});
