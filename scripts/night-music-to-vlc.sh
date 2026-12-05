#!/usr/bin/env bash
# Night Music → VLC on your phone, for good.
#
# A web page can't put files into another app on an iPhone, but VLC can take them from a computer over Wi-Fi
# ("Sharing via WiFi"). This sends every Night Music song into VLC's own library, where it stays, with no signal
# needed afterwards. Each song is labelled first so VLC sorts it by itself:
#   album  "Night Music"   (VLC: Audio → Albums → Night Music → the shuffle button plays all of it, mixed, forever)
#   genre  Nocturnes / Preludes / Waltzes / Mazurkas / Big pieces / Beethoven / Other Chopin  (VLC: Audio → Genres)
# The labelled copies are kept in ~/Music/Night Music (VLC); the site's own files are not changed.
# Songs already sent to the same phone are skipped, so it is safe to run again (e.g. after new songs are added).
#
# Usage: night-music-to-vlc [phone address]    (the address VLC shows under Sharing via WiFi, e.g. http://192.168.1.23)
set -euo pipefail

SITE="${NIGHT_MUSIC_SITE:-$HOME/projects/aishipped}"
SRC="$SITE/public/music"
LIST="$SITE/src/data/night-music.json"
OUT="$HOME/Music/Night Music (VLC)"
STATE="$HOME/.cache/night-music-vlc"
mkdir -p "$OUT" "$STATE"

genre_of() {   # the same groups as the site's VLC playlists (src/lib/playlists.ts)
	local composer="$1" title="$2"
	case "$composer" in *Beethoven*) echo "Beethoven"; return;; esac
	case "$title" in
		*Nocturne*) echo "Nocturnes";;
		*Prelude*) echo "Preludes";;
		*Waltz*|*Valse*) echo "Waltzes";;
		*Mazurka*) echo "Mazurkas";;
		*Ballade*|*Polonaise*|*Fantas*|*Impromptu*|*Sonata*|*Allegro*|*Tarantelle*|*Variations*) echo "Big pieces";;
		*) echo "Other Chopin";;
	esac
}

echo "== Labelling the songs (album Night Music, genre = which list) =="
total=$(python3 -c 'import json,sys; print(len(json.load(open(sys.argv[1]))))' "$LIST")
python3 -c '
import json, sys
for t in json.load(open(sys.argv[1])):
    print("\t".join([str(t["n"]), t["file"], t["composer"], t["title"]]))
' "$LIST" | while IFS=$'\t' read -r n file composer title; do
	dest="$OUT/$file"
	[ -s "$dest" ] && [ "$dest" -nt "$SRC/$file" ] && continue
	genre=$(genre_of "$composer" "$title")
	ffmpeg -v error -y -i "$SRC/$file" -map 0:a -c copy -map_metadata -1 -id3v2_version 3 \
		-metadata title="$title" -metadata artist="$composer" -metadata composer="$composer" \
		-metadata album="Night Music" -metadata album_artist="Night Music" -metadata genre="$genre" \
		-metadata track="$n/$total" -metadata comment="aishipped.lol/music" "$dest"
	echo "  $n/$total $title  [$genre]"
done
echo "  all $total labelled, in: $OUT"
echo

addr="${1:-}"
if [ -z "$addr" ]; then
	echo "On the iPhone:"
	echo "  1. Open VLC, tap the Network tab, turn on  Sharing via WiFi."
	echo "  2. It shows an address like  http://192.168.1.23  (phone and computer on the same Wi-Fi)."
	echo "  3. Keep VLC open with the screen on until this finishes."
	echo
	read -r -p "Type the address VLC shows, then Enter: " addr
fi
addr="${addr%/}"
if [ -z "$addr" ]; then echo "No address typed. Run it again when VLC shows one."; exit 1; fi
case "$addr" in http://*|https://*) ;; *) addr="http://$addr";; esac

if ! curl -s -o /dev/null --max-time 5 "$addr/"; then
	echo "Can't reach $addr. Check: VLC open on the phone, Sharing via WiFi on, same Wi-Fi as this computer."
	exit 1
fi

sent="$STATE/sent-$(echo "$addr" | tr -c 'A-Za-z0-9' '_').txt"
touch "$sent"
echo "== Sending to VLC at $addr =="
ok=0; skip=0; fail=0; i=0
while IFS= read -r -d '' f; do
	i=$((i + 1))
	name=$(basename "$f")
	if grep -qxF "$name" "$sent"; then skip=$((skip + 1)); continue; fi
	code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 600 -F "files[]=@$f;type=audio/mpeg" "$addr/upload.json" || echo 000)
	if [ "$code" = 200 ]; then echo "$name" >> "$sent"; ok=$((ok + 1)); echo "  sent $i/$total  $name"
	else fail=$((fail + 1)); echo "  FAILED ($code)  $name"; fi
done < <(find "$OUT" -maxdepth 1 -name '*.mp3' -print0 | sort -z -V)

echo
echo "Done: $ok sent, $skip already there, $fail failed."
[ "$fail" -gt 0 ] && echo "Run it again to retry the failed ones (VLC must stay open with the screen on)."
echo
echo "In VLC: Audio → Albums → Night Music → tap the shuffle button. Or Audio → Genres for Nocturnes, Preludes, …"
echo "They stay in VLC; no signal needed."
