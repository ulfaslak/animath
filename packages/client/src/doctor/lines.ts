import type { AnimalInstance, FestivalId, ItemId, LandId } from '@mathgame/engine';
import { language, t, type ParamValue } from '../copy';
import { doorDay, festivalWords } from './festival';
import { itemWords } from '../items';
import { moneyWords } from '../money';
import { animalWords, nameOf } from '../names';

/**
 * What the doctor says, as data: on the card, and as the player leaves. The
 * client chooses a line from the doctor's events (the engine says nothing),
 * keeps it in state as one of these, and words it with `doctorWords` when it
 * is shown, in the language on screen (DECISIONS § Copy and languages). An
 * animal travels as itself, so its name is worded at display time too.
 */
export type DoctorLine =
	/** The card opens, with someone hurt or nobody; `quest`: he has a quest for the kid too. */
	| { say: 'hello' | 'helloAllFit'; quest?: true }
	/** The quest he offers is on the card: does the kid want it? */
	| { say: 'questAsk' }
	| { say: 'questTaken' }
	/** The quest under way picked: `left` right answers to go. */
	| { say: 'questOn'; left: number }
	/** A healing puzzle for `animal`, which heals `others` more of its species too. */
	| { say: 'letsHelp'; animal: AnimalInstance; others: number }
	/** A healing puzzle missed: another one comes. */
	| { say: 'notQuite' }
	/** A token sum missed: the same one stays. */
	| { say: 'tryAgain' }
	| { say: 'healed'; animal: AnimalInstance; others: number; someoneStillHurt: boolean }
	/** The home tab: why wild animals are grumpy. */
	| { say: 'homeIntro' }
	/** The confirm before a hand-over. */
	| { say: 'homeSure' }
	/** A hand-over's token sum is up. */
	| { say: 'homeCount' }
	| { say: 'wentHome'; animals: readonly AnimalInstance[] }
	| { say: 'tokensGiven'; amount: number; tokens: number }
	| { say: 'shopIntro'; empty: boolean }
	/** A purchase's token sum is up. */
	| { say: 'shopCount' }
	| { say: 'bought'; itemId: ItemId; tokens: number }
	/** The fly tab: every trip costs one puzzle. */
	| { say: 'flyIntro' }
	/**
	 * A locked land picked: catch one of each of land `from`'s `of` animals
	 * to go on; `caught` of them are, so far.
	 */
	| { say: 'flyLocked'; land: LandId; from: LandId; caught: number; of: number; all: boolean }
	/** The fare to `land` is up. */
	| { say: 'fareCount'; land: LandId }
	/** The surprise trip, for the animals caught in `from`: every kind there is (`all`), or as many as it asks. */
	| { say: 'surprise'; from: LandId; all: boolean }
	/** The ask tab: a puzzle for an animal not caught yet. */
	| { say: 'askIntro' }
	/** The ask tab, or its row picked, with every animal of `land` caught. */
	| { say: 'askAllCaught'; land: LandId }
	/** The druid's puzzle is up. */
	| { say: 'askCount' }
	/** The druid told about `speciesId`, which lives in `land`. */
	| { say: 'told'; speciesId: string; land: LandId }
	/** The calendar's card, with a door whose day has come still shut. */
	| { say: 'calendarIntro'; festival: FestivalId }
	/** Every door so far is open: `all`, from Christmas Eve on, all 24. */
	| { say: 'calendarDone'; festival: FestivalId; all: boolean }
	/** A door whose day has not come picked: it opens on its own day. */
	| { say: 'doorNotYet'; festival: FestivalId; door: number; today: string | null }
	/** A door's puzzle is up. */
	| { say: 'doorCount'; festival: FestivalId; door: number }
	/** Door `door` opened: `speciesId` was behind it. */
	| { say: 'doorOpened'; festival: FestivalId; door: number; speciesId: string }
	/** A door opened before, picked again: `speciesId` is behind it. */
	| { say: 'doorAgain'; festival: FestivalId; door: number; speciesId: string }
	/** The skin a door won is on the card. */
	| { say: 'doorSkin'; festival: FestivalId }
	| { say: 'goodbye' };

export function doctorWords(line: DoctorLine): string {
	switch (line.say) {
		case 'hello':
			return t(line.quest ? 'doctor.helloQuest' : 'doctor.hello');
		case 'helloAllFit':
			return t(line.quest ? 'doctor.helloAllFitQuest' : 'doctor.helloAllFit');
		case 'questAsk':
			return t('doctor.quest.ask');
		case 'questTaken':
			return t('doctor.quest.taken');
		case 'questOn':
			return t('doctor.quest.left', { count: line.left });
		case 'letsHelp':
			return line.others > 0
				? t('doctor.letsHelpMore', { animal: animalWords(line.animal), others: line.others })
				: t('doctor.letsHelp', { animal: animalWords(line.animal) });
		case 'notQuite':
			return t('doctor.notQuite');
		case 'tryAgain':
			return t('doctor.tryAgain');
		case 'healed': {
			const animal = animalWords(line.animal);
			const others = line.others;
			if (others > 0) {
				return line.someoneStillHurt
					? t('doctor.healedMoreNext', { animal, others })
					: t('doctor.healedMoreAll', { animal, others });
			}
			return line.someoneStillHurt
				? t('doctor.healedNext', { animal })
				: t('doctor.healedAll', { animal });
		}
		case 'homeIntro':
			return t('doctor.home.intro');
		case 'homeSure':
			return t('doctor.home.sure');
		case 'homeCount':
			return t('doctor.home.count', { money: moneyWords() });
		case 'wentHome': {
			const [first] = line.animals;
			if (line.animals.length === 1 && first) {
				return t('doctor.home.wentHomeOne', { animal: animalWords(first) });
			}
			return line.animals.length <= NAMES_LISTED
				? t('doctor.home.wentHomeFew', { names: namesOf(line.animals) })
				: t('doctor.home.wentHomeMany', { many: line.animals.length });
		}
		case 'tokensGiven':
			return t('doctor.home.tokensGiven', {
				amount: line.amount,
				count: line.tokens,
				money: moneyWords()
			});
		case 'shopIntro':
			return line.empty
				? t('doctor.shop.introEmpty')
				: t('doctor.shop.intro', { money: moneyWords() });
		case 'shopCount':
			return t('doctor.shop.count', { money: moneyWords() });
		case 'bought':
			return t('doctor.shop.bought', {
				item: itemWords(line.itemId),
				count: line.tokens,
				money: moneyWords()
			});
		case 'flyIntro':
			return t('doctor.fly.intro');
		case 'flyLocked':
			return t(line.all ? 'doctor.fly.locked' : 'doctor.fly.lockedSome', {
				land: t(`lands.${line.land}.inLine`),
				from: t(`lands.${line.from}.inLine`),
				of: line.of,
				caught: line.caught
			});
		case 'surprise':
			return t(line.all ? 'doctor.surprise.line' : 'doctor.surprise.lineSome', {
				from: t(`lands.${line.from}.inLine`)
			});
		case 'fareCount':
			return t('doctor.fly.count', { land: t(`lands.${line.land}.inLine`) });
		case 'askIntro':
			return t('doctor.ask.intro');
		case 'askAllCaught':
			return t('doctor.ask.allCaught', { land: t(`lands.${line.land}.inLine`) });
		case 'askCount':
			return t('doctor.ask.count');
		case 'told':
			return t('doctor.ask.told', {
				land: t(`lands.${line.land}.inLine`),
				animal: animalWords({ speciesId: line.speciesId })
			});
		case 'calendarDone':
			return festivalWords(line.festival, line.all ? 'doneAll' : 'doneToday');
		case 'calendarIntro':
			return festivalWords(line.festival, 'intro');
		case 'doorNotYet':
			return festivalWords(line.festival, 'notYet', {
				door: line.door,
				day: line.today === null ? '' : doorDay(line.today, line.door)
			});
		case 'doorCount':
			return festivalWords(line.festival, 'count', { door: line.door });
		case 'doorOpened':
			return festivalWords(line.festival, 'opened', {
				door: line.door,
				animal: animalWords({ speciesId: line.speciesId })
			});
		case 'doorAgain':
			return festivalWords(line.festival, 'again', {
				door: line.door,
				animal: animalWords({ speciesId: line.speciesId })
			});
		case 'doorSkin':
			return festivalWords(line.festival, 'skin');
		case 'goodbye':
			return t('doctor.goodbye');
	}
}

/** Up to this many animals going home are named; more are counted. */
export const NAMES_LISTED = 3;

/**
 * Animals as the language lists them, as a `{names.form}` param: `name`, the
 * way a call or a label names them ("Pip, Fox and Rabbit", "Pip, Ræv og
 * Kanin"), and `the`, the way a Danish sentence does ("Pip, ræven og
 * kaninen"). A nickname stands for both.
 */
export function namesOf(animals: readonly AnimalInstance[]): ParamValue {
	const list = (words: string[]) =>
		new Intl.ListFormat(language.current, { type: 'conjunction' }).format(words);
	return {
		name: list(animals.map(nameOf)),
		the: list(animals.map((a) => a.nickname ?? t(`species.${a.speciesId}.the`)))
	};
}
