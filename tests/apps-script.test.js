const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Code.gs is a plain script; load its pure helpers into a sandbox (Apps Script globals are not needed for them).
const source = fs.readFileSync(path.join(__dirname, '..', 'server', 'apps-script', 'Code.gs'), 'utf8');
const sandbox = {};
vm.runInNewContext(source, sandbox);

const valid = { name: ' 민수 ', mode: 'normal', score: 1230 };

test('validateSubmission_ accepts a good record and cleans the name', () => {
    assert.deepEqual({ ...sandbox.validateSubmission_(valid) },
        { name: '민수', mode: 'normal', score: 1230 });
    assert.equal(sandbox.validateSubmission_({ ...valid, name: '' }).name, '익명');
    assert.equal(sandbox.validateSubmission_({ ...valid, name: 'x'.repeat(40) }).name.length, 12);
    assert.ok(sandbox.validateSubmission_({ ...valid, mode: 'hard' }));
    assert.ok(sandbox.validateSubmission_({ ...valid, score: 0 }));
    assert.ok(sandbox.validateSubmission_({ ...valid, score: 1000000 }));
});

test('validateSubmission_ rejects bad modes and scores', () => {
    for (const bad of [{ mode: 'easy' }, { mode: undefined }, { score: -1 }, { score: 1000001 },
        { score: 1.5 }, { score: '1230' }, { score: undefined }]) {
        assert.equal(sandbox.validateSubmission_({ ...valid, ...bad }), null, JSON.stringify(bad));
    }
});

test('topEntries_ orders by score desc, newest first, per mode, and keeps 20 per mode', () => {
    const row = (timestamp, name, mode, score) => [timestamp, name, mode, score];
    const rows = [row(1, 'a', 'normal', 100), row(2, 'b', 'normal', 300),
        row(3, 'c', 'normal', 300), row(4, 'd', 'normal', 200),
        row(5, 'h', 'hard', 50), row(6, 'x', 'easy', 999), ['bad']];
    const result = sandbox.topEntries_(rows);
    assert.deepEqual(Array.from(result, e => e.name), ['c', 'b', 'd', 'a', 'h']);
    assert.equal(result[0].score, 300);

    const many = Array.from({ length: 30 }, (_, i) => row(i + 1, `p${i}`, 'normal', i * 10));
    const top = sandbox.topEntries_(many);
    assert.equal(top.length, 20);
    assert.equal(top[0].name, 'p29', 'highest score first');
});
