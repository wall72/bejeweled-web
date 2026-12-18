const {
    SIZE, GAME_SECONDS, HINT_LIMIT, MODES, idx, rowOf, colOf, areAdjacent,
    generateBoard, trySwap, resolveBoard, shuffleBoard, findHint, hasPossibleMove,
    DEFAULT_PLAYER_NAME, sanitizePlayerName, normalizeEntries, entriesForMode,
    addLeaderboardEntry, formatSeconds
} = BejeweledLogic;

const REMOTE_TIMEOUT_MS = 10000;
const DEFAULT_MODE = 'normal';
const SWAP_MS = 190;
const CLEAR_MS = 240;

// localStorage keys are prefixed: GitHub Pages serves every wall72 game from one origin,
// so unprefixed keys would collide with sibling game saves.
const STORAGE_PREFIX = 'bejeweled.';

const I18N = {
    en: {
        score: 'Score', time: 'Time', best: 'Best',
        mode: 'Mode', modeNormal: 'Normal', modeHard: 'Hard',
        start: 'Start', newGame: 'New Game', records: 'Records', hint: 'Hint',
        leaderboard: 'Leaderboard', pointsUnit: 'pts',
        nameLabel: 'Enter your name to save your record',
        namePlaceholder: 'Name (max 12 characters)',
        saveRecord: 'Save Record', saveAnon: 'Save as Anonymous',
        topRecords: modeName => `Top Records — ${modeName}`,
        continue: 'Continue', close: 'Close', language: 'Language',
        howToPlay: 'How to Play', boardLabel: 'Bejeweled board',
        ready: 'Press Start — 60 seconds on the clock!',
        shuffled: 'No moves left — board shuffled!',
        hintStatus: 'Hint: swap the two highlighted gems.',
        noHint: 'No hint available right now.',
        gameOver: "Time's up!", inProgress: 'In Progress', noRecords: 'No records yet.',
        confirmNewGame: 'Discard the current game and start a new one?',
        confirmMode: 'Switching mode discards the current game. Continue?',
        status: (score, seconds) => `Score ${score}, ${seconds} seconds left.`,
        htpSwapTitle: 'Swap —',
        htpSwap: 'Swap two neighbouring gems (tap-tap, swipe, or arrow keys + Enter) to line up 3 or more of the same gem. A swap that makes no line bounces back.',
        htpScoreTitle: 'Score —',
        htpScore: '60 seconds per game. Each cleared gem is 10 points. A match of 4 adds a 40-point bonus, a match of 5 adds 100 (plus 50 per extra gem beyond 5).',
        htpCascadeTitle: 'Cascades —',
        htpCascade: 'Cleared gems drop and refill from the top. Chain reactions multiply the whole step: the second cascade scores x2, the third x3, and so on.',
        htpModeTitle: 'Modes —',
        htpMode: 'Normal uses 7 gem types, Hard uses 8, so matches are rarer. Records are kept separately for each mode, highest score first.',
        htpAssistTitle: 'Hint & Shuffle —',
        htpAssist: 'Hints (3 per game) highlight a possible swap. If no swap can make a match, the board shuffles itself automatically.',
        loading: 'Loading server records…', submitting: 'Saving your record…',
        offline: 'Cannot reach the server. Showing records from this device.',
        saveFailed: 'Could not save to the server. Saved on this device only.',
        saved: 'Record saved.'
    },
    ko: {
        score: '점수', time: '시간', best: '최고',
        mode: '모드', modeNormal: '보통', modeHard: '어려움',
        start: '시작', newGame: '새 게임', records: '기록 보기', hint: '힌트',
        leaderboard: '리더보드', pointsUnit: '점',
        nameLabel: '이름을 입력해 기록을 저장하세요',
        namePlaceholder: '이름 (최대 12자)',
        saveRecord: '기록 저장', saveAnon: '익명으로 저장',
        topRecords: modeName => `상위 기록 — ${modeName}`,
        continue: '계속하기', close: '닫기', language: '언어',
        howToPlay: '게임 방법', boardLabel: '비주얼드 보드',
        ready: '시작 버튼을 누르세요 — 60초 승부!',
        shuffled: '가능한 수가 없어 보드를 섞었습니다!',
        hintStatus: '힌트: 강조된 두 보석을 바꾸세요.',
        noHint: '지금은 힌트를 쓸 수 없습니다.',
        gameOver: '시간 종료!', inProgress: '진행 중', noRecords: '기록이 없습니다.',
        confirmNewGame: '진행 중인 게임을 버리고 새 게임을 시작할까요?',
        confirmMode: '모드를 바꾸면 진행 중인 게임이 사라집니다. 계속할까요?',
        status: (score, seconds) => `점수 ${score}, ${seconds}초 남음.`,
        htpSwapTitle: '교환 —',
        htpSwap: '이웃한 두 보석을 바꿔(탭-탭, 스와이프, 방향키+Enter) 같은 보석 3개 이상을 한 줄로 만드세요. 줄이 안 만들어지는 교환은 되돌아갑니다.',
        htpScoreTitle: '점수 —',
        htpScore: '한 판 60초입니다. 보석 하나당 10점, 4개 매치는 보너스 40점, 5개 매치는 보너스 100점(6개부터 하나당 50점 추가)입니다.',
        htpCascadeTitle: '연쇄 —',
        htpCascade: '사라진 자리로 보석이 떨어지고 위에서 채워집니다. 연쇄가 이어지면 그 단계 전체 점수가 배가 됩니다: 2연쇄 x2, 3연쇄 x3.',
        htpModeTitle: '모드 —',
        htpMode: '보통은 보석 7종, 어려움은 8종이라 매치가 더 드뭅니다. 기록은 모드별로 따로 저장되고 높은 점수 순입니다.',
        htpAssistTitle: '힌트·셔플 —',
        htpAssist: '힌트(게임당 3회)는 가능한 교환을 강조해 보여줍니다. 만들 수 있는 매치가 없으면 보드가 자동으로 섞입니다.',
        loading: '서버 기록을 불러오는 중…', submitting: '기록을 저장하는 중…',
        offline: '서버에 연결할 수 없어 이 기기의 기록을 표시합니다.',
        saveFailed: '서버에 저장하지 못해 이 기기에만 기록했습니다.',
        saved: '기록을 저장했습니다.'
    }
};
const DEFAULT_LANGUAGE = 'en';
const MODE_KEYS = { normal: 'modeNormal', hard: 'modeHard' };
let language = DEFAULT_LANGUAGE;
const t = (key, ...args) => {
    const value = I18N[language][key];
    return typeof value === 'function' ? value(...args) : value;
};
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function readStorage(key) {
    try {
        const data = localStorage.getItem(STORAGE_PREFIX + key);
        return data ? JSON.parse(data) : null;
    } catch (error) {
        console.warn(`Failed to read "${key}". Resetting saved data.`, error);
        try { localStorage.removeItem(STORAGE_PREFIX + key); } catch (e) { /* unavailable */ }
        return null;
    }
}
function writeStorage(key, value) {
    try {
        localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
    } catch (error) {
        console.warn(`Failed to save "${key}".`, error);
    }
}

// Talks to the Google Apps Script web app (server/apps-script). Disabled when no URL is configured.
class RemoteLeaderboard {
    constructor(url) {
        this.url = typeof url === 'string' ? url.trim() : '';
    }
    get enabled() { return this.url !== ''; }

    async request(url, options = {}) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), REMOTE_TIMEOUT_MS);
        try {
            const response = await fetch(url, { ...options, signal: controller.signal, redirect: 'follow' });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            if (!data || data.ok !== true) throw new Error('Unexpected leaderboard response');
            return normalizeEntries(data.entries);
        } finally {
            clearTimeout(timer);
        }
    }

    list() {
        const url = new URL(this.url);
        url.searchParams.set('action', 'list');
        return this.request(url.toString());
    }

    // Sent as text/plain so the browser does not make a CORS preflight request (Apps Script cannot answer one).
    submit({ name, mode, score }) {
        return this.request(this.url, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'submit', name, mode, score })
        });
    }
}

// Local records are always kept (offline fallback); server records, when loaded, are shown instead.
class LeaderboardManager {
    constructor() {
        this.entries = this.load();
        this.remoteEntries = null;
    }
    load() { return normalizeEntries(readStorage('leaderboard')); }
    addEntry(name, mode, score) {
        const entry = {
            name: sanitizePlayerName(name) || DEFAULT_PLAYER_NAME,
            mode, score,
            date: new Date().toISOString(),
            timestamp: Date.now()
        };
        // Re-read first so records saved by another tab are not overwritten.
        this.entries = addLeaderboardEntry(this.load(), entry);
        writeStorage('leaderboard', this.entries);
    }
    getTopEntries(mode, count = 10) {
        return entriesForMode(this.remoteEntries || this.entries, mode).slice(0, count);
    }
}

class BejeweledGame {
    constructor() {
        this.mode = DEFAULT_MODE;
        this.board = generateBoard(MODES[this.mode].types);
        this.score = 0;
        this.gameStatus = 'ready'; // ready | playing | over
        this.selected = null;
        this.cursor = null;
        this.hintCells = null;
        this.hintLeft = HINT_LIMIT;
        this.busy = false;
        this.endAt = null;
        this.timerId = null;
        this.timeLeft = GAME_SECONDS;
        this.submitted = true;
        this.generation = 0;
        this.leaderboard = new LeaderboardManager();
        this.remote = new RemoteLeaderboard((window.BEJEWELED_CONFIG || {}).leaderboardApiUrl);
        this.remoteToken = 0;
        this.leaderboardStatusKey = '';
        this.initElements();
        this.initLanguage();
        this.syncModeButtons();
        this.render();
        this.loadRemoteLeaderboard();
    }

    initElements() {
        const $ = id => document.getElementById(id);
        this.gameScreen = $('gameScreen');
        this.leaderboardScreen = $('leaderboardScreen');
        this.boardElement = $('board');
        this.scoreElement = $('score');
        this.timeElement = $('time');
        this.bestElement = $('best');
        this.timerFill = $('timerFill');
        this.statusElement = $('status');
        this.noticeElement = $('notice');
        this.modeButtons = [...document.querySelectorAll('.mode-btn')];
        this.resultTitle = $('resultTitle');
        this.finalMode = $('finalMode');
        this.finalScore = $('finalScore');
        this.topRecordsTitle = $('topRecordsTitle');
        this.leaderboardEntries = $('leaderboardEntries');
        this.leaderboardStatus = $('leaderboardStatus');
        this.nameForm = $('nameForm');
        this.playerNameInput = $('playerName');
        this.newGameBtn = $('newGameBtn');
        this.continueBtn = $('continueBtn');
        this.startBtn = $('startBtn');
        this.hintBtn = $('hintBtn');
        this.hintCount = $('hintCount');

        this.startBtn.addEventListener('click', () => this.startGame());
        $('restartBtn').addEventListener('click', () => this.confirmNewGame());
        $('recordsBtn').addEventListener('click', () => this.showResult());
        this.hintBtn.addEventListener('click', () => this.showHint());
        this.newGameBtn.addEventListener('click', () => this.resetGame());
        this.continueBtn.addEventListener('click', () => this.showGameScreen());
        this.modeButtons.forEach(button => {
            button.addEventListener('click', () => this.changeMode(button.dataset.mode));
        });
        this.nameForm.addEventListener('submit', event => {
            event.preventDefault();
            this.submitScore(this.playerNameInput.value);
        });
        $('skipScoreBtn').addEventListener('click', () => this.submitScore(''));

        // Tap-tap and swipe/drag on the board.
        this.pointerStart = null;
        this.boardElement.addEventListener('pointerdown', event => {
            const cell = this.cellFromEvent(event);
            this.pointerStart = { x: event.clientX, y: event.clientY, cell };
        });
        this.boardElement.addEventListener('pointerup', event => {
            if (!this.pointerStart) return;
            const { x, y, cell } = this.pointerStart;
            this.pointerStart = null;
            if (cell === null) return;
            const dx = event.clientX - x;
            const dy = event.clientY - y;
            if (Math.max(Math.abs(dx), Math.abs(dy)) >= 24) {
                const r = rowOf(cell), c = colOf(cell);
                const target = Math.abs(dx) > Math.abs(dy)
                    ? (dx > 0 && c < SIZE - 1 ? cell + 1 : dx < 0 && c > 0 ? cell - 1 : null)
                    : (dy > 0 && r < SIZE - 1 ? cell + SIZE : dy < 0 && r > 0 ? cell - SIZE : null);
                if (target !== null) this.attemptSwap(cell, target);
                return;
            }
            this.tapCell(cell);
        });

        document.addEventListener('keydown', event => {
            if (this.gameScreen.classList.contains('hidden')) return;
            if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) return;
            const dirs = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
            if (event.key in dirs) {
                event.preventDefault();
                if (this.cursor === null) this.cursor = idx(3, 3);
                const [dr, dc] = dirs[event.key];
                const r = Math.min(SIZE - 1, Math.max(0, rowOf(this.cursor) + dr));
                const c = Math.min(SIZE - 1, Math.max(0, colOf(this.cursor) + dc));
                const next = idx(r, c);
                if (this.selected !== null && areAdjacent(this.selected, next)) {
                    const from = this.selected;
                    this.cursor = next;
                    this.attemptSwap(from, next);
                } else {
                    this.cursor = next;
                    this.render();
                }
            } else if (event.key === 'Enter' || event.key === ' ') {
                if (this.cursor !== null) {
                    event.preventDefault();
                    this.tapCell(this.cursor);
                }
            }
        });

        this.howToPlayDialog = $('howToPlayDialog');
        document.addEventListener('click', event => {
            const trigger = event.target.closest('[data-action="howToPlay"]');
            if (trigger) this.howToPlayDialog.showModal();
        });
        $('howToPlayClose').addEventListener('click', () => this.howToPlayDialog.close());
        this.howToPlayDialog.addEventListener('click', event => {
            if (event.target === this.howToPlayDialog) this.howToPlayDialog.close();
        });
    }

    cellFromEvent(event) {
        const rect = this.boardElement.getBoundingClientRect();
        const c = Math.floor((event.clientX - rect.left) / rect.width * SIZE);
        const r = Math.floor((event.clientY - rect.top) / rect.height * SIZE);
        return r >= 0 && r < SIZE && c >= 0 && c < SIZE ? idx(r, c) : null;
    }

    initLanguage() {
        const saved = readStorage('language');
        language = saved === 'ko' ? 'ko' : DEFAULT_LANGUAGE;
        document.querySelectorAll('.lang-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                language = btn.dataset.lang;
                writeStorage('language', language);
                this.applyLanguage();
            });
        });
        this.applyLanguage();
    }

    applyLanguage() {
        document.documentElement.lang = language;
        document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
        document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
        document.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
        document.querySelectorAll('.lang-btn').forEach(btn => {
            btn.setAttribute('aria-pressed', String(btn.dataset.lang === language));
        });
        if (this.gameStatus === 'ready') this.noticeElement.textContent = t('ready');
        this.renderLeaderboard();
        this.setLeaderboardStatus(this.leaderboardStatusKey);
        this.render();
    }

    resetGame(mode = this.mode) {
        this.generation++;
        this.mode = mode;
        this.board = generateBoard(MODES[mode].types);
        this.score = 0;
        this.gameStatus = 'ready';
        this.selected = null;
        this.hintCells = null;
        this.hintLeft = HINT_LIMIT;
        this.busy = false;
        this.timeLeft = GAME_SECONDS;
        this.endAt = null;
        this.submitted = true;
        this.stopTimer();
        this.syncModeButtons();
        this.showGameScreen();
        this.noticeElement.textContent = t('ready');
        this.render();
        this.loadRemoteLeaderboard();
    }

    startGame() {
        if (this.gameStatus !== 'ready') return;
        this.gameStatus = 'playing';
        this.noticeElement.textContent = '';
        this.endAt = Date.now() + GAME_SECONDS * 1000;
        this.stopTimer();
        this.timerId = setInterval(() => this.tick(), 100);
        this.render();
    }

    tick() {
        this.timeLeft = Math.max(0, (this.endAt - Date.now()) / 1000);
        this.renderTimer();
        if (this.timeLeft <= 0 && !this.busy) this.finishGame();
    }

    stopTimer() {
        if (this.timerId) clearInterval(this.timerId);
        this.timerId = null;
    }

    finishGame() {
        if (this.gameStatus !== 'playing') return;
        this.gameStatus = 'over';
        this.timeLeft = 0;
        this.submitted = false;
        this.stopTimer();
        this.selected = null;
        this.render();
        const gen = this.generation;
        delay(500).then(() => { if (gen === this.generation) this.showResult(); });
    }

    isInProgress() {
        return this.gameStatus === 'playing';
    }
    confirmNewGame() {
        if (this.isInProgress() && !window.confirm(t('confirmNewGame'))) return;
        this.resetGame();
    }
    changeMode(mode) {
        if (mode === this.mode) return;
        if (this.isInProgress() && !window.confirm(t('confirmMode'))) return;
        this.resetGame(mode);
    }
    syncModeButtons() {
        this.modeButtons.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.mode === this.mode)));
    }

    tapCell(cell) {
        if (this.gameStatus !== 'playing' || this.busy) return;
        this.cursor = cell;
        if (this.selected === null) {
            this.selected = cell;
            this.render();
        } else if (this.selected === cell) {
            this.selected = null;
            this.render();
        } else if (areAdjacent(this.selected, cell)) {
            this.attemptSwap(this.selected, cell);
        } else {
            this.selected = cell;
            this.render();
        }
    }

    // State is applied immediately; CSS animation only decorates each step.
    async attemptSwap(a, b) {
        if (this.gameStatus !== 'playing' || this.busy) return;
        const gen = this.generation;
        this.selected = null;
        this.hintCells = null;
        const result = trySwap(this.board, a, b);
        this.busy = true;
        // Show the swap (valid or not), then bounce back if it made no match.
        const swappedBoard = this.board.slice();
        [swappedBoard[a], swappedBoard[b]] = [swappedBoard[b], swappedBoard[a]];
        this.board = swappedBoard;
        this.render();
        await delay(SWAP_MS);
        if (gen !== this.generation) return;
        if (!result) {
            this.board = swappedBoard.slice();
            [this.board[a], this.board[b]] = [this.board[b], this.board[a]];
            this.busy = false;
            this.render();
            return;
        }
        const types = MODES[this.mode].types;
        const resolved = resolveBoard(result.board, types);
        for (const step of resolved.steps) {
            this.board = step.cleared;
            this.render({ clearing: new Set(step.cells), clearedFrom: step.boardBefore });
            this.showCombo(step);
            await delay(CLEAR_MS);
            if (gen !== this.generation) return;
            this.board = step.boardAfter;
            this.score += step.score;
            this.render({ dropping: true });
            await delay(SWAP_MS);
            if (gen !== this.generation) return;
        }
        this.board = resolved.board;
        if (!hasPossibleMove(this.board)) {
            this.board = shuffleBoard(this.board, types);
            this.noticeElement.textContent = t('shuffled');
            this.statusElement.textContent = t('shuffled');
        }
        this.busy = false;
        this.render();
        if (this.timeLeft <= 0) this.finishGame();
    }

    showCombo(step) {
        if (step.level < 2 && step.score < 80) return;
        const pop = document.createElement('div');
        pop.className = 'combo-pop';
        pop.textContent = step.level >= 2 ? `x${step.level} +${step.score}` : `+${step.score}`;
        const first = step.cells[0];
        pop.style.left = (colOf(first) * 100 / SIZE + 2) + '%';
        pop.style.top = (rowOf(first) * 100 / SIZE) + '%';
        pop.style.fontSize = '1.2rem';
        this.boardElement.appendChild(pop);
        delay(850).then(() => pop.remove());
    }

    showHint() {
        if (this.gameStatus !== 'playing' || this.busy || this.hintLeft <= 0) return;
        const hint = findHint(this.board);
        if (!hint) {
            this.statusElement.textContent = t('noHint');
            return;
        }
        this.hintLeft--;
        this.hintCells = [hint.a, hint.b];
        this.statusElement.textContent = t('hintStatus');
        this.render();
        const gen = this.generation;
        delay(1800).then(() => {
            if (gen === this.generation && this.hintCells) {
                this.hintCells = null;
                this.render();
            }
        });
    }

    async loadRemoteLeaderboard() {
        if (!this.remote.enabled) { this.renderLeaderboard(); this.renderBest(); return; }
        const token = ++this.remoteToken;
        this.setLeaderboardStatus('loading');
        try {
            const entries = await this.remote.list();
            if (token !== this.remoteToken) return;
            this.leaderboard.remoteEntries = entries;
            this.setLeaderboardStatus('');
        } catch (error) {
            if (token !== this.remoteToken) return;
            console.warn('Failed to load the server leaderboard.', error);
            this.leaderboard.remoteEntries = null;
            this.setLeaderboardStatus('offline');
        }
        this.renderLeaderboard();
        this.renderBest();
    }

    showResult() {
        this.resultTitle.textContent = t(this.gameStatus === 'over' ? 'gameOver' : 'inProgress');
        this.finalMode.textContent = t(MODE_KEYS[this.mode]);
        this.finalScore.textContent = this.score;
        this.renderLeaderboard();

        const awaitingName = this.gameStatus === 'over' && !this.submitted;
        this.nameForm.classList.toggle('hidden', !awaitingName);
        if (awaitingName) {
            const remembered = readStorage('playerName');
            this.playerNameInput.value = typeof remembered === 'string' ? remembered : '';
        }
        this.gameScreen.classList.add('hidden');
        this.leaderboardScreen.classList.remove('hidden');
        this.continueBtn.classList.toggle('hidden', this.gameStatus === 'over');
        if (awaitingName) this.playerNameInput.focus();
        else (this.gameStatus === 'over' ? this.newGameBtn : this.continueBtn).focus();
        this.loadRemoteLeaderboard();
    }

    setLeaderboardStatus(key) {
        this.leaderboardStatusKey = key;
        const text = key ? t(key) : '';
        if (this.leaderboardStatus.textContent !== text) this.leaderboardStatus.textContent = text;
    }

    async submitScore(rawName) {
        if (this.gameStatus !== 'over' || this.submitted) return;
        const name = sanitizePlayerName(rawName) || DEFAULT_PLAYER_NAME;
        const result = { name, mode: this.mode, score: this.score };
        if (name !== DEFAULT_PLAYER_NAME) writeStorage('playerName', name);

        this.submitted = true;
        this.leaderboard.addEntry(result.name, result.mode, result.score);
        this.nameForm.classList.add('hidden');
        this.newGameBtn.focus();
        this.renderLeaderboard();
        this.renderBest();

        if (!this.remote.enabled) return;
        const token = ++this.remoteToken;
        this.setLeaderboardStatus('submitting');
        try {
            const entries = await this.remote.submit(result);
            if (token === this.remoteToken) {
                this.leaderboard.remoteEntries = entries;
                this.setLeaderboardStatus('saved');
            }
        } catch (error) {
            if (token === this.remoteToken) {
                console.warn('Failed to submit to the server leaderboard.', error);
                this.leaderboard.remoteEntries = null;
                this.setLeaderboardStatus('saveFailed');
            }
        }
        if (token === this.remoteToken) {
            this.renderLeaderboard();
            this.renderBest();
        }
    }

    renderBest() {
        const [topEntry] = this.leaderboard.getTopEntries(this.mode, 1);
        this.bestElement.textContent = topEntry ? topEntry.score : '-';
    }

    renderLeaderboard() {
        const entries = this.leaderboard.getTopEntries(this.mode);
        this.topRecordsTitle.textContent = t('topRecords', t(MODE_KEYS[this.mode]));
        this.leaderboardEntries.replaceChildren();
        if (entries.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'entries-empty';
            empty.textContent = t('noRecords');
            this.leaderboardEntries.appendChild(empty);
            return;
        }
        entries.forEach((entry, index) => {
            const date = new Date(entry.date);
            const dateStr = `${date.getMonth() + 1}/${date.getDate()}`;
            const item = document.createElement('div');
            item.className = `entry rank-${index + 1}`;
            const rank = document.createElement('div');
            rank.className = 'entry-rank';
            rank.textContent = index + 1;
            const details = document.createElement('div');
            details.className = 'entry-details';
            const name = document.createElement('div');
            name.className = 'entry-name';
            name.textContent = entry.name;
            const score = document.createElement('div');
            score.className = 'entry-score';
            score.textContent = `${entry.score} ${t('pointsUnit')}`;
            const info = document.createElement('div');
            info.className = 'entry-info';
            info.textContent = dateStr;
            details.append(name, score, info);
            item.append(rank, details);
            this.leaderboardEntries.appendChild(item);
        });
    }

    showGameScreen() {
        this.gameScreen.classList.remove('hidden');
        this.leaderboardScreen.classList.add('hidden');
    }

    renderTimer() {
        const seconds = Math.ceil(this.timeLeft);
        this.timeElement.textContent = formatSeconds(seconds);
        this.timerFill.style.width = `${(this.timeLeft / GAME_SECONDS) * 100}%`;
        this.timerFill.classList.toggle('low', this.timeLeft <= 10 && this.gameStatus === 'playing');
    }

    render(options = {}) {
        const pct = 100 / SIZE;
        const frag = document.createDocumentFragment();
        for (let i = 0; i < SIZE * SIZE; i++) {
            const cell = document.createElement('div');
            cell.className = 'cell'
                + ((rowOf(i) + colOf(i)) % 2 ? ' alt' : '')
                + (i === this.selected ? ' selected' : '')
                + (i === this.cursor ? ' cursor' : '')
                + (this.hintCells && this.hintCells.includes(i) ? ' hint' : '');
            cell.style.left = colOf(i) * pct + '%';
            cell.style.top = rowOf(i) * pct + '%';
            cell.style.width = pct + '%';
            cell.style.height = pct + '%';
            frag.appendChild(cell);
        }
        // During the clearing step the board holds -1 holes; draw the gems
        // that are about to vanish from the pre-clear board instead.
        const source = options.clearedFrom || this.board;
        for (let i = 0; i < SIZE * SIZE; i++) {
            const gemType = source[i];
            if (gemType < 0) continue;
            if (options.clearing && !options.clearing.has(i) && this.board[i] < 0) continue;
            const gem = document.createElement('div');
            gem.className = `gem gem-${gemType}`
                + (i === this.selected ? ' selected' : '')
                + (options.clearing && options.clearing.has(i) ? ' clearing' : '')
                + (options.dropping ? ' dropping' : '');
            gem.dataset.index = i;
            gem.style.left = colOf(i) * pct + '%';
            gem.style.top = rowOf(i) * pct + '%';
            gem.style.width = pct + '%';
            gem.style.height = pct + '%';
            const shape = document.createElement('div');
            shape.className = 'shape';
            gem.appendChild(shape);
            frag.appendChild(gem);
        }
        this.boardElement.replaceChildren(frag);
        this.scoreElement.textContent = this.score;
        this.hintCount.textContent = this.hintLeft;
        this.hintBtn.disabled = this.hintLeft <= 0 || this.gameStatus !== 'playing';
        this.startBtn.disabled = this.gameStatus !== 'ready';
        this.renderTimer();
        this.statusElement.textContent = t('status', this.score, Math.ceil(this.timeLeft));
        this.renderBest();
    }
}

let game;
if (document.getElementById('board')) {
    document.addEventListener('DOMContentLoaded', () => {
        game = new BejeweledGame();
    });
}

if ('serviceWorker' in navigator && /^https:|^http:\/\/localhost/.test(location.href)) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch(error => console.warn('Service worker failed.', error));
    });
}
