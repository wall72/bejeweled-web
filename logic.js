// Pure Bejeweled logic: board generation, swaps, matches, cascades, scoring,
// shuffle and leaderboard helpers. No DOM here; game.js owns rendering/input.
// Board is a flat array of SIZE*SIZE gem types (0..types-1), row-major.
(function (root, factory) {
    const api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.BejeweledLogic = api;
})(typeof self !== 'undefined' ? self : this, function () {
    const SIZE = 8;
    const GAME_SECONDS = 60;
    const HINT_LIMIT = 3;
    const MODES = { normal: { types: 7 }, hard: { types: 8 } };
    const DEFAULT_PLAYER_NAME = '익명';
    const NAME_MAX = 12;
    const LEADERBOARD_LIMIT = 20; // per mode
    const MAX_SCORE = 1000000;

    const idx = (r, c) => r * SIZE + c;
    const rowOf = i => Math.floor(i / SIZE);
    const colOf = i => i % SIZE;
    const inBoard = i => Number.isInteger(i) && i >= 0 && i < SIZE * SIZE;
    const areAdjacent = (a, b) =>
        inBoard(a) && inBoard(b) &&
        Math.abs(rowOf(a) - rowOf(b)) + Math.abs(colOf(a) - colOf(b)) === 1;

    // Deterministic RNG for tests/simulations; the game passes Math.random.
    function mulberry32(seed) {
        let s = seed >>> 0;
        return function () {
            s = (s + 0x6D2B79F5) >>> 0;
            let t = s;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    // All horizontal/vertical runs of 3+ equal gems.
    // Returns { cells: sorted unique indices, groups: [{cells, length, horizontal}] }.
    function findMatches(board) {
        const groups = [];
        const cellSet = new Set();
        const scan = horizontal => {
            for (let line = 0; line < SIZE; line++) {
                let runStart = 0;
                for (let pos = 1; pos <= SIZE; pos++) {
                    const at = p => horizontal ? idx(line, p) : idx(p, line);
                    const same = pos < SIZE && board[at(pos)] === board[at(runStart)] && board[at(pos)] >= 0;
                    if (!same) {
                        const length = pos - runStart;
                        if (length >= 3 && board[at(runStart)] >= 0) {
                            const cells = [];
                            for (let p = runStart; p < pos; p++) cells.push(at(p));
                            groups.push({ cells, length, horizontal });
                            cells.forEach(i => cellSet.add(i));
                        }
                        runStart = pos;
                    }
                }
            }
        };
        scan(true);
        scan(false);
        return { cells: [...cellSet].sort((a, b) => a - b), groups };
    }

    function swapped(board, a, b) {
        const next = board.slice();
        [next[a], next[b]] = [next[b], next[a]];
        return next;
    }

    // Every adjacent swap that creates a match: [{a, b}] with a < b.
    function possibleMoves(board) {
        const moves = [];
        for (let i = 0; i < SIZE * SIZE; i++) {
            for (const j of [i + 1, i + SIZE]) {
                if (!areAdjacent(i, j) || board[i] === board[j]) continue;
                if (findMatches(swapped(board, i, j)).cells.length > 0) moves.push({ a: i, b: j });
            }
        }
        return moves;
    }

    const hasPossibleMove = board => possibleMoves(board).length > 0;
    const findHint = board => possibleMoves(board)[0] || null;

    // A fresh board with no ready-made matches and at least one possible move.
    function generateBoard(types, rng = Math.random) {
        for (let attempt = 0; attempt < 1000; attempt++) {
            const board = new Array(SIZE * SIZE);
            for (let r = 0; r < SIZE; r++) {
                for (let c = 0; c < SIZE; c++) {
                    const banned = new Set();
                    if (c >= 2 && board[idx(r, c - 1)] === board[idx(r, c - 2)]) banned.add(board[idx(r, c - 1)]);
                    if (r >= 2 && board[idx(r - 1, c)] === board[idx(r - 2, c)]) banned.add(board[idx(r - 1, c)]);
                    let gem;
                    do { gem = Math.floor(rng() * types); } while (banned.has(gem));
                    board[idx(r, c)] = gem;
                }
            }
            if (hasPossibleMove(board)) return board;
        }
        throw new Error('could not generate a playable board');
    }

    // Score for one cascade step. Formula (also in README / How to Play):
    //   (10 per cleared gem + match bonus) x cascade level
    //   match bonus per run: 4 gems = +40, 5 gems = +100, 6+ = +100 + 50 per extra gem.
    // A gem in both a horizontal and a vertical run (L/T shape) scores once,
    // but each run earns its own bonus.
    function scoreForMatches(matches, level) {
        let bonus = 0;
        for (const group of matches.groups) {
            if (group.length === 4) bonus += 40;
            else if (group.length >= 5) bonus += 100 + 50 * (group.length - 5);
        }
        return (matches.cells.length * 10 + bonus) * level;
    }

    // Validates a swap. Returns the swapped board plus its first matches, or
    // null when the swap is illegal (not adjacent / creates no match).
    function trySwap(board, a, b) {
        if (!areAdjacent(a, b)) return null;
        const next = swapped(board, a, b);
        const matches = findMatches(next);
        return matches.cells.length ? { board: next, matches } : null;
    }

    // Clears matches, applies gravity and refills, repeating while cascades
    // keep matching. Returns the settled board, total score and per-step
    // detail [{level, cells, groups, score, boardAfter}] for animation.
    // The input board is not mutated.
    function resolveBoard(board, types, rng = Math.random) {
        let current = board.slice();
        const steps = [];
        let totalScore = 0;
        for (let level = 1; ; level++) {
            const matches = findMatches(current);
            if (!matches.cells.length) break;
            const score = scoreForMatches(matches, level);
            totalScore += score;
            const cleared = current.slice();
            matches.cells.forEach(i => { cleared[i] = -1; });
            const settled = cleared.slice();
            for (let c = 0; c < SIZE; c++) {
                const stack = [];
                for (let r = SIZE - 1; r >= 0; r--) {
                    if (cleared[idx(r, c)] >= 0) stack.push(cleared[idx(r, c)]);
                }
                for (let r = SIZE - 1; r >= 0; r--) {
                    settled[idx(r, c)] = stack.length ? stack.shift() : Math.floor(rng() * types);
                }
            }
            steps.push({ level, cells: matches.cells, groups: matches.groups, score, boardBefore: current, cleared, boardAfter: settled });
            current = settled;
        }
        return { board: current, score: totalScore, cascades: steps.length, steps };
    }

    // Rearranges the same gems until the board has no matches and a possible
    // move. Falls back to a fresh board if shuffling keeps failing.
    function shuffleBoard(board, types, rng = Math.random) {
        for (let attempt = 0; attempt < 1000; attempt++) {
            const next = board.slice();
            for (let i = next.length - 1; i > 0; i--) {
                const j = Math.floor(rng() * (i + 1));
                [next[i], next[j]] = [next[j], next[i]];
            }
            if (!findMatches(next).cells.length && hasPossibleMove(next)) return next;
        }
        return generateBoard(types, rng);
    }

    function sanitizePlayerName(raw) {
        if (typeof raw !== 'string') return '';
        return raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
    }

    function isValidEntry(entry) {
        return Boolean(entry) && typeof entry === 'object'
            && Object.prototype.hasOwnProperty.call(MODES, entry.mode)
            && Number.isInteger(entry.score) && entry.score >= 0 && entry.score <= MAX_SCORE
            && Number.isFinite(entry.timestamp) && entry.timestamp > 0;
    }

    // Score descending, newest first on ties.
    function compareEntries(a, b) {
        return (b.score - a.score) || (b.timestamp - a.timestamp);
    }

    function normalizeEntries(raw) {
        if (!Array.isArray(raw)) return [];
        const clean = raw.filter(isValidEntry).map(entry => ({
            name: sanitizePlayerName(entry.name) || DEFAULT_PLAYER_NAME,
            mode: entry.mode,
            score: entry.score,
            date: typeof entry.date === 'string' ? entry.date : new Date(entry.timestamp).toISOString(),
            timestamp: entry.timestamp
        })).sort(compareEntries);
        const result = [];
        for (const mode of Object.keys(MODES)) {
            result.push(...clean.filter(entry => entry.mode === mode).slice(0, LEADERBOARD_LIMIT));
        }
        return result;
    }

    function entriesForMode(entries, mode) {
        return normalizeEntries(entries).filter(entry => entry.mode === mode);
    }

    function addLeaderboardEntry(entries, entry) {
        return normalizeEntries([...(Array.isArray(entries) ? entries : []), entry]);
    }

    function formatSeconds(totalSeconds) {
        const sec = Math.max(0, Math.floor(totalSeconds));
        return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    }

    return {
        SIZE, GAME_SECONDS, HINT_LIMIT, MODES, DEFAULT_PLAYER_NAME, NAME_MAX,
        LEADERBOARD_LIMIT, MAX_SCORE,
        idx, rowOf, colOf, areAdjacent, mulberry32,
        findMatches, possibleMoves, hasPossibleMove, findHint,
        generateBoard, scoreForMatches, trySwap, resolveBoard, shuffleBoard,
        sanitizePlayerName, normalizeEntries, entriesForMode, addLeaderboardEntry,
        formatSeconds
    };
});
