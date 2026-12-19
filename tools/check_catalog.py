"""Offline checks for the three linked JSON resources. Requires Python 3.9+."""
from pathlib import Path
import json
import re

assets = Path(__file__).resolve().parents[1] / "app/src/main/assets"
def read(name):
    return json.loads((assets / (name + ".json")).read_text(encoding="utf-8"))

scenes, places, credits = map(read, ("scenes", "places", "credits"))
ids = set()
films = {}
for r in scenes:
    assert r['id'] not in ids, r
    ids.add(r['id'])
    assert all(r[k].strip() for k in ('title','plot','note','place','city','cast','genre','director')), r
    assert r['kind'] in ('с', 'р', 'д'), r
    assert re.fullmatch(r'\d\d:[0-5]\d:[0-5]\d', r['time']), r
    if r['end']:
        assert re.fullmatch(r'\d\d:[0-5]\d:[0-5]\d', r['end']) and r['time']<r['end'], r
    assert credits['sources'][r['ref']].startswith('https://'), r
    if r['img']:
        assert r['img'] in credits['photos'], r
        assert (assets/'photos'/(r['img']+'.jpg')).read_bytes().startswith(b'\xff\xd8'), r
    y,x = r['geo']
    assert 41 <= y <= 82 and (19 <= x <= 180 or -180 <= x <= -169), r
    key = r['title'],r['year']
    desc = r['country'],r['plot'],r['director'],r['cast'],r['genre']
    assert films.setdefault(key,desc)==desc,r
for title, country, year, movie_id, place, city, lat, lng, pid in places:
    key = 'p'+str(pid)
    assert key not in ids and title and place and city and movie_id and year, key
    assert 41<=lat<=82 and (19<=lng<=180 or -180<=lng<=-169), key
    ids.add(key)
assert read("land") and read("roads")
print(f'OK. {len(films)} films, {len(scenes)} timed scenes, {len(places)} archive entries.')

# A cover belongs to a film. Photos and stills belong to individual places.
covers = credits['covers']
used = set()
by_film = {}
def check_poster(name):
    assert re.fullmatch('[a-z0-9]+',name),name
    assert (assets/'posters'/(name+'.jpg')).read_bytes().startswith(b'\xff\xd8'), name
    assert len(covers[name])==2 and all(u.startswith('https://') for u in covers[name]),name
    used.add(name)
for scene in scenes:
    title_key = scene['title'],scene['year']
    cover = scene['poster']
    assert by_film.setdefault(title_key,cover)==cover,title_key
    check_poster(cover)
    assert scene['img'] or scene.get('frame'),scene['id']
for movie in {str(row[3]) for row in places}:
    check_poster(credits['archivePosters'][movie])
for ident in [r['frame'] for r in scenes if r.get('frame')]+list(credits['archiveFrames'].values()):
    assert ident in credits['photos'] and (assets/'photos'/(ident+'.jpg')).exists(),ident
assert used==set(covers)
print(f'OK. {len(used)} local covers, {sum(bool(r.get("frame")) for r in scenes)} paired scenes.')
