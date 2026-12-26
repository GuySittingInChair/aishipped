// Build-time numbering for the feed sources whose APIs can't jump straight to "item number k".
// Writes public/numbers/:
//   commons-featured.txt  every Featured Picture on Wikimedia Commons, as sorted page IDs (base-36 gaps),
//                         so item k is simply the k-th ID in the list
//   loc-years.json        Library of Congress photos split into year sections of at most 100,000
//                         (the deepest its API will page); item k = section by running total, then position
//   records-sections.json the Internet Archive's 78rpm records (Great 78 Project) split by how their identifier
//                         starts (78_a…, 78_b…, longer prefixes where needed) into sections of at most 20,000: the
//                         API reaches 10,000 deep, from the front (identifier A→Z) or the back (Z→A)
//   wellcome-N.txt        Wellcome Collection images with an open licence (public domain mark, CC0, CC BY) and a
//                         title, from its full weekly catalogue download, sorted by image ID, 10,000 per file
//   vam-max.json          the highest V&A object number (O1, O2, …) in use; the feed draws O-numbers up to it
//   weird-N.json          Wikipedia's own list of its unusual articles, with the list's one-line joke for each, 500 per file
// Run: node scripts/numbers.mjs   (the weekly snapshot workflow runs it too)
import { mkdir, writeFile } from 'node:fs/promises';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';

const UA = { 'User-Agent': 'aishipped-feed/1.0 (https://aishipped.lol; build numbering)' };
const out = new URL('../public/numbers/', import.meta.url);
await mkdir(out, { recursive: true });
const get = async (url, tries = 6) => {
	for (let i = 1; ; i++) {
		try {
			const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(90000) });
			if (!r.ok) throw new Error(`${r.status} ${url}`);
			return await r.json();
		} catch (e) { if (i >= tries) throw e; await new Promise((ok) => setTimeout(ok, (/^429/.test(e.message) ? 20000 : 3000) * i)); }
	}
};
// run jobs a few at a time, to be polite to each host
const pool = async (items, n, fn) => {
	const res = new Array(items.length); let next = 0;
	await Promise.all(Array.from({ length: n }, async () => { while (next < items.length) { const i = next++; res[i] = await fn(items[i]); } }));
	return res;
};

// ---- Commons: every featured picture ----------------------------------------------------
async function commons() {
	const ids = [];
	let cont = '';
	do {
		const d = await get(`https://commons.wikimedia.org/w/api.php?action=query&format=json&list=categorymembers&cmtitle=Category:Featured_pictures_on_Wikimedia_Commons&cmtype=file&cmprop=ids&cmlimit=500${cont}`);
		for (const m of d.query.categorymembers) ids.push(m.pageid);
		cont = d.continue?.cmcontinue ? `&cmcontinue=${encodeURIComponent(d.continue.cmcontinue)}` : '';
	} while (cont);
	ids.sort((a, b) => a - b);
	await writeFile(new URL('commons-featured.txt', out), ids.map((v, i) => (v - (ids[i - 1] ?? 0)).toString(36)).join(','));
	console.log(`numbers: commons featured pictures ${ids.length}`);
}

// ---- Library of Congress: photos by year --------------------------------------------------
const LOC = 'https://www.loc.gov/photos/?fo=json&c=1&fa=online-format:image&at=pagination.of';
// with at=pagination.of the answer comes back flat: { "pagination.of": n }
const locOf = (d) => d['pagination.of'] ?? d.pagination?.of ?? 0;
// loc.gov blocks a client for about an hour after bursts, so one request at a time, 2 seconds apart
const nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
const locCount = async (from, to) => { await nap(2000); return locOf(await get(`${LOC}&dates=${from}/${to}`)); };
async function loc() {
	const total = locOf(await get(LOC));
	// start with wide spans, split any span over the limit into halves until every piece fits
	const LIMIT = 100000;
	let spans = [[1000, 1499], [1500, 1599], [1600, 1699], [1700, 1799], ...Array.from({ length: 23 }, (_, i) => [1800 + i * 10, 1809 + i * 10]), [2030, 2099]];
	const done = [];
	while (spans.length) {
		const counted = await pool(spans, 1, async ([a, b]) => [a, b, await locCount(a, b)]);
		spans = [];
		for (const [a, b, n] of counted) {
			if (!n) continue;
			if (n <= LIMIT) done.push({ from: a, to: b, n });
			else if (a === b) throw new Error(`LoC year ${a} alone has ${n} photos, over ${LIMIT}`);
			else { const m = Math.floor((a + b) / 2); spans.push([a, m], [m + 1, b]); }
		}
	}
	done.sort((x, y) => x.from - y.from);
	const dated = done.reduce((s, x) => s + x.n, 0);
	await writeFile(new URL('loc-years.json', out), JSON.stringify({ total, dated, sections: done }));
	console.log(`numbers: LoC ${dated} dated photos of ${total}, in ${done.length} sections`);
}

// ---- Internet Archive: 78rpm records by identifier prefix -----------------------------------
// (by year doesn't work: 104,412 of them have no year.) Identifiers match case-insensitively here.
const IA = 'https://archive.org/advancedsearch.php?fl[]=identifier&rows=0&output=json&q=';
const iaCount = async (q) => { const d = await get(IA + encodeURIComponent(q)); if (!d.response) throw new Error(`${q}: ${JSON.stringify(d).slice(0, 200)}`); return d.response.numFound; };
const CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789_'.split(''); // a hyphen in a wildcard query breaks the archive's search
async function records() {
	const total = await iaCount('collection:georgeblood');
	const LIMIT = 20000;
	const sections = [];
	// split a prefix into: the exact identifier (if one is just the prefix), prefix + each character, and
	// "the rest" (prefix followed by any other character), so nothing falls through the gaps
	const rest = (p) => `identifier:${p}* AND NOT identifier:${p} AND NOT (${CHARS.map((c) => `identifier:${p}${c}*`).join(' OR ')})`;
	async function split(p) {
		const [exact, others] = await Promise.all([iaCount(`collection:georgeblood AND identifier:${p}`), iaCount(`collection:georgeblood AND ${rest(p)}`)]);
		if (exact) sections.push({ q: `identifier:${p}`, label: p, n: exact });
		if (others) { if (others > LIMIT) throw new Error(`"${p}" + other characters has ${others}`); sections.push({ q: rest(p), label: `${p} + other characters`, n: others }); }
		return CHARS.map((c) => p + c);
	}
	let prefixes = await split('78_');
	while (prefixes.length) {
		const counted = await pool(prefixes, 2, async (p) => [p, await iaCount(`collection:georgeblood AND identifier:${p}*`)]);
		prefixes = [];
		for (const [p, n] of counted) {
			if (!n) continue;
			if (n <= LIMIT) sections.push({ q: `identifier:${p}*`, label: `${p}…`, n });
			else prefixes.push(...await split(p));
		}
	}
	const other = await iaCount('collection:georgeblood AND NOT identifier:78_*');
	if (other) sections.push({ q: 'NOT identifier:78_*', label: 'other identifiers', n: other });
	sections.sort((a, b) => a.label.localeCompare(b.label));
	const counted = sections.reduce((a, s) => a + s.n, 0);
	await writeFile(new URL('records-sections.json', out), JSON.stringify({ total, counted, sections }));
	console.log(`numbers: 78s ${counted} of ${total} in ${sections.length} sections${counted !== total ? ' (MISMATCH: the collection changed while counting, or sections overlap)' : ''}`);
}

// ---- Wellcome Collection: every openly licensed image -----------------------------------------
const WELLCOME_OPEN = new Set(['pdm', 'cc-0', 'cc-by']);
async function wellcome() {
	const r = await fetch('https://data.wellcomecollection.org/catalogue/v2/images.json.gz', { headers: UA, signal: AbortSignal.timeout(600000) });
	if (!r.ok) throw new Error(`${r.status} wellcome download`);
	const ids = [];
	let all = 0;
	for await (const line of createInterface({ input: Readable.fromWeb(r.body).pipe(createGunzip()) })) {
		if (!line.trim()) continue;
		all++;
		const d = JSON.parse(line);
		const loc = d.locations?.find((l) => /info\.json$/.test(l.url));
		if (loc && WELLCOME_OPEN.has(loc.license?.id) && d.source?.title) ids.push(d.id);
	}
	ids.sort();
	const PER = 10000;
	const files = Math.ceil(ids.length / PER);
	for (let i = 0; i < files; i++) await writeFile(new URL(`wellcome-${i}.txt`, out), ids.slice(i * PER, (i + 1) * PER).join(','));
	await writeFile(new URL('wellcome.json', out), JSON.stringify({ total: ids.length, per: PER, files, catalogue: all }));
	console.log(`numbers: wellcome ${ids.length} open images of ${all}, ${files} files`);
}

// ---- V&A: the highest object number in use -------------------------------------------------------
// O-numbers are mostly in use (about 7 in 10) but with long gaps, so look in blocks: a block "exists" if
// any of 8 consecutive numbers does
const vamHas = async (n) => (await fetch(`https://api.vam.ac.uk/v2/museumobject/O${n}`, { headers: UA, signal: AbortSignal.timeout(30000) })).ok;
const vamBlock = async (n) => (await pool(Array.from({ length: 8 }, (_, i) => n + i), 4, vamHas)).some(Boolean);
async function vam() {
	let top = 0;
	for (const step of [50000, 2000, 50]) {
		const from = top || 1000000;
		const points = Array.from({ length: step === 50000 ? 40 : 26 }, (_, i) => from + i * step);
		const hits = await pool(points, 2, async (n) => [n, await vamBlock(n)]);
		top = Math.max(top, ...hits.filter(([, ok]) => ok).map(([n]) => n));
	}
	// then one by one, 200 at a time, until a whole 200 in a row are missing
	let max = top;
	for (let from = top; ; from += 200) {
		const got = await pool(Array.from({ length: 200 }, (_, i) => from + i), 4, async (n) => [n, await vamHas(n)]);
		const found = got.filter(([, ok]) => ok).map(([n]) => n);
		if (!found.length) break;
		max = Math.max(max, ...found);
	}
	await writeFile(new URL('vam-max.json', out), JSON.stringify({ max }));
	console.log(`numbers: V&A highest object number found O${max}`);
}

// ---- Project Gutenberg: the whole catalogue, by eBook number ----------------------------------
// Gutenberg publishes its full catalogue as one CSV. Seeded and private mode draw eBook numbers 1…top from this
// copy exactly as normal mode draws them from gutendex, so the "free books" source works the same way everywhere.
// gutenberg-N.json holds eBook numbers N×PER+1 … (N+1)×PER, one slot each: [title, line under it] or 0 when that
// number is unused, isn't a text, or matches the never-show list (0 means "drawn again").
const csvRows = function* (text) {
	let row = [], f = '', q = false;
	for (let i = 0; i < text.length; i++) {
		const c = text[i];
		if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
		else if (c === '"') q = true;
		else if (c === ',') { row.push(f); f = ''; }
		else if (c === '\n') { row.push(f.replace(/\r$/, '')); yield row; row = []; f = ''; }
		else f += c;
	}
	if (f || row.length) { row.push(f); yield row; }
};
// "Melville, Herman, 1819-1891 [Editor]" → { name: "Herman Melville", years: "1819–1891" }
const gutAuthor = (a) => {
	const s = a.replace(/\s*\[[^\]]*\]\s*$/, '').trim();
	const m = s.match(/,\s*((?:\d+\??|\?)?\s*(?:BCE?)?\s*-\s*(?:\d+\??)?\s*(?:BCE?)?)$/);
	const base = (m ? s.slice(0, m.index) : s).replace(/\s*\([^)]*\)/g, '').trim();
	const [last, ...rest] = base.split(', ');
	// "Ward, Humphry, Mrs." → "Mrs. Humphry Ward"
	const title = rest.filter((x) => /^(Mrs?|Ms|Miss|Dr|Sir|Lady|Lord|Rev|Mme|Mlle|Baron(ess)?|Count(ess)?)\.?$/.test(x));
	const first = rest.filter((x) => !title.includes(x));
	return { name: [...title, ...first, last].filter(Boolean).join(' '), years: m ? m[1].replace(/\s*-\s*/, '–').trim() : '' };
};
async function gutenberg() {
	const { blockRegex } = await import('../src/data/block.mjs');
	const { readFile } = await import('node:fs/promises');
	const BLOCK = blockRegex(await readFile(new URL('../src/data/blocklist.txt', import.meta.url), 'utf8'));
	const r = await fetch('https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv', { headers: UA, signal: AbortSignal.timeout(300000) });
	if (!r.ok) throw new Error(`${r.status} gutenberg catalogue`);
	const rows = csvRows(await r.text());
	const head = rows.next().value;
	const col = Object.fromEntries(head.map((h, i) => [h, i]));
	if (col['Text#'] == null || col.Title == null) throw new Error(`unexpected catalogue columns: ${head.join(',')}`);
	const books = new Map();
	let blocked = 0;
	for (const row of rows) {
		const id = Number(row[col['Text#']]);
		if (!Number.isInteger(id) || id < 1 || row[col.Type] !== 'Text') continue;
		const title = row[col.Title].split(/\r?\n/).map((t) => t.trim()).filter(Boolean).join(': ');
		if (!title) continue;
		const authors = row[col.Authors] ? row[col.Authors].split('; ').map(gutAuthor) : [];
		const subjects = row[col.Subjects] ? row[col.Subjects].split('; ').slice(0, 2) : [];
		const sub = [authors.map((a) => a.name).join(', '), authors[0]?.years, subjects.join('; ')].filter(Boolean).join(' · ');
		if (BLOCK.test(`${title} \n ${sub} \n ${row[col.Subjects] ?? ''} \n ${row[col.Bookshelves] ?? ''}`)) { blocked++; continue; }
		books.set(id, [title, sub]);
	}
	if (books.size < 50000) throw new Error(`only ${books.size} books in the catalogue: keeping last week's copy`);
	const top = Math.max(...books.keys());
	const PER = 500;
	const files = Math.ceil(top / PER);
	for (let i = 0; i < files; i++) {
		const slots = Array.from({ length: PER }, (_, j) => books.get(i * PER + j + 1) ?? 0);
		await writeFile(new URL(`gutenberg-${i}.json`, out), JSON.stringify(slots));
	}
	await writeFile(new URL('gutenberg.json', out), JSON.stringify({ top, per: PER, files, books: books.size }));
	console.log(`numbers: gutenberg ${books.size} texts up to eBook #${top} (${blocked} on the never-show list), ${files} files`);
}

// ---- Wikipedia's "Unusual articles" list ------------------------------------------------------------
// The list is a page made of subpages; each table row is an article and a dry one-line comment on it.
async function weird() {
	const { blockRegex } = await import('../src/data/block.mjs');
	const { readFile } = await import('node:fs/promises');
	const BLOCK = blockRegex(await readFile(new URL('../src/data/blocklist.txt', import.meta.url), 'utf8'));
	const raw = async (t) => {
		const r = await fetch(`https://en.wikipedia.org/w/index.php?action=raw&title=${encodeURIComponent(t)}`, { headers: UA, signal: AbortSignal.timeout(60000) });
		if (!r.ok) throw new Error(`${r.status} ${t}`);
		return r.text();
	};
	const clean = (t) => t.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, '').replace(/<[^>]+>/g, ' ')
		.replace(/\{\{spnd?\}\}|\{\{snd\}\}/g, ' – ').replace(/\{\{[^{}]*\}\}/g, '').replace(/\{\{[^{}]*\}\}/g, '')
		.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\[https?:\S+ ([^\]]*)\]/g, '$1').replace(/'{2,}/g, '').replace(/&nbsp;/g, ' ').replace(/&ndash;/g, '–').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
	const subs = [...(await raw('Wikipedia:Unusual articles')).matchAll(/^\{\{(\/[^}|]+)\}\}/gm)].map((m) => m[1].trim());
	// the never-show list is about subjects; this list also needs its bawdy corner left out
	const RUDE = /sex|penis|penile|phall|genital|testic|scrot|vagin|vulva|breast|nipple|nude|naked|porn|orgy|orgasm|erotic|masturb|prostitut|brothel|fetish|condom|incest|bestial|necrophil|rape|fuck|shit|cunt|fart|feces|faeces|excrement|defecat|semen|ejaculat|intercourse|castrat|suicid|fetus|foetus|cannibal|lynch|massacre|genocid|slur|racis|eugenic/i;
	const list = new Map();
	for (const s of subs) for (const row of (await raw('Wikipedia:Unusual articles' + s)).split(/^\|-.*$/m)) {
		const m = /^\|[^\n]*?\[\[([^\]|#]+)[^\]]*\]\][^\n]*\n\|\s*(?:width="?\d+%"?\s*\|)?([\s\S]*)$/m.exec(row.trim());
		if (!m || /^(File|Image|Category|Wikipedia):/i.test(m[1])) continue;
		const joke = clean(m[2].split(/\n(?:\||\})/)[0]);
		if (joke.length > 8 && joke.length < 400 && !BLOCK.test(`${m[1]} \n ${joke}`) && !RUDE.test(`${m[1]} ${joke}`)) list.set(m[1].trim(), joke);
	}
	if (list.size < 1000) throw new Error(`only ${list.size} unusual articles: keeping last week's copy`);
	const all = [...list], PER = 500, files = Math.ceil(all.length / PER);
	for (let i = 0; i < files; i++) await writeFile(new URL(`weird-${i}.json`, out), JSON.stringify(all.slice(i * PER, (i + 1) * PER)));
	await writeFile(new URL('weird.json', out), JSON.stringify({ total: all.length, per: PER, files }));
	console.log(`numbers: ${all.length} unusual articles from ${subs.length} lists, ${files} files`);
}

const jobs = { commons, loc, records, wellcome, vam, gutenberg, weird };
const only = process.argv.slice(2);
for (const [name, fn] of Object.entries(jobs)) {
	if (only.length && !only.includes(name)) continue;
	try { await fn(); } catch (e) { console.warn(`numbers ${name}: ${e.message}`); process.exitCode = 1; }
}
