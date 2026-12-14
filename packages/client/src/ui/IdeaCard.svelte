<script lang="ts">
	/**
	 * The idea card ([[UI_SPEC]] § Explore mode, "Ideas"): over the world, in
	 * the pause menu's place (its `idea` screen), a box where a kid writes an
	 * idea for the game, or anything at all, to the people who make it. Send
	 * is Enter, Not now is Escape; once the server kept it, a thank-you with
	 * OK. It reads `pause`, but for the box, which binds `pause.ideaDraft`;
	 * keys are `PauseController`'s.
	 */
	import { t } from '../copy';
	import { IDEA_MAX_LENGTH } from '../ideas';
	import { unfocusable } from '../input/press';
	import { touch } from '../input/touch.svelte';
	import { pause } from '../state/pause.svelte';
	import IdeaIcon from './IdeaIcon.svelte';

	const sending = $derived(pause.ideaPhase === 'sending');
	/** "Write your idea first." goes as soon as something is typed; the others stay until the next Send. */
	const note = $derived(
		pause.ideaNote === 'empty' && pause.ideaDraft.trim() !== '' ? null : pause.ideaNote
	);

	/**
	 * Focus the box, at the end of what is typed, and keep the focus there while
	 * the card is up. While an idea is on its way the box is read-only, never
	 * disabled: Chrome takes the focus off a disabled box and does not give it
	 * back, so after a send that failed the kid's next letters went nowhere.
	 */
	function ideaBox(box: HTMLTextAreaElement) {
		box.focus();
		box.setSelectionRange(box.value.length, box.value.length);
		const refocus = () =>
			requestAnimationFrame(() => {
				if (pause.open && pause.screen === 'idea' && box.isConnected) box.focus();
			});
		box.addEventListener('blur', refocus);
		return () => {
			box.removeEventListener('blur', refocus);
			// A tablet's keyboard may have slid the page up to show the box; put it back.
			window.scrollTo(0, 0);
		};
	}
</script>

<div class="shade" class:typing={touch.on && pause.ideaPhase !== 'sent'}>
	<div class="card" role="dialog" aria-labelledby="idea-heading">
		<div class="heading" id="idea-heading">
			<IdeaIcon size={34} />
			{t('ideas.title')}
		</div>
		{#if pause.ideaPhase === 'sent'}
			<p class="thanks">{t('ideas.thanks')}</p>
			<div class="buttons">
				<button type="button" class="pill go" data-press="Enter" {@attach unfocusable}>
					{t('ideas.done')}
				</button>
			</div>
		{:else}
			<p>{t('ideas.lead')}</p>
			<textarea
				class="box"
				bind:value={pause.ideaDraft}
				maxlength={IDEA_MAX_LENGTH}
				rows="3"
				placeholder={t('ideas.placeholder')}
				readonly={sending}
				aria-busy={sending}
				autocomplete="off"
				autocapitalize="sentences"
				enterkeyhint="send"
				aria-label={t('ideas.title')}
				{@attach ideaBox}
			></textarea>
			{#if note}
				<div class="note" role="status">
					{t(
						note === 'empty' ? 'ideas.empty' : note === 'tooMany' ? 'ideas.tooMany' : 'ideas.failed'
					)}
				</div>
			{/if}
			<div class="buttons">
				<button type="button" class="pill back" data-press="Escape" {@attach unfocusable}>
					{#if !touch.on}<kbd>{t('keys.esc')}</kbd>{/if}{t('ideas.close')}
				</button>
				<button
					type="button"
					class="pill go"
					class:idle={sending}
					data-press="Enter"
					{@attach unfocusable}
				>
					{t(sending ? 'ideas.sending' : 'ideas.send')}{#if !touch.on && !sending}<kbd
							>{t('keys.enter')}</kbd
						>{/if}
				</button>
			</div>
		{/if}
	</div>
</div>

<style>
	.shade {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		box-sizing: border-box;
		padding: calc(16px + var(--safe-top)) calc(16px + var(--safe-right))
			calc(16px + var(--safe-bottom)) calc(16px + var(--safe-left));
		background: rgba(45, 42, 50, 0.3);
		pointer-events: auto;
	}
	/* Writing on a touch screen: at the top, so the keyboard, which rises from the bottom, leaves the box in view. */
	.shade.typing {
		align-items: start;
	}
	.card {
		width: min(560px, 100%);
		max-height: 100%;
		overflow: auto;
		box-sizing: border-box;
		padding: 18px 22px 16px;
		background: var(--panel-bg);
		border-radius: var(--radius);
		box-shadow: var(--hud-shadow);
		color: var(--panel-ink);
	}
	.heading {
		display: flex;
		align-items: center;
		gap: 8px;
		font-weight: 800;
		font-size: 28px;
		line-height: 1.2;
	}
	p {
		margin: 6px 0 12px;
		font-weight: 600;
		font-size: 18px;
		line-height: 1.35;
	}
	.thanks {
		font-weight: 800;
		font-size: 22px;
	}
	.box {
		display: block;
		width: 100%;
		box-sizing: border-box;
		resize: none;
		font: inherit;
		font-weight: 700;
		font-size: 20px;
		line-height: 1.35;
		color: var(--panel-ink);
		padding: 10px 14px;
		border: 3px solid var(--accent);
		border-radius: 12px;
		background: white;
		outline: none;
	}
	.box::placeholder {
		color: var(--panel-ink);
		opacity: 0.35;
	}
	.box:read-only {
		opacity: 0.6;
	}
	.note {
		margin-top: 8px;
		font-weight: 700;
		font-size: 16px;
		color: #c2413e;
	}
	.buttons {
		display: flex;
		justify-content: flex-end;
		gap: 12px;
		margin-top: 14px;
	}
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-height: var(--tap);
		padding: 0 22px;
		border-radius: 24px;
		font-weight: 800;
		font-size: 18px;
	}
	.pill.back {
		background: rgba(0, 0, 0, 0.06);
	}
	.pill.go {
		background: var(--accent);
		color: white;
		box-shadow: 0 var(--press) 0 var(--accent-edge);
	}
	.pill.go:active {
		translate: 0 var(--press);
		box-shadow: 0 0 0 var(--accent-edge);
	}
	.pill.go.idle {
		opacity: 0.7;
	}
	.pill:active {
		transform: scale(0.97);
	}
	kbd {
		display: inline-block;
		font-family: inherit;
		font-size: 16px;
		line-height: 1.3;
		padding: 0 6px;
		border-radius: 7px;
		background: rgba(0, 0, 0, 0.1);
		box-shadow: inset 0 -2px 0 rgba(0, 0, 0, 0.12);
	}
	.go kbd {
		background: rgba(255, 255, 255, 0.25);
	}
	/* A phone held sideways: the card is short, so everything is a little smaller. */
	@media (max-height: 560px) {
		.shade {
			padding-top: calc(8px + var(--safe-top));
			padding-bottom: calc(8px + var(--safe-bottom));
		}
		.card {
			padding: 12px 18px 12px;
		}
		.heading {
			font-size: 22px;
		}
		p {
			margin: 4px 0 8px;
			font-size: 16px;
		}
		.box {
			font-size: 18px;
			padding: 6px 12px;
		}
		.buttons {
			margin-top: 10px;
		}
	}
</style>
