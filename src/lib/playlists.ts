// Night Music playlists for VLC: plain .m3u files that list the site's own MP3s by full https address.
// VLC plays a playlist from top to bottom and goes on to the next song by itself; the "shuffled" ones are pre-mixed
// (a fixed seed per night, so every build makes the same files).
import tracks from '../data/night-music.json';

export type Track = (typeof tracks)[number];
const SITE = 'https://aishipped.lol';

function mulberry32(seed: number) {
	return () => {
		seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
const shuffled = (list: Track[], seed: number) => {
	const a = [...list], r = mulberry32(seed);
	for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
	return a;
};
const has = (re: RegExp) => (t: Track) => re.test(t.title);

export const PLAYLISTS: { slug: string; name: string; about: string; tracks: Track[] }[] = [
	...[1, 2, 3, 4, 5].map((n) => ({ slug: `shuffle-${n}`, name: `Shuffled night ${n}`, about: 'everything, mixed', tracks: shuffled(tracks, 1000 + n) })),
	{ slug: 'everything', name: 'Everything in order', about: 'all of it, track 1 to the end', tracks },
	{ slug: 'nocturnes', name: 'Nocturnes', about: 'the slow, quiet night pieces', tracks: tracks.filter(has(/Nocturne/)) },
	{ slug: 'preludes', name: 'Preludes', about: 'short pieces, many under two minutes', tracks: tracks.filter(has(/Prelude/)) },
	{ slug: 'waltzes', name: 'Waltzes', about: 'light and turning', tracks: tracks.filter(has(/Waltz|Valse/)) },
	{ slug: 'mazurkas', name: 'Mazurkas', about: 'Polish dances, small and moody', tracks: tracks.filter(has(/Mazurka/)) },
	{ slug: 'big-pieces', name: 'Big pieces', about: 'ballades, polonaises, impromptus, the fantasy, the cello sonata', tracks: tracks.filter((t) => t.composer === 'Chopin' && /Ballade|Polonaise|Fantas|Impromptu|Sonata|Allegro|Tarantelle|Variations/.test(t.title)) },
	{ slug: 'beethoven', name: 'Beethoven', about: 'the Eroica, the Eighth, and the Fifth on piano', tracks: tracks.filter((t) => t.composer.includes('Beethoven')) },
];

export const fileUrl = (t: Track) => `${SITE}/music/${encodeURIComponent(t.file)}`;
export const playlistUrl = (slug: string) => `${SITE}/playlists/${slug}.m3u`;

export function m3u(name: string, list: Track[]) {
	const lines = ['#EXTM3U', `#PLAYLIST:Night Music - ${name}`];
	for (const t of list) lines.push(`#EXTINF:${t.secs},${t.composer} - ${t.title}`, fileUrl(t));
	return lines.join('\n') + '\n';
}

export const hours = (list: Track[]) => {
	const m = Math.round(list.reduce((s, t) => s + t.secs, 0) / 60);
	return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
};
