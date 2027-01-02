import { doorDate, type FestivalId } from '@mathgame/engine';
import { language, t, type ParamValue } from '../copy';

/** What each festival words its own way: the same keys under every one ([[PRODUCT]] §4 "The holidays"). */
export type FestivalKey =
	| 'button'
	| 'key'
	| 'intro'
	| 'doneToday'
	| 'doneAll'
	| 'notYet'
	| 'count'
	| 'story'
	| 'opened'
	| 'again'
	| 'title'
	| 'how'
	| 'skin'
	| 'howSkin'
	| 'later'
	| 'behind'
	| 'tally'
	| 'keys'
	| 'touch';

/** A festival's words: the Christmas calendar's own, or the holiday's. */
export function festivalWords(
	id: FestivalId,
	key: FestivalKey,
	params?: Record<string, ParamValue>
): string {
	return t(id === 'christmas' ? `doctor.calendar.${key}` : `doctor.holidays.${id}.${key}`, params);
}

/**
 * The weekday door `door` of the festival up on `today` opens, as a sentence
 * names it: "Thursday", "torsdag". A holiday's doors are a week at most, so
 * the weekday alone says which day.
 */
export function doorDay(today: string, door: number): string {
	const [year, month, day] = doorDate(today, door).split('-').map(Number) as [
		number,
		number,
		number
	];
	return new Intl.DateTimeFormat(language.current, { weekday: 'long' }).format(
		new Date(year, month - 1, day)
	);
}
