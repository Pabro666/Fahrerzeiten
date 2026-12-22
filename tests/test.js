/* Automatischer Test: node tests/test.js
   Zwei „PCs“ (Tabs mit eigener PC-Kennung) teilen sich einen echten Ordner (Browser-Dateisystem OPFS,
   gleiche Schnittstelle wie ein Netzlaufwerk). Nur erfundene Namen. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..'), T = { html: 'text/html', js: 'text/javascript', json: 'application/json', png: 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); });
let n = 0; const ok = (c, t) => { assert(c, 'FEHLER: ' + t); n++; console.log('  ok', t); };
(async () => {
  await new Promise(r => srv.listen(0, r)); const url = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch(), ctx = await b.newContext({ locale: 'de-DE', timezoneId: 'Europe/Berlin', acceptDownloads: true }), errs = [];
  const pc = async id => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(id + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(id + ': ' + m.text()); });
    await p.addInitScript(id => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return k === 'fz-pc' ? (this.__pc || id) : g.call(this, k); }; window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Laufwerk', { create: true }); }, id);
    await p.goto(url); return p; };
  const click = (p, t) => p.locator('dialog').last().getByRole('button', { name: t }).click(), fill = (p, k, v) => p.locator('dialog').last().locator(`[name=${k}]`).fill(v);
  const day = k => { const d = new Date(); d.setDate(d.getDate() + k); return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(d); };
  const entry = async (p, name, date, s, e, kz, x = {}) => { await p.getByRole('button', { name, exact: true }).first().click(); await p.fill('#f-date', date); await p.fill('#f-s', s); await p.fill('#f-e', e); if (x.korr) await p.fill('#f-korr', x.korr); if (x.note) await p.fill('#f-note', x.note); await p.fill('#f-kz', kz); await p.click('#fsave'); };
  const tab = (p, t) => p.locator('nav').getByRole('button', { name: t }).click(), sync = p => p.evaluate(async () => { if (await refresh(true)) render(); });
  const disk = p => p.evaluate(async () => { const o = {}; const d = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Laufwerk')).getDirectoryHandle('Daten'); for await (const [k, h] of d.entries()) o[k] = await (await h.getFile()).text(); return o; });

  console.log('Einrichten'); const a = await pc('aaa1');
  await a.getByRole('button', { name: 'Ordner auswählen' }).click(); await click(a, 'Ja, hier beginnen');
  await a.locator('dialog [name=a]').waitFor(); await fill(a, 'a', '12'); await fill(a, 'b', '12'); await click(a, 'PIN festlegen'); ok((await a.locator('.derr').last().innerText()).includes('mindestens 4'), 'zu kurze PIN wird abgelehnt');
  await fill(a, 'a', '4711'); await fill(a, 'b', '4711'); await click(a, 'PIN festlegen'); await a.locator('.rec').waitFor(); const code = await a.locator('.rec').innerText(); await click(a, 'aufgeschrieben');
  ok(await a.locator('nav').getByText('Gehälter').count() === 1, 'Chef sieht Gehälter');
  for (const nm of ['Anton', 'Berta']) { await tab(a, 'Fahrer'); await a.getByRole('button', { name: '＋ Stammfahrer' }).click(); await fill(a, 'name', nm); await click(a, 'Speichern'); await a.locator('dialog').waitFor({ state: 'detached' }); }
  await a.locator('tr', { hasText: 'Anton' }).getByRole('button', { name: 'Lohn' }).click(); await fill(a, 'ct', '15,00'); await click(a, 'Speichern'); await a.locator('dialog').waitFor({ state: 'detached' });

  console.log('Zweiter PC, Mitarbeiter'); const m = await pc('bbb2'); await m.getByRole('button', { name: /Ordner auswählen|Verbinden/ }).click().catch(() => {}); await m.locator('nav').waitFor();
  ok(await m.locator('nav').getByText('Gehälter').count() === 0 && await m.locator('nav').getByText('Statistik').count() === 0, 'Mitarbeiter sieht weder Gehälter noch Statistik');
  await tab(m, 'Fahrer'); ok(!/Stundenlohn|€/.test(await m.locator('#view').innerText()), 'Mitarbeiter sieht keinen Stundenlohn'); await tab(m, 'Zeiten');
  await entry(m, 'Anton', day(-3), '16:00', '18:30', ''); ok((await m.innerText('#ferr')).includes('Kürzel'), 'ohne Kürzel kein Speichern');
  await m.fill('#f-kz', 'QX'); await m.click('#fsave'); await m.locator('td', { hasText: 'QX' }).waitFor(); ok(true, 'Fahrt gespeichert');
  await entry(m, 'Anton', day(-3), '18:00', '19:00', 'QX'); await m.locator('dialog').waitFor(); ok((await m.locator('dialog').innerText()).includes('überschneiden'), 'Doppelte Zeit wird erkannt'); await click(m, 'Abbrechen');
  await m.fill('#f-s', '19:00'); await m.fill('#f-e', '18:00'); await m.click('#fsave'); ok((await m.innerText('#ferr')).includes('nach dem Start'), 'Ende vor Start wird abgelehnt');
  await m.evaluate(() => { draft = newDraft(); render(); });
  await m.getByRole('button', { name: '＋ Ersatzfahrer' }).click(); await fill(m, 'name', 'Carl <b>Aushilfe'); await fill(m, 'kz', 'QX'); await click(m, 'Speichern'); await m.locator('dialog').waitFor({ state: 'detached' });
  await m.fill('#f-date', day(-2)); await m.fill('#f-s', '12:00'); await m.fill('#f-e', '13:20'); await m.fill('#f-korr', '10'); await m.fill('#f-note', 'Rückweg'); await m.fill('#f-kz', 'qx'); await m.click('#fsave'); await m.locator('tr', { hasText: 'Rückweg' }).waitFor();
  ok((await m.locator('tr', { hasText: 'Rückweg' }).innerText()).includes('1,50'), 'Ersatzfahrer mit Korrektur: 1,50 Std.');

  console.log('Gleichzeitig speichern');
  await Promise.all([a, m].map((p, i) => p.evaluate(async i => { const id = I().driver.find(d => d.name === 'Berta').id; await Promise.all([...Array(12)].map((_, k) => save(() => [mk(`e-t${i}-${k}`, 'entry', { d: id, date: addDays(today(), -4 - k), s: i ? '08:00' : '16:00', e: i ? '09:00' : '18:00', korr: 0, stops: 0, note: '', kz: 'T' + i }, 'T' + i)]))); }, i)));
  await sync(a); await sync(m); const cnt = p => p.evaluate(() => I().entry.length); ok(await cnt(a) === 26 && await cnt(m) === 26, '24 gleichzeitige Einträge, keiner verloren');
  const raw = JSON.stringify(await disk(a)); ok(Object.keys(await disk(a)).length === 2, 'jeder PC hat eine eigene Datei'); ok(!/"ct"|"hist"|1500/.test(raw), 'Löhne stehen nicht lesbar in den Dateien');

  console.log('Gehalt und Cut'); await tab(a, 'Gehälter');
  ok((await a.locator('#view').innerText()).includes('noch kein Stundenlohn'), 'fehlender Lohn wird gemeldet');
  const setWage = async (nm, ct, from) => { await tab(a, 'Fahrer'); await a.locator('tr', { hasText: nm }).getByRole('button', { name: 'Lohn' }).click(); await fill(a, 'ct', ct); if (from) await fill(a, 'from', from); await click(a, 'Speichern'); await a.locator('dialog').waitFor({ state: 'detached' }); };
  await setWage('Berta', '16,00'); await setWage('Carl', '15,50'); await setWage('Berta', '18,00', day(-9));
  // Berta: 12 Tage je 3 h; Tage -4…-9 zu 18 € (18 h), Tage -10…-15 zu 16 € (18 h) = 612 €
  const pr = await a.evaluate(() => payroll(today()).map(r => [r.name, r.min, r.gross, r.net])); ok(JSON.stringify(pr.find(r => r[0] === 'Berta')) === JSON.stringify(['Berta', 2160, 61200, 58997]), 'Lohnwechsel mitten im Monat: 612,00 € brutto, 589,97 € netto');
  ok(JSON.stringify(pr.find(r => r[0] === 'Anton')) === JSON.stringify(['Anton', 150, 3750, 3615]), '2,5 h × 15 € = 37,50 € / 36,15 €');
  await tab(a, 'Gehälter'); await a.getByRole('button', { name: '＋ Vorschuss' }).click(); await a.locator('dialog select[name=d]').selectOption({ label: 'Anton' }); await fill(a, 'ct', '10,00'); await fill(a, 'note', 'bar'); await click(a, 'Speichern'); await a.locator('dialog').waitFor({ state: 'detached' });
  await a.getByRole('button', { name: '✂ Cut setzen' }).click();
  await m.evaluate(async () => { const id = I().driver.find(d => d.name === 'Anton').id; await save(() => [mk('e-spaet', 'entry', { d: id, date: addDays(today(), -1), s: '16:00', e: '17:00', korr: 0, stops: 0, note: '', kz: 'QX' }, 'QX')]); });
  await click(a, 'Cut jetzt setzen'); await a.waitForFunction(() => document.querySelector('.derr[role=alert]:not(:empty)')?.textContent.includes('Inzwischen')); ok(true, 'Änderung an anderem PC während des Cuts wird erkannt');
  await click(a, 'Cut jetzt setzen'); await a.locator('h3', { hasText: 'Für den Steuerberater' }).waitFor(); await sync(m);
  ok(await m.evaluate(() => openEntries().length) === 0 && await m.evaluate(() => I().cut.length) === 1, 'nach dem Cut ist nichts mehr offen'); ok((await a.locator('tr', { hasText: 'Anton' }).first().innerText()).includes('40,61'), 'Vorschuss abgezogen: 50,61 − 10,00 = 40,61 €');
  const blocked = await m.evaluate(async () => { try { await save(() => { guardOpen('e-spaet'); return [rm('e-spaet', 'QX')]; }); return ''; } catch (e) { return e.message; } }); ok(blocked.includes('bereits abgerechnet'), 'abgerechnete Fahrten sind gesperrt');
  await entry(m, 'Anton', day(-5), '16:00', '17:00', 'QX'); await click(m, 'trotzdem'); await m.locator('.tag', { hasText: 'Nachtrag' }).waitFor(); ok(await m.evaluate(() => openEntries().length) === 1, 'Neue Fahrt zählt zum nächsten Monat (Nachtrag)');
  await a.locator('tr', { hasText: 'Anton' }).first().locator('select').selectOption('bar'); await a.locator('small', { hasText: 'am ' }).first().waitFor(); ok(true, 'Status „Bar gegeben“');
  const dl = a.waitForEvent('download'); await a.getByRole('button', { name: 'Excel-Datei' }).click(); const f = path.join(process.env.OUT || require('os').tmpdir(), 'fz-test.xlsx'); await (await dl).saveAs(f); ok(fs.statSync(f).size > 2000, 'Excel-Datei erzeugt: ' + f);
  await a.evaluate(async () => { const id = I().driver.find(d => d.name === 'Anton').id; const w = wageOf(id); await save(async () => [await mkx('w-' + id, 'wage', { ...w, hist: [{ from: '2000-01-01', ct: 9900 }] })]); }); ok(await a.evaluate(() => I().cut[0].snap.rows.find(r => r.name === 'Anton').gross) === 5250, 'spätere Lohnänderung lässt alte Abrechnung unverändert');
  await a.getByRole('button', { name: 'Diesen Cut rückgängig' }).click(); await click(a, 'Rückgängig machen'); await a.locator('dialog').waitFor({ state: 'detached' }); ok(await a.evaluate(() => openEntries().length === 28 && openAdj().length === 1), 'Cut rückgängig: alles wieder offen');

  console.log('Dienstplan'); await tab(a, 'Dienstplan'); const wd = await a.evaluate(() => wday(addDays(today(), -1)));
  await a.getByRole('button', { name: '＋ Fahrtag' }).click(); await a.locator('dialog select[name=d]').selectOption({ label: 'Berta' }); await a.locator('dialog select[name=wd]').selectOption(String(wd)); await fill(a, 'from', day(-1)); await click(a, 'Speichern'); await a.locator('dialog').waitFor({ state: 'detached' }); await sync(m);
  const hol = await a.evaluate(() => !!holiday(addDays(today(), -1))); await tab(m, 'Zeiten'); ok(hol || (await m.locator('#view').innerText()).includes('Hier fehlt noch eine Zeit'), 'fehlende Zeit wird gemeldet');
  if (!hol) { await m.getByRole('button', { name: 'nicht gefahren' }).click(); await m.locator('dialog select[name=v]').selectOption({ label: 'Anton' }); await fill(m, 'kz', 'QX'); await click(m, 'Speichern'); await m.locator('dialog').waitFor({ state: 'detached' }); ok(await m.evaluate(() => { const t = toursOn(addDays(today(), -1)); return t.length === 2 && t.some(x => x.off) && t.some(x => x.extra); }), 'Ausfall mit Vertretung eingetragen'); }

  console.log('Statistik, Protokoll, PIN, Sicherung'); for (const t of ['Statistik', 'Protokoll', 'Einstellungen', 'Hilfe', 'Fahrer', 'Gehälter']) await tab(a, t);
  ok(await a.evaluate(() => { const e = (d, m, date, stops = 0) => ({ d, m, ty: 'n', date, stops }); const l = [...Array(5)].flatMap((_, i) => [e('x', 180, '2026-01-0' + (i + 1)), e('y', 120, '2026-01-0' + (i + 1))]); return Math.abs(analyse(l, 'x').ratio - 1.5) < 1e-9 && verdict(1.5)[1].includes('Sehr langsam') && verdict(.7)[1].includes('Sehr schnell') && verdict(1.02)[1].includes('Normal') && analyse(l.filter(q => q.d === 'x'), 'x').ratio == null; }), 'Tempo-Bewertung rechnet richtig');
  await tab(a, 'Protokoll'); await a.fill('#logq', 'Rückgängig'); await a.fill('#logq', 'QX'); ok(await a.evaluate(() => document.activeElement.id) === 'logq', 'Suche behält den Cursor');
  await tab(a, 'Einstellungen'); await a.fill('[name=kz]', 'QX = Quentin X\nAB'); await a.fill('[name=firm]', 'Testfirma'); await a.getByRole('button', { name: 'Einstellungen speichern' }).click(); await a.waitForFunction(() => cfg().firm === 'Testfirma' && cfg().kz.length === 2); ok(true, 'Einstellungen gespeichert');
  await a.getByRole('button', { name: 'Jetzt sichern' }).click(); await a.waitForFunction(async () => (await fs.backups()).some(x => /-\d{13}\.json/.test(x)));
  await a.evaluate(async () => { const e = I().entry[0].id; await save(() => [rm(e, 'Chef')]); }); const nb = (await a.evaluate(() => fs.backups())).filter(x => /-\d{13}\.json/.test(x))[0]; await a.evaluate(async n => restoreBackup(await fs.readBackup(n)), nb); ok(await a.evaluate(() => I().entry.length === 28 && !!chef), 'Sicherung zurückgeholt'); await sync(m); ok(await cnt(m) === 28, 'auch am anderen PC');
  await a.getByRole('button', { name: /sperren/ }).click(); ok(await a.locator('nav').getByText('Gehälter').count() === 0 && await a.evaluate(() => I().wage.length === 0), 'Sperren entfernt alle Lohndaten aus dem Speicher');
  await a.getByRole('button', { name: /Chef anmelden/ }).click(); await fill(a, 'pin', '0000'); await click(a, 'Anmelden'); await a.waitForFunction(() => document.querySelector('dialog .derr').textContent.includes('falsch')); ok(true, 'falsche PIN abgelehnt');
  await a.getByRole('button', { name: 'PIN vergessen?' }).click(); await fill(a, 'c', code.toLowerCase()); await fill(a, 'a', 'neu-9876'); await fill(a, 'b', 'neu-9876'); await click(a, 'Neue PIN speichern'); await a.locator('nav').getByText('Gehälter').waitFor(); ok(await a.evaluate(() => I().wage.length === 3), 'Wiederherstellungscode setzt neue PIN');

  console.log('Störungen');
  await a.evaluate(async () => { const d = await fs.sub('Daten'), h = await d.getFileHandle('pc-aaa1.json'), w = await h.createWritable(); await w.write('{kaputt'); await w.close(); }); await a.evaluate(async () => { const id = I().driver[0].id; await save(() => [mk('e-nach', 'entry', { d: id, date: today(), s: '08:00', e: '09:00', korr: 0, stops: 0, note: '', kz: 'QX' }, 'QX')]); });
  const dk = await disk(a); ok(dk['pc-aaa1.json'] === '{kaputt' && Object.keys(dk).length === 3 && await a.evaluate(() => I().entry.length === 29), 'beschädigte Datei wird nicht überschrieben, Daten bleiben vollständig');
  await sync(m); ok(await cnt(m) === 29 && (await m.locator('#view').innerText()).includes('beschädigt'), 'anderer PC arbeitet weiter und warnt');
  const off = await m.evaluate(async () => { const o = fs.list; fs.list = async () => { throw new DOMException('weg', 'NotFoundError'); }; let r; try { await save(() => [mk('e-x', 'entry', {}, 'x')]); } catch (e) { r = e.message; } fs.list = o; return r; }); ok(off.includes('nichts gespeichert'), 'ohne Netzlaufwerk klare Meldung');

  console.log('Probemodus'); const d = await pc('ccc3'); await d.goto(url + '?demo'); await d.locator('nav').waitFor(); await d.waitForTimeout(3000); ok(await d.evaluate(() => I().entry.length > 60 && I().cut.length >= 3), 'Beispieldaten geladen');
  ok(JSON.parse(fs.readFileSync(path.join(root, 'version.json'))).version === await d.evaluate(() => APP_VERSION), 'Versionsnummern stimmen überein');
  const cdp = await ctx.newCDPSession(a), mf = (await cdp.send('Page.getAppManifest')).manifest, ie = (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors; ok(mf?.name === 'Fahrerzeiten' && new URL(mf.id).pathname === '/Fahrerzeiten/' && !ie.length, 'Browser erkennt eigene App-Kennung und Installierbarkeit');
  ok(!errs.length, 'keine JavaScript-Fehler ' + errs.join(' | ')); console.log(`\nALLES OK (${n} Prüfungen)`); await b.close(); srv.close();
})().catch(e => { console.error(e.message.slice(0, 1500), (e.stack || '').split('\n').filter(l => l.includes('test.js')).slice(0, 2).join('\n')); process.exit(1); });
