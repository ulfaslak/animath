import {
	ALL_PUZZLE_TOPICS,
	isSkinId,
	questActive,
	type GameEvent,
	type PuzzleTopic,
	type Quest
} from '@mathgame/engine';

/** A right answer keeps the banner lit this long (s); the one that wins the skin, longer. */
const GLOW = 1.8;
const GLOW_DONE = 3.2;
/** An answer whose "Correct!" never shows (a match that ends under it) is counted after this long (s). */
const PATIENCE = 4;

/**
 * The quest banner's view ([[UI_SPEC]] § Explore mode, "The quest banner").
 * The authority counts a right answer the moment it is given; the banner
 * counts it with the "Correct!" the screen shows for it, so the two are one
 * moment, and lights up and dances then. A quest done stays up, lit, until
 * its dance is over, and then goes.
 */
class QuestBanner {
	/** The quest as the banner shows it, or null for no banner. */
	shown = $state.raw<Quest | null>(null);
	/** Lit since the last answer that counted. */
	lit = $state(false);
	/** Counts the answers, so each one starts the dance again. */
	dance = $state(0);
	/** Counted by the authority, waiting for its "Correct!". */
	private waiting: Quest | null = null;
	private waited = 0;
	private glow = 0;

	apply(event: GameEvent): void {
		switch (event.type) {
			case 'welcome':
				this.waiting = null;
				this.glow = 0;
				this.lit = false;
				this.shown = known(event.quest) && questActive(event.quest) ? event.quest : null;
				break;
			case 'quest-changed':
				if (!known(event.quest)) {
					this.waiting = null;
					this.shown = null;
				} else if (event.answered) {
					this.waiting = event.quest;
					this.waited = 0;
				} else if (
					this.waiting?.topic === event.quest.topic &&
					this.waiting.day === event.quest.day
				) {
					// Its skin was won somewhere else: another one, the answers as they were.
					this.waiting = event.quest;
				} else {
					this.waiting = null;
					this.shown = event.quest;
					this.lit = false;
				}
				break;
		}
	}

	/**
	 * `judging`: a screen that judges answers is up, and what it shows: right,
	 * wrong, or nothing yet; `hidden`: one that leaves the banner no room (the
	 * druid's card on a phone held sideways), so it counts and dances after it.
	 */
	update(dt: number, judging: { correct: boolean | null; hidden?: boolean } | null): void {
		if (judging?.hidden) return;
		if (this.waiting) {
			this.waited += dt;
			if (judging === null || judging.correct === true || this.waited > PATIENCE) {
				this.shown = this.waiting;
				this.waiting = null;
				this.lit = true;
				this.dance++;
				this.glow = questActive(this.shown) ? GLOW : GLOW_DONE;
			}
			return;
		}
		if (!this.lit) return;
		this.glow -= dt;
		if (this.glow > 0) return;
		this.lit = false;
		if (!questActive(this.shown)) this.shown = null;
	}
}

/** A quest this build has the words and the picture for: a later build's waits for that build. */
export function known(quest: Quest | null): quest is Quest {
	return (
		quest !== null && ALL_PUZZLE_TOPICS.includes(quest.topic as PuzzleTopic) && isSkinId(quest.skin)
	);
}

export const questBanner = new QuestBanner();
