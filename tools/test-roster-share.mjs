// Uses isolated test storage and a headless browser, never the user's clipboard.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createPreviewServer } from './serve-dzone-preview.mjs';
const browsers = await import(process.env.PLAYWRIGHT_MODULE || '@playwright/test');
const root = path.resolve(import.meta.dirname, '..');
const output = path.join(root, '.generated/roster-share-test');
await fs.mkdir(output, { recursive: true });
const server = createPreviewServer(root);
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const fixture = { version: 1, characters: Object.fromEntries(['nautila', 'nymphaea'].map(id =>
    [id, { owned: true, level: 1, potency: 0, talents: {}, skills: {} }])), wheels: {}, presets: [] };
const manifest = JSON.parse(await fs.readFile(path.join(root, 'data/character_manifest.json'), 'utf8'));
const wheels = JSON.parse(await fs.readFile(path.join(root, 'data/wheel_list.json'), 'utf8'));
const allOwned = { ...fixture, characters: Object.fromEntries(manifest.map(c => [c.id, { owned: true, level: 1, potency: 0, talents: {}, skills: {} }])),
    wheels: Object.fromEntries(wheels.map(w => [w.english_name, { owned: true, potency: 0 }])) };
const results = [];
async function capture(page, name) {
    await page.evaluate(() => { window.copiedImage = null; });
    await page.click('#copy-image');
    await page.waitForFunction(() => window.copiedImage, null, { timeout: 60000 });
    const copied = Buffer.from(await page.evaluate(async () => Array.from(new Uint8Array(await window.copiedImage.arrayBuffer()))));
    assert.deepEqual([...copied.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    await page.click('#preview-image-button');
    await page.waitForFunction(() => document.querySelector('#save-share')?.disabled === false);
    const frame = page.frames().find(f => f !== page.mainFrame());
    assert.equal(await frame.evaluate(() => innerWidth), 1168);
    const boxes = await frame.evaluate(() => ['.compact-select img', '.growth-icon-row>img'].map(selector => {
        const image = document.querySelector(selector), rect = image.getBoundingClientRect();
        return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }));
    const pixels = await page.evaluate(async boxes => {
        const image = new Image(), url = URL.createObjectURL(window.copiedImage);
        try {
            image.src = url; await image.decode();
            const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
            const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
            const scale = image.width / 1168;
            return boxes.map(({ x, y, width, height }) => {
                // Sample interiors so the check mark and border cannot mask a blank portrait.
                const data = context.getImageData(Math.round((x + width * .25) * scale), Math.round((y + height * .25) * scale),
                    Math.max(1, Math.floor(width * .5 * scale)), Math.max(1, Math.floor(height * .5 * scale))).data;
                const colors = new Set(); for (let i = 0; i < data.length; i += 4) colors.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
                return colors.size;
            });
        } finally { URL.revokeObjectURL(url); }
    }, boxes);
    assert.ok(pixels[0] > 100, `Portrait is blank: ${pixels[0]} colors`);
    assert.ok(pixels[1] > 3, `Growth icon is blank: ${pixels[1]} colors`);
    await page.click('#zoom-share');
    const downloading = page.waitForEvent('download'); await page.click('#save-share');
    const download = await downloading;
    assert.equal(download.suggestedFilename(), 'morimens-inventory.png');
    const target = path.join(output, name + '.png'); await download.saveAs(target);
    assert.ok(copied.equals(await fs.readFile(target)), 'Copy and preview download must be byte-identical PNGs');
    await page.press('#utility', 'Escape');
    return { name, colors: pixels, bytes: copied.length };
}
try {
    for (const name of process.argv.slice(2).length ? process.argv.slice(2) : ['chromium', 'firefox', 'webkit']) {
        assert.ok(['chromium', 'firefox', 'webkit'].includes(name));
        const browser = await browsers[name].launch({ headless: true,
            ...(name === 'chromium' && process.env.PLAYWRIGHT_CHROMIUM_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL } : {}) });
        try {
            const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
            await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
            await context.addInitScript(fixture => {
                if (!localStorage.getItem('morimens_roster_preview_v1')) localStorage.setItem('morimens_roster_preview_v1', JSON.stringify(fixture));
                localStorage.setItem('morimens-roster-tour-v1', 'done');
                window.ClipboardItem = class { constructor(values) { this.values = values; } async getType(type) { return await this.values[type]; } };
                Object.defineProperty(navigator, 'clipboard', { value: { write: async items => { window.copiedImage = await items[0].getType('image/png'); } } });
            }, fixture);
            const page = await context.newPage(), errors = [];
            page.on('pageerror', error => errors.push(error.message));
            await page.goto(origin + '/inventory_checker.html'); await page.waitForSelector('body[data-roster-ready=true]');
            results.push(await capture(page, name));
            if (name === 'chromium') {
                for (const [width, height] of [[320, 900], [390, 900], [768, 900], [1024, 900], [1280, 900], [844, 390]]) {
                    await page.setViewportSize({ width, height }); await page.click('#preview-image-button');
                    await page.waitForFunction(() => document.querySelector('#save-share')?.disabled === false);
                    const layout = await page.evaluate(() => ({ viewport: innerWidth, scroll: document.documentElement.scrollWidth,
                        dialog: document.querySelector('#utility').getBoundingClientRect().toJSON(),
                        save: document.querySelector('#save-share').getBoundingClientRect().toJSON() }));
                    assert.ok(layout.scroll <= width + 1, `Page overflow at ${width}`);
                    assert.ok(layout.dialog.x >= 0 && layout.dialog.right <= width + 1, `Dialog clipped at ${width}`);
                    assert.ok(layout.save.x >= layout.dialog.x && layout.save.right <= layout.dialog.right + 1, `Download clipped at ${width}`);
                    await page.screenshot({ path: path.join(output, `preview-${width}.png`) });
                    await page.press('#utility', 'Escape'); results.push({ width, height, layout });
                }
                await page.setViewportSize({ width: 390, height: 900 });
                await page.addStyleTag({ content: 'html{font-size:200%!important}' });
                await page.click('#preview-image-button'); await page.waitForFunction(() => document.querySelector('#save-share')?.disabled === false);
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), '200% text zoom overflow');
                await page.screenshot({ path: path.join(output, 'preview-zoom-200.png') });
                await page.press('#utility', 'Escape');
            }
            if (name !== 'firefox') {
                await page.evaluate(allOwned => window.MorimensAccountStore.store.write('roster', allOwned), allOwned);
                await page.reload(); await page.waitForSelector('body[data-roster-ready=true]');
                await page.click('#copy-image'); await page.waitForFunction(() => window.copiedImage, null, { timeout: 120000 });
                const dimensions = await page.evaluate(async () => {
                    const header = new DataView(await window.copiedImage.slice(0, 24).arrayBuffer());
                    return { width: header.getUint32(16), height: header.getUint32(20), bytes: window.copiedImage.size };
                });
                assert.ok(dimensions.width * dimensions.height <= 16000000 && dimensions.height <= 16000, 'All-owned export exceeds canvas memory bound');
                assert.ok(dimensions.height > dimensions.width, 'All-owned export should retain every row');
                results.push({ name: name + '-all-owned', ...dimensions });
            }
            assert.deepEqual(errors, []);
        } finally { await browser.close(); }
    }
    await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(results, null, 2));
    console.log('Passed cross-browser PNG pixel/content parity and responsive preview checks');
} finally { server.close(); }
