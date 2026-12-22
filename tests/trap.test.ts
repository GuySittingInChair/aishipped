import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCRIPT, resultAt, reelsFor, median, trapStats } from '../src/lib/trap.ts';
import data from '../src/data/misjudgment.json' with { type: 'json' };

test('the first pull always wins and the script repeats', () => {
	assert.equal(resultAt(0), 'win');
	assert.equal(resultAt(SCRIPT.length), 'win');
	assert.equal(resultAt(SCRIPT.length + 1), 'near');
});
test('reels show what the script says, for every pull', () => {
	const sym = ['a', 'b', 'c', 'd', 'e'];
	for (let n = 0; n < 60; n++) {
		const r = resultAt(n), kinds = new Set(reelsFor(r, n, sym)).size;
		assert.equal(kinds, { win: 1, near: 2, loss: 3 }[r]);
	}
});
test('median and stats', () => {
	assert.equal(median([]), null);
	assert.equal(median([3, 1, 2]), 2);
	assert.equal(median([4, 1, 2, 3]), 2.5);
	const s = trapStats([{ result: 'win', wait: 900 }, { result: 'near', wait: 400 }, { result: 'loss', wait: null }]);
	assert.deepEqual([s.pulls, s.wins, s.near, s.losses, s.nearWait, s.lossWait, s.enough], [3, 1, 1, 1, 400, null, false]);
});
test('all 25 tendencies are there, numbered in order, each with a use and a guard', () => {
	assert.deepEqual(data.map((d) => d.n), Array.from({ length: 25 }, (_, i) => i + 1));
	for (const d of data) assert.ok(d.name && d.use && d.guard, d.name);
});
