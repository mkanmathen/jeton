#!/usr/bin/env python3
"""Checks game folders: files present, meta.json valid, kapak.svg well-formed, script syntax."""
import json, os, re, subprocess, sys, tempfile
import xml.dom.minidom

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'oyunlar')
slugs = sys.argv[1:] or sorted(os.listdir(root))
bad = 0
for slug in slugs:
    d, errs = os.path.join(root, slug), []
    if not os.path.isdir(d):
        print('HATA', slug, 'klasör yok'); bad += 1; continue
    try:
        m = json.load(open(os.path.join(d, 'meta.json'), encoding='utf-8'))
        if m.get('slug') != slug: errs.append('meta.json: slug klasör adıyla aynı değil')
        if not m.get('title'): errs.append('meta.json: title yok')
        if not m.get('description') or len(m['description']) > 110: errs.append('meta.json: description yok ya da 110 karakterden uzun')
        if not (isinstance(m.get('fis'), (int, float)) and m['fis'] > 0): errs.append('meta.json: fis (bir fiş için puan) pozitif sayı olmalı')
        t = m.get('tags')
        if not (isinstance(t, list) and len(t) == 2 and t[0] in ('2D', '3D')): errs.append('meta.json: tags ["2D"|"3D", "girdiler"] olmalı')
    except Exception as e:
        errs.append('meta.json: %s' % e)
    try:
        svg = open(os.path.join(d, 'kapak.svg'), encoding='utf-8').read()
        xml.dom.minidom.parseString(svg.encode('utf-8'))
        if 'viewBox="0 0 400 250"' not in svg: errs.append('kapak.svg: viewBox 0 0 400 250 olmalı')
        if len(svg.encode('utf-8')) > 3000: errs.append('kapak.svg: çok büyük')
        if '<script' in svg or 'href=' in svg: errs.append('kapak.svg: script ya da dış bağlantı olamaz')
    except Exception as e:
        errs.append('kapak.svg: %s' % e)
    try:
        html = open(os.path.join(d, 'index.html'), encoding='utf-8').read()
        scripts = re.findall(r'<script>(.*?)</script>', html, re.S)
        if not scripts: errs.append('index.html: satır içi script yok')
        if slug != 'tunel-yilani':
            if '../../ortak/jeton.js' not in html or '../../ortak/jeton.css' not in html: errs.append('index.html: ortak altyapı yüklenmiyor')
            if ("id: '%s'" % slug) not in html and ('id: "%s"' % slug) not in html: errs.append('index.html: Jeton.game id slug ile aynı değil')
        for s in scripts:
            with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as f:
                f.write(s); name = f.name
            r = subprocess.run(['node', '--check', name], capture_output=True, text=True)
            os.unlink(name)
            if r.returncode: errs.append('index.html: ' + r.stderr.strip().split('\n')[-1])
    except Exception as e:
        errs.append('index.html: %s' % e)
    if errs:
        bad += 1; print('HATA', slug); [print('   ', e) for e in errs]
    else:
        print('tamam', slug)
sys.exit(1 if bad else 0)
