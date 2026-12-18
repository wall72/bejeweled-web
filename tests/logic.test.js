const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../logic.js');

// Builds an 8x8 board from row strings of digits.
const boardFrom = rows => rows.join('').split('').map(Number);

// A quiet board with no matches (checkerboard of 0/1 shifted per row pair).
const quiet = () => boardFrom([
    '01010101', '10101010', '01010101', '10101010',
    '01010101', '10101010', '01010101', '10101010'
]);

test('generateBoard: 1000 boards per mode have no initial matches and a possible move', () => {
    for (const types of [7, 8]) {
        const rng = L.mulberry32(12345 + types);
        let minMoves = Infinity, totalMoves = 0;
        for (let i = 0; i < 1000; i++) {
            const board = L.generateBoard(types, rng);
            assert.equal(board.length, 64);
            assert.ok(board.every(g => g >= 0 && g < types));
            assert.equal(L.findMatches(board).cells.length, 0, 'initial match dealt');
            const moves = L.possibleMoves(board).length;
            assert.ok(moves >= 1, 'no possible move dealt');
            minMoves = Math.min(minMoves, moves);
            totalMoves += moves;
        }
        console.log(`types=${types}: 1000 boards ok, possible moves min=${minMoves} avg=${(totalMoves / 1000).toFixed(1)}`);
    }
});

test('findMatches detects horizontal and vertical runs incl. 4 and 5', () => {
    const board = quiet();
    // Horizontal 4 on row 0, vertical 5 in column 7 (rows 2-6), overlapping nothing.
    [0, 1, 2, 3].forEach(c => { board[L.idx(0, c)] = 5; });
    [2, 3, 4, 5, 6].forEach(r => { board[L.idx(r, 7)] = 6; });
    const matches = L.findMatches(board);
    const lengths = matches.groups.map(g => g.length).sort();
    assert.deepEqual(lengths, [4, 5]);
    assert.equal(matches.cells.length, 9);
});

test('findMatches counts an L-shape gem once but keeps both groups', () => {
    const board = quiet();
    // Row 0: 3 3 3 ; column 0 rows 0-2: 3 3 3 -> corner shared.
    board[L.idx(0, 0)] = board[L.idx(0, 1)] = board[L.idx(0, 2)] = 3;
    board[L.idx(1, 0)] = board[L.idx(2, 0)] = 3;
    const matches = L.findMatches(board);
    assert.equal(matches.groups.length, 2);
    assert.equal(matches.cells.length, 5);
});

test('trySwap rejects non-adjacent and matchless swaps, accepts a matching swap', () => {
    const board = quiet();
    assert.equal(L.trySwap(board, 0, 2), null, 'not adjacent');
    assert.equal(L.trySwap(board, 0, 64), null, 'off board');
    assert.equal(L.trySwap(board, 0, 1), null, 'checkerboard swap makes no match');

    const setup = boardFrom([
        '00120123', '34563456', '45634563', '56345634',
        '63456345', '34563456', '45634563', '56345634'
    ]);
    // Swap (0,2)=1 with (0,3)=2 -> 0 0 2 ... no. Swap (0,3) down is 6. Use crafted:
    const crafted = quiet();
    crafted[L.idx(0, 0)] = 2; crafted[L.idx(0, 1)] = 2; crafted[L.idx(1, 2)] = 2; crafted[L.idx(1, 3)] = 3;
    // (0,2) is 0 in quiet board; swapping (0,2)<->(1,2) puts 2 at (0,2): row0 = 2 2 2.
    const result = L.trySwap(crafted, L.idx(0, 2), L.idx(1, 2));
    assert.ok(result);
    assert.deepEqual(result.matches.cells, [0, 1, 2]);
    assert.equal(setup.length, 64); // fixture sanity
});

test('scoreForMatches: 10/gem + 4/5 bonuses, times cascade level', () => {
    const m = (cells, lengths) => ({
        cells: Array.from({ length: cells }, (_, i) => i),
        groups: lengths.map(length => ({ cells: [], length, horizontal: true }))
    });
    assert.equal(L.scoreForMatches(m(3, [3]), 1), 30);
    assert.equal(L.scoreForMatches(m(4, [4]), 1), 40 + 40);
    assert.equal(L.scoreForMatches(m(5, [5]), 1), 50 + 100);
    assert.equal(L.scoreForMatches(m(6, [6]), 1), 60 + 150);
    assert.equal(L.scoreForMatches(m(5, [3, 3]), 1), 50, 'L-shape: 5 gems, no bonus');
    assert.equal(L.scoreForMatches(m(3, [3]), 3), 90, 'cascade level multiplies');
});

test('resolveBoard clears, drops and refills; score and cascades add up', () => {
    const board = quiet();
    board[L.idx(7, 0)] = board[L.idx(7, 1)] = board[L.idx(7, 2)] = 4;
    const before = board.slice();
    const result = L.resolveBoard(board, 7, L.mulberry32(7));
    assert.deepEqual(board, before, 'input not mutated');
    assert.ok(result.cascades >= 1);
    assert.equal(result.steps[0].level, 1);
    assert.equal(result.score, result.steps.reduce((s, step) => s + step.score, 0));
    assert.equal(result.board.length, 64);
    assert.ok(result.board.every(g => g >= 0 && g < 7), 'no holes left');
    assert.equal(L.findMatches(result.board).cells.length, 0, 'settled board has no matches');
});

test('resolveBoard on a quiet board scores nothing', () => {
    const result = L.resolveBoard(quiet(), 7, L.mulberry32(1));
    assert.equal(result.score, 0);
    assert.equal(result.cascades, 0);
});

test('shuffleBoard guarantees no matches and a possible move, keeping the same gems', () => {
    const rng = L.mulberry32(99);
    for (let i = 0; i < 200; i++) {
        const board = L.generateBoard(7, rng);
        const shuffled = L.shuffleBoard(board, 7, rng);
        assert.equal(L.findMatches(shuffled).cells.length, 0);
        assert.ok(L.hasPossibleMove(shuffled));
        const count = b => b.reduce((acc, g) => (acc[g] = (acc[g] || 0) + 1, acc), {});
        assert.deepEqual(count(shuffled), count(board), 'same gem multiset');
    }
});

test('possibleMoves/hint only offer swaps that really match', () => {
    const rng = L.mulberry32(4242);
    for (let i = 0; i < 100; i++) {
        const board = L.generateBoard(8, rng);
        for (const move of L.possibleMoves(board)) {
            assert.ok(L.areAdjacent(move.a, move.b));
            assert.ok(L.trySwap(board, move.a, move.b));
        }
        const hint = L.findHint(board);
        assert.ok(hint && L.trySwap(board, hint.a, hint.b));
    }
});

test('simulated greedy play: 1000 swaps across modes always settle playable or shufflable', () => {
    for (const types of [7, 8]) {
        const rng = L.mulberry32(777 + types);
        let board = L.generateBoard(types, rng);
        let shuffles = 0, totalScore = 0, maxCascade = 0;
        for (let move = 0; move < 1000; move++) {
            const hint = L.findHint(board);
            if (!hint) {
                board = L.shuffleBoard(board, types, rng);
                shuffles++;
                continue;
            }
            const swapped = L.trySwap(board, hint.a, hint.b);
            const resolved = L.resolveBoard(swapped.board, types, rng);
            board = resolved.board;
            totalScore += resolved.score;
            maxCascade = Math.max(maxCascade, resolved.cascades);
            assert.equal(L.findMatches(board).cells.length, 0);
        }
        console.log(`types=${types}: 1000 greedy swaps, shuffles=${shuffles}, avg score/swap=${(totalScore / 1000).toFixed(1)}, max cascade=${maxCascade}`);
    }
});

test('leaderboard: score descending, per mode, top 20, malformed rows dropped', () => {
    const entry = (name, mode, score, timestamp) => ({ name, mode, score, timestamp, date: new Date(timestamp).toISOString() });
    const entries = L.normalizeEntries([
        entry('a', 'normal', 100, 1), entry('b', 'normal', 300, 2),
        entry('c', 'normal', 300, 3), entry('h', 'hard', 50, 4),
        entry('x', 'easy', 999, 5), entry('y', 'normal', -1, 6), null, 'junk'
    ]);
    assert.deepEqual(L.entriesForMode(entries, 'normal').map(e => e.name), ['c', 'b', 'a']);
    assert.deepEqual(L.entriesForMode(entries, 'hard').map(e => e.name), ['h']);

    const many = Array.from({ length: 30 }, (_, i) => entry(`p${i}`, 'normal', i, i + 1));
    const top = L.entriesForMode(L.normalizeEntries(many), 'normal');
    assert.equal(top.length, 20);
    assert.equal(top[0].score, 29);

    const added = L.addLeaderboardEntry(entries, entry('new', 'normal', 400, 10));
    assert.equal(L.entriesForMode(added, 'normal')[0].name, 'new');
});

test('sanitizePlayerName trims, collapses space, strips controls, caps at 12', () => {
    assert.equal(L.sanitizePlayerName('  민수  철수 '), '민수 철수');
    assert.equal(L.sanitizePlayerName('a\u0007b'), 'a b');
    assert.equal(L.sanitizePlayerName('x'.repeat(40)).length, 12);
    assert.equal(L.sanitizePlayerName(42), '');
});

test('formatSeconds', () => {
    assert.equal(L.formatSeconds(0), '0:00');
    assert.equal(L.formatSeconds(60), '1:00');
    assert.equal(L.formatSeconds(9.9), '0:09');
});
