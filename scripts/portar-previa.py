#!/usr/bin/env python3
"""Gera o site a partir da prévia (um index.html com várias "vistas" trocadas pelo #).

Uso: python3 scripts/portar-previa.py CAMINHO/da/previa   (pasta com index.html e img/)

Para cada vista, tira do HTML o que pertence às outras (data-vista / data-fora),
troca os links #vista por endereços reais e grava src/partials/<vista>.html.
Também grava src/styles/site.css, public/js/site.js, src/data/faqs.json e copia as fotos.
Não edite os arquivos gerados à mão: mude a prévia e rode de novo.
"""
import re, json, html, sys, shutil, pathlib
from PIL import Image

PREVIA = pathlib.Path(sys.argv[1])
RAIZ = pathlib.Path(__file__).resolve().parent.parent
doc = (PREVIA / 'index.html').read_text(encoding='utf-8')

ROTAS = {'inicio': '/', 'degustacao': '/degustacao', 'kits': '/kits',
         'cervejas-de-monte-verde': '/cervejas-de-monte-verde', 'cardapio': '/cardapio', 'eventos': '/o-que-fazer-em-monte-verde',
         'nossa-historia': '/nossa-historia'}

def entre(s, ini, fim, inclui_fim=False):
    a = s.index(ini); b = s.index(fim, a)
    return s[a:b + (len(fim) if inclui_fim else 0)]

def grava(rel, s):
    p = RAIZ / rel; p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(s.rstrip('\n') + '\n', encoding='utf-8')

def fim_do_elemento(s, pos_abre, tag):
    """Índice logo depois do </tag> que fecha o elemento aberto em pos_abre."""
    n = 0
    for m in re.finditer(r'<(/?)%s\b[^>]*>' % re.escape(tag), s[pos_abre:]):
        n += -1 if m.group(1) else 1
        if n == 0:
            return pos_abre + m.end()
    raise ValueError('elemento sem fechamento: ' + s[pos_abre:pos_abre + 80])

def filtra(s, vista):
    """Deixa só o que aparece na vista: mesma regra do script da prévia."""
    pad = re.compile(r'<(\w+)\b[^>]*?\bdata-(vista|fora)="([^"]*)"[^>]*>')
    i = 0
    while True:
        m = pad.search(s, i)
        if not m: break
        tag, tipo, val = m.group(1), m.group(2), m.group(3)
        some = (val != vista) if tipo == 'vista' else (vista in val.split())
        if some:
            s = s[:m.start()] + s[fim_do_elemento(s, m.start(), tag):]
            i = m.start()
        else:
            abre = re.sub(r'\s+hidden(?=[\s>])', '', m.group(0))
            s = s[:m.start()] + abre + s[m.end():]
            i = m.start() + len(abre)
    return s

_dim = {}
def dimensoes(s):
    """Põe width/height em cada <img> (o navegador reserva o espaço e a página não pula ao carregar)
    e marca a primeira foto grande da página como prioridade de carregamento."""
    primeira = [True]
    def troca(m):
        tag = m.group(0); src = re.search(r'src="img/([^"]+)"', tag)
        if not src or ' width=' in tag: return tag
        nome = src.group(1)
        if nome not in _dim: _dim[nome] = Image.open(PREVIA / 'img' / nome).size
        w, h = _dim[nome]; extra = ' width="%d" height="%d"' % (w, h)
        if 'loading="lazy"' not in tag and w >= 600 and primeira[0]:
            primeira[0] = False; extra += ' fetchpriority="high"'
        return tag[:-1] + extra + '>'
    return re.sub(r'<img\b[^>]*>', troca, s)

def links(s):
    for v, u in ROTAS.items():
        s = s.replace('href="#%s"' % v, 'href="%s"' % u)
    return s.replace('src="img/', 'src="/img/')

# CSS
css = entre(doc, '<style>', '</style>')[len('<style>'):]
css = re.sub(r'\n\.aviso\{[^\n]*', '', css)
# width/height nas fotos pedem height:auto para não esticar onde o CSS só define a largura
css = css.replace('img{display:block;max-width:100%}', 'img{display:block;max-width:100%;height:auto}', 1)
assert 'max-width:100%;height:auto}' in css
grava('src/styles/site.css', css.strip('\n'))

# JS: tudo, menos a troca de páginas pelo # (no site cada página tem endereço próprio)
js = entre(doc, '<script>\n// Horários', '</script>')[len('<script>\n'):]
a = js.index('// Páginas da prévia'); b = js.index("window.addEventListener('hashchange', mostra); mostra();")
js = js[:a] + js[b + len("window.addEventListener('hashchange', mostra); mostra();"):].lstrip('\n')
assert 'mostra' not in js and 'VISTAS' not in js
js = js.replace('// Horários cadastrados (fuso de São Paulo). A CONFIRMAR antes de publicar no site real.',
                '// Horários das lojas (fuso de São Paulo). Gerado da prévia por scripts/portar-previa.py.')
grava('public/js/site.js', js)

# Corpo de cada página: do cabeçalho até a barra de baixo
corpo = entre(doc, '<header class="hdr">', '<script>\n// Horários')
assert 'class="aviso"' not in corpo
faqs = {}
for v in ROTAS:
    s = links(dimensoes(filtra(corpo, v)))
    assert 'data-fora="%s"' % v not in s
    assert not re.search(r'data-vista="(?!%s")' % re.escape(v), s), v
    s = s.replace('data-v="%s"' % v, 'data-v="%s" aria-current="page"' % v)
    grava('src/partials/%s.html' % v, s)
    qa = re.findall(r'<details><summary>(.*?)</summary><p>(.*?)</p></details>', s, flags=re.S)
    limpa = lambda t: html.unescape(re.sub(r'<[^>]+>', '', t)).strip()
    faqs[v] = [{'q': limpa(q), 'a': limpa(r)} for q, r in qa]

# Página 404: mesma moldura, sem conteúdo de nenhuma vista
s = links(dimensoes(filtra(corpo, '404')))
aviso = '''<section class="section"><div class="container">
  <p class="rotulo">Erro 404</p>
  <h1>Essa página evaporou como colarinho.</h1>
  <p class="sub" style="margin-top:1rem">O endereço não existe ou mudou. A régua de degustação e as duas lojas na avenida principal de Monte Verde continuam no mesmo lugar.</p>
  <p style="margin-top:1.5rem"><a class="cta" href="/">Voltar ao início</a></p>
</div></section>'''
grava('src/partials/404.html', s.replace('<main>', '<main>\n' + aviso, 1))

grava('src/data/faqs.json', json.dumps(faqs, ensure_ascii=False, indent=2))

# Fotos: espelha a pasta da prévia
dest = RAIZ / 'public' / 'img'
if dest.exists(): shutil.rmtree(dest)
shutil.copytree(PREVIA / 'img', dest)

# Imagens de compartilhamento (1200x630), uma por página de entrada
def og(origem, nome, foco=0.4):
    im = Image.open(PREVIA / 'img' / origem).convert('RGB'); w, h = im.size
    if w / h > 1200 / 630:
        cw = int(h * 1200 / 630); x = (w - cw) // 2; im = im.crop((x, 0, x + cw, h))
    else:
        ch = int(w * 630 / 1200); y = int((h - ch) * foco); im = im.crop((0, y, w, y + ch))
    (RAIZ / 'public' / 'og').mkdir(parents=True, exist_ok=True)
    im.resize((1200, 630), Image.LANCZOS).save(RAIZ / 'public' / 'og' / nome, quality=85)
og('hero.jpg', 'og-home.jpg', 0.30); og('r6.jpg', 'og-degustacao.jpg', 0.5); og('kit-caixas.jpg', 'og-kits.jpg')
og('cardapio-capa.jpg', 'og-cardapio.jpg'); og('fritz-linha.jpg', 'og-cervejas.jpg')
og('h-2018-salao.jpg', 'og-historia.jpg', 0.5)
print({k: len(x) for k, x in faqs.items()}, 'fotos:', len(list(dest.iterdir())))
