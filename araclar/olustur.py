#!/usr/bin/env python3
"""Rebuilds index.html (the walkable hall) and liste.html (the plain list) from oyunlar/*/meta.json and kapak.svg."""
import html, json, locale, os, re

here = os.path.dirname(os.path.abspath(__file__))
site = os.path.join(here, '..')
root = os.path.join(site, 'oyunlar')
FIRST = ['tunel-yilani']          # shown before the rest
TR = 'abcçdefgğhıijklmnoöprsştuüvyz'

def key(title):
    t = title.replace('I', 'ı').replace('İ', 'i').lower()
    return [TR.index(c) if c in TR else 99 for c in t]

games = []
for slug in sorted(os.listdir(root)):
    d = os.path.join(root, slug)
    if not os.path.isfile(os.path.join(d, 'meta.json')):
        continue
    m = json.load(open(os.path.join(d, 'meta.json'), encoding='utf-8'))
    svg = open(os.path.join(d, 'kapak.svg'), encoding='utf-8').read()
    alt = re.search(r'aria-label="([^"]*)"', svg)
    m['alt'] = html.unescape(alt.group(1)) if alt else m['title']
    games.append(m)

games.sort(key=lambda m: (FIRST.index(m['slug']) if m['slug'] in FIRST else len(FIRST), 0 if m['tags'][0] == '3D' else 1, key(m['title'])))
e = html.escape
cards = []
for i, m in enumerate(games):
    cards.append('''      <li class="game" data-kind="%s">
        <a href="oyunlar/%s/">
          <img src="oyunlar/%s/kapak.svg" width="400" height="250" alt="%s"%s>
          <div class="info">
            <h3>%s</h3>
            <p>%s</p>
            <div class="meta"><span>%s</span><span>%s</span><span class="play">Oyna →</span></div>
          </div>
        </a>
      </li>''' % (e(m['tags'][0]), m['slug'], m['slug'], e(m['alt']), '' if i < 6 else ' loading="lazy"', e(m['title']), e(m['description']), e(m['tags'][0]), e(m['tags'][1])))

n3 = sum(1 for m in games if m['tags'][0] == '3D')
page = open(os.path.join(here, 'sablon.html'), encoding='utf-8').read()
page = page.replace('{{KARTLAR}}', '\n'.join(cards)).replace('{{TOPLAM}}', str(len(games))).replace('{{N3D}}', str(n3)).replace('{{N2D}}', str(len(games) - n3))
open(os.path.join(site, 'liste.html'), 'w', encoding='utf-8').write(page)

hall = open(os.path.join(here, 'salon.html'), encoding='utf-8').read()
data = json.dumps([{'s': m['slug'], 't': m['title'], 'k': m['tags'][0]} for m in games], ensure_ascii=False, separators=(',', ':'))
hall = hall.replace('{{OYUNLAR}}', data).replace('{{TOPLAM}}', str(len(games)))
open(os.path.join(site, 'index.html'), 'w', encoding='utf-8').write(hall)
print('%d oyun (%d 3D, %d 2D)' % (len(games), n3, len(games) - n3))
