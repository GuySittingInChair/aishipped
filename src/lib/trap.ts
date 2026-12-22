/* PLAN ─ The trap: rules and arithmetic for the fake app on /munger
   WHAT: decides what each pull shows (fixed in advance, no luck involved) and works out the receipt.
   SOURCES: [S1] Charlie Munger, The Psychology of Human Misjudgment (Poor Charlie's Almanack;
            fs.blog/great-talks/psychology-human-misjudgment). Tendency 14: near misses in slot machines.
   STEPS: 1 the script of results  2 the reels  3 the receipt's numbers
   NAMES: Result, SCRIPT, resultAt, reelsFor, Pull, median, trapStats */

// ── STEP 1: the script of results ──
// DECLARE the three things a pull can show
export type Result = 'win' | 'near' | 'loss';

// SET the order every visitor gets (chosen: a win first to hook, then uneven gaps, and near misses most often [S1])
export const SCRIPT: Result[] = ['win', 'near', 'loss', 'win', 'near', 'near', 'loss', 'near', 'win', 'loss', 'near', 'loss', 'near', 'near', 'win', 'loss'];

// FUNCTION: the result of pull number n (from 0); the script repeats when it runs out
export function resultAt(n: number): Result {
	// RETURN the line of the script this pull lands on
	return SCRIPT[n % SCRIPT.length];
}

// ── STEP 2: the reels ──
// FUNCTION: three symbols that show the result; a near miss is two alike, then the wrong one
export function reelsFor(result: Result, n: number, symbols: string[]): string[] {
	// SET three different symbols, moving along the list with each pull
	const [a, b, c] = [0, 1, 2].map((k) => symbols[(n + k) % symbols.length]);
	// IF it is a win, RETURN three alike
	if (result === 'win') return [a, a, a];
	// IF it is a near miss, RETURN two alike and one wrong
	if (result === 'near') return [a, a, b];
	// RETURN three different ones
	return [a, b, c];
}

// ── STEP 3: the receipt's numbers ──
// DECLARE one pull: what it showed, when it stopped spinning, and how long until the next press (null for the last)
export type Pull = { result: Result; wait: number | null };

// FUNCTION: the middle value of a list, or null when it is empty
export function median(xs: number[]): number | null {
	// IF there is nothing to measure, RETURN null
	if (!xs.length) return null;
	// SET a sorted copy
	const s = [...xs].sort((a, b) => a - b);
	// SET the middle position
	const m = s.length >> 1;
	// RETURN the middle one, or the average of the middle two
	return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// FUNCTION: counts and waiting times for the receipt
export function trapStats(pulls: Pull[]) {
	// SET how many pulls showed each result
	const count = (r: Result) => pulls.filter((p) => p.result === r).length;
	// SET the waits before the next press, after one kind of result
	const waits = (r: Result) => pulls.filter((p) => p.result === r && p.wait != null).map((p) => p.wait as number);
	// SET the two groups being compared
	const near = waits('near'), loss = waits('loss');
	// RETURN the numbers, and whether there are enough to compare (chosen: 3 of each; still only a hint)
	return { pulls: pulls.length, wins: count('win'), near: count('near'), losses: count('loss'), nearWait: median(near), lossWait: median(loss), enough: near.length >= 3 && loss.length >= 3 };
}
