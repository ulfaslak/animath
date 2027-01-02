/** A species' two colours: its fur, and the accent of the part that makes its silhouette read. */
export type SpeciesColors = { fur: number; accent: number };

/** Colours beyond those two, by species and part: a puffin's yellow stripe on its beak. */
export type AnimalDetails = Readonly<Record<string, Readonly<Record<string, number>>>>;
