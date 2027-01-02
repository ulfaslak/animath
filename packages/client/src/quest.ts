import { getAnimal, type QuestWay, type LandId } from '@mathgame/engine';
import { levelWord } from './battle/menu';
import { t } from './copy';
import { animalWords } from './names';

/**
 * Where a quest's puzzles are met, in words (the engine's `questWay`): which
 * animal asks for them, with which attack, on which level; one to catch when
 * nobody on the team does. Null when the kind is one no animal asks.
 */
export function questHow(way: (QuestWay & { mine: boolean; land: LandId }) | null, here: LandId) {
	if (way === null || !getAnimal(way.speciesId)) return null;
	const words = {
		animal: animalWords({ speciesId: way.speciesId }),
		attack: t(`species.${way.speciesId}.attacks.${way.attackId}`),
		level: levelWord(way.level)
	};
	if (way.mine) return t('doctor.quest.how', words);
	if (way.land === here) return t('doctor.quest.howCatch', words);
	return t('doctor.quest.howFar', { ...words, land: t(`lands.${way.land}.inLine`) });
}
