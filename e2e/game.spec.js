const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
    // The shipped config.js may point at the real leaderboard; tests must never read or write it.
    await page.route('**/config.js', route => route.fulfill({
        contentType: 'text/javascript',
        body: "window.BEJEWELED_CONFIG = { leaderboardApiUrl: '' };"
    }));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => msg.type() === 'error' && errors.push(msg.text()));
    test.info().errors = errors;
});

test.afterEach(() => {
    expect(test.info().errors).toEqual([]);
});

test('deals an 8x8 board in ready state with the v1 shell cache', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.gem')).toHaveCount(64);
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#time')).toHaveText('1:00');
    await expect(page.locator('#startBtn')).toBeEnabled();
    const sw = await page.evaluate(async () => (await fetch('sw.js')).text());
    expect(sw).toContain("'bejeweled-v1'");
    expect(sw).toContain('apple-touch-icon.png');
});

test('start, hint highlights a swap, tap-tap scores', async ({ page }) => {
    await page.goto('/');
    await page.locator('#startBtn').click();
    await page.locator('#hintBtn').click();
    await expect(page.locator('.cell.hint')).toHaveCount(2);
    await expect(page.locator('#hintCount')).toHaveText('2');

    const cells = await page.locator('.cell.hint').evaluateAll(els =>
        els.map(el => {
            const board = document.getElementById('board').getBoundingClientRect();
            const r = el.getBoundingClientRect();
            return { x: r.left + r.width / 2 - board.left, y: r.top + r.height / 2 - board.top };
        }));
    const boardBox = await page.locator('#board').boundingBox();
    for (const cell of cells) {
        await page.mouse.click(boardBox.x + cell.x, boardBox.y + cell.y);
    }
    await expect.poll(async () => Number(await page.locator('#score').textContent()),
        { timeout: 5000 }).toBeGreaterThan(0);
    await expect(page.locator('.gem')).toHaveCount(64);
});

test('hard mode redeals with 8 gem types available', async ({ page }) => {
    await page.goto('/');
    await page.locator('.mode-btn[data-mode="hard"]').click();
    await expect(page.locator('.gem')).toHaveCount(64);
    await expect(page.locator('#score')).toHaveText('0');
    const types = await page.locator('.gem').evaluateAll(els =>
        [...new Set(els.map(el => el.className.match(/gem-(\d)/)[1]))]);
    expect(types.length).toBeGreaterThanOrEqual(6);
});

test('records screen opens and language toggle switches UI to Korean', async ({ page }) => {
    await page.goto('/');
    await page.locator('#recordsBtn').click();
    await expect(page.locator('#leaderboardScreen')).toBeVisible();
    await page.locator('#continueBtn').click();
    await expect(page.locator('#gameScreen')).toBeVisible();
    await page.locator('.lang-btn[data-lang="ko"]').first().click();
    await expect(page.locator('.mode-btn[data-mode="normal"]')).toHaveText('보통');
    await expect(page.locator('#startBtn')).toHaveText('시작');
});

test('how to play dialog opens with scoring rules', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-action="howToPlay"]').first().click();
    await expect(page.locator('#howToPlayDialog')).toBeVisible();
    await expect(page.locator('#howToPlayDialog')).toContainText('40');
    await page.locator('#howToPlayClose').click();
    await expect(page.locator('#howToPlayDialog')).toBeHidden();
});
