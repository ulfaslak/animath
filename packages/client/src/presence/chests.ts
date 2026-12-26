import {
	MAX_WIRE_COORD,
	sameChest,
	type ChestMessage,
	type ChestRef,
	type ClientMessage,
	type Intent
} from '@mathgame/engine';

/**
 * Who opened a treasure chest first, from the page's side ([[ARCHITECTURE]] §
 * The shared landscape). The kid's right answer asks the server (`open`), and
 * its word goes to the authority (`chest-word`). A kid never waits long for
 * it: with no server, or no answer within `WORD_SECONDS`, the word is `none`,
 * the chest is theirs, and the server is told once it can be heard. Chests
 * opened that way are told one at a time; whoever turns out to have been
 * first, nothing is taken back.
 */
export const WORD_SECONDS = 4;
/** An answer about a chest opened offline that takes longer is not coming: asked again after `AGAIN_SECONDS`. */
const ANSWER_SECONDS = 10;
const AGAIN_SECONDS = 30;

type Word = Intent & { type: 'chest-word' };

export interface ChestClaimsDeps {
	/** The socket can carry a message now. */
	online(): boolean;
	/** Not now, but the page is on its way back to the server: a claim waits its time out for it. */
	coming(): boolean;
	send(message: ClientMessage): boolean;
	/** The word on a chest, to the authority. */
	tell(word: Word): void;
	/** The chests opened that the server is still to hear of. */
	owed(): readonly ChestRef[];
	/** Seconds. */
	now(): number;
}

const onWire = ({ x, y }: ChestRef): boolean =>
	Math.abs(x) <= MAX_WIRE_COORD && Math.abs(y) <= MAX_WIRE_COORD;

export class ChestClaims {
	/** Chests just solved, whose kid waits for the word. */
	private claims: { chest: ChestRef; until: number; sent: boolean }[] = [];
	private telling: { chest: ChestRef; until: number } | null = null;
	private tellAgainAt = 0;

	constructor(private readonly deps: ChestClaimsDeps) {}

	/** Another game, or none: nobody waits any more. */
	clear(): void {
		this.claims = [];
		this.telling = null;
	}

	claim(chest: ChestRef): void {
		this.claims.push({ chest, until: this.deps.now() + WORD_SECONDS, sent: false });
	}

	/** A new socket: what the old one was asked is asked again. */
	connected(): void {
		for (const c of this.claims) c.sent = false;
		this.telling = null;
		this.tellAgainAt = 0;
	}

	/** The server's word on a chest: true when it answers this page, false for one somebody else just opened. */
	receive(m: ChestMessage): boolean {
		const chest: ChestRef = { land: m.land, world: m.world, x: m.x, y: m.y };
		const claim = this.claims.find((c) => sameChest(c.chest, chest));
		const told = this.telling !== null && sameChest(this.telling.chest, chest);
		if (!claim && !told) {
			// Late, after the kid was let open it: still the word on it.
			if (!this.deps.owed().some((c) => sameChest(c, chest))) return false;
		}
		if (claim) this.claims = this.claims.filter((c) => c !== claim);
		if (told) this.telling = null;
		if (m.word === 'wait') {
			this.tellAgainAt = this.deps.now() + (m.wait ?? 0) / 1000;
			if (claim) this.deps.tell({ type: 'chest-word', chest, word: 'none' });
			return true;
		}
		const by = m.word === 'taken' && m.name !== undefined ? { by: m.name } : {};
		this.deps.tell({ type: 'chest-word', chest, word: m.word, ...by });
		return true;
	}

	/** Every frame. */
	update(): void {
		const now = this.deps.now();
		const online = this.deps.online();
		for (const c of [...this.claims]) {
			if ((!online && !this.deps.coming()) || now > c.until || !onWire(c.chest)) {
				this.claims = this.claims.filter((other) => other !== c);
				this.deps.tell({ type: 'chest-word', chest: c.chest, word: 'none' });
			}
		}
		if (!online) {
			this.telling = null;
			return;
		}
		// One at a time: the server drops a second one asked while it looks at the first.
		const first = this.claims[0];
		if (first) {
			if (!first.sent && this.telling === null) first.sent = this.ask(first.chest);
			return;
		}
		if (this.telling && now > this.telling.until) {
			this.telling = null;
			this.tellAgainAt = now + AGAIN_SECONDS;
		}
		if (this.telling || now < this.tellAgainAt) return;
		const owed = this.deps.owed().find(onWire);
		if (owed && this.ask(owed)) this.telling = { chest: owed, until: now + ANSWER_SECONDS };
	}

	private ask({ land, world, x, y }: ChestRef): boolean {
		return this.deps.send({ t: 'open', land, world, x, y });
	}
}
