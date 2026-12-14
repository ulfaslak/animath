/**
 * A kid's idea for the people who make the game: the bound the client's box
 * keeps and the server enforces, one number for both.
 */

/**
 * The most an idea may hold, in UTF-16 units (what `String.length` and a text
 * box's `maxlength` count), once trimmed and made one line. The server refuses
 * a longer one rather than cut a kid's words.
 */
export const IDEA_MAX_LENGTH = 500;
