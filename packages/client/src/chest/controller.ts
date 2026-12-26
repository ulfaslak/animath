import { answerForm, type Authority, type GameEvent } from '@mathgame/engine';
import { sfx } from '../audio/sfx.svelte';
import { bringsHint } from '../hint';
import { answerKey } from '../input/answer';
import { isShortcut, keyName } from '../input/keyboard';
import { PickGuard, isMashKey } from '../input/pick-guard';
import { tappedOption } from '../input/press';
import { chest, type ChestEnd } from '../state/chest.svelte';

/** "Not quite!" stays up this long before the puzzle takes another answer, and "Correct!" before what it won. */
const MISS_HOLD = 1.2;
const CORRECT_HOLD = 0.8;

/**
 * The treasure chest's card, from `chest-visit-started` to the kid's OK: keys
 * into `chest` intents, and the authority's events back on screen a beat
 * apart. Nothing is decided here: the engine judges, and who was first is the
 * server's to say.
 */
export class ChestController {
	private visit: number | null = null;
	/** Frame seconds the judgement still shows. */
	private hold = 0;
	/** How the visit ended, waiting for the judgement to have shown. */
	private ended: ChestEnd | 'closed' | null = null;
	private readonly guard = new PickGuard();

	constructor(private readonly authority: Authority) {}

	handle(event: GameEvent): void {
		switch (event.type) {
			case 'chest-visit-started':
				chest.reset();
				chest.active = true;
				chest.puzzle = event.state.puzzle;
				chest.left = event.state.left;
				this.visit = event.visit;
				this.hold = 0;
				this.ended = null;
				sfx.play('confirm');
				break;
			case 'chest-visit-updated': {
				if (event.visit !== this.visit) break;
				const judged = event.events.find((e) => e.type === 'answer-judged');
				if (!judged) break;
				chest.judged = { correct: judged.correct };
				chest.left = judged.left;
				chest.screen = 'busy';
				this.hold = judged.correct ? CORRECT_HOLD : MISS_HOLD;
				sfx.play(judged.correct ? 'correct' : 'wrong');
				break;
			}
			case 'chest-visit-ended':
				if (event.visit !== this.visit) break;
				this.visit = null;
				if (event.how === 'gone') this.ended = { how: 'gone' };
				else if (event.how === 'taken') this.ended = event;
				else if (event.how === 'opened' && event.tokens !== undefined) {
					this.ended = { how: 'tokens', amount: event.tokens };
				} else this.ended = 'closed';
				// Put away, or somebody else was first: nothing is left to show.
				if (event.how === 'left' || chest.screen === 'puzzle') this.hold = 0;
				if (this.hold <= 0) this.settle();
				break;
			case 'welcome':
			case 'game-left':
				this.close();
				break;
		}
	}

	/** Every frame; `dt` is seconds. */
	update(dt: number): void {
		if (!chest.active) return;
		this.guard.tick(dt);
		if (this.hold <= 0) return;
		this.hold -= dt;
		if (this.hold <= 0) this.settle();
	}

	onKey(e: KeyboardEvent): void {
		if (!chest.active || isShortcut(e)) return;
		const key = keyName(e);
		if (e.repeat) {
			e.preventDefault();
			return;
		}
		const fresh = isMashKey(key) ? this.guard.press() : this.guard.ready;
		if (chest.screen === 'end') {
			const closes = isMashKey(key) || key === 'Escape' || tappedOption(key) !== undefined;
			if (!closes) return;
			e.preventDefault();
			if (!fresh || /^[0-9]$/.test(key)) return;
			sfx.play('confirm');
			this.close();
			return;
		}
		if (chest.screen !== 'puzzle' || !chest.puzzle) return;
		if (key === 'Escape') {
			e.preventDefault();
			sfx.play('move');
			this.authority.dispatch({ type: 'chest', intent: { type: 'leave' } });
			return;
		}
		const typed = answerKey(chest.input, key, answerForm(chest.puzzle.kind));
		if (!typed.handled) return;
		e.preventDefault();
		if (bringsHint(typed, chest.puzzle, chest.hinted)) {
			chest.hinted = true;
			sfx.play('hint');
		}
		chest.input = typed.input;
		if (typed.submit) {
			this.authority.dispatch({ type: 'chest', intent: { type: 'answer', input: typed.input } });
		}
	}

	/** The judgement has shown: the same puzzle again, how it ended, or still waiting for the word. */
	private settle(): void {
		const ended = this.ended;
		if (ended === 'closed') return this.close();
		if (ended !== null) {
			this.ended = null;
			chest.end = ended;
			chest.screen = 'end';
			chest.judged = null;
			this.guard.show();
			sfx.play(ended.how === 'tokens' ? 'coins' : 'whoosh');
			return;
		}
		if (chest.judged?.correct) return;
		chest.judged = null;
		chest.input = '';
		chest.screen = 'puzzle';
	}

	private close(): void {
		chest.reset();
		this.visit = null;
		this.ended = null;
		this.hold = 0;
	}
}
