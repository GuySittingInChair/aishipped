import type { APIRoute } from 'astro';
import { PLAYLISTS, m3u } from '../../lib/playlists';

export const getStaticPaths = () => PLAYLISTS.map((p) => ({ params: { slug: p.slug } }));

export const GET: APIRoute = ({ params }) => {
	const p = PLAYLISTS.find((x) => x.slug === params.slug)!;
	return new Response(m3u(p.name, p.tracks), { headers: { 'content-type': 'audio/x-mpegurl' } });
};
