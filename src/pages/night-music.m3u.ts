// The old address keeps working: every Night Music song, in order, from this site.
import type { APIRoute } from 'astro';
import tracks from '../data/night-music.json';
import { m3u } from '../lib/playlists';

export const GET: APIRoute = () => new Response(m3u('Everything', tracks), { headers: { 'content-type': 'audio/x-mpegurl' } });
