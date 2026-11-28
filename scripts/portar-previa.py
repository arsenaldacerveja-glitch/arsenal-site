#!/usr/bin/env python3
"""Gera o site a partir da prévia (um index.html com várias "vistas" trocadas pelo #).

Uso: python3 scripts/portar-previa.py CAMINHO/da/previa   (pasta com index.html e img/)

Para cada vista, tira do HTML o que pertence às outras (data-vista / data-fora),
troca os links #vista por endereços reais e grava src/partials/<vista>.html.
Também grava src/styles/site.css, public/js/site.js, src/data/faqs.json e copia as fotos.
Não edite os arquivos gerados à mão: mude a prévia e rode de novo.
"""
import re, json, html, sys, shutil, pathlib

PREVIA = pathlib.Path(sys.argv[1])
RAIZ = pathlib.Path(__file__).resolve().parent.parent
doc = (PREVIA / 'index.html').read_text(encoding='utf-8')

ROTAS = {'inicio': '/', 'degustacao': '/degustacao', 'kits': '/kits',
         'cervejas-de-monte-verde': '/cervejas-de-monte-verde', 'cardapio': '/cardapio', 'eventos': '/eventos'}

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

def links(s):
    for v, u in ROTAS.items():
        s = s.replace('href="#%s"' % v, 'href="%s"' % u)
    return s.replace('src="img/', 'src="/img/')

# CSS
css = entre(doc, '<style>', '</style>')[len('<style>'):]
css = re.sub(r'\n\.aviso\{[^\n]*', '', css)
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
    s = links(filtra(corpo, v))
    assert 'data-fora="%s"' % v not in s
    assert not re.search(r'data-vista="(?!%s")' % re.escape(v), s), v
    s = s.replace('data-v="%s"' % v, 'data-v="%s" aria-current="page"' % v)
    grava('src/partials/%s.html' % v, s)
    qa = re.findall(r'<details><summary>(.*?)</summary><p>(.*?)</p></details>', s, flags=re.S)
    limpa = lambda t: html.unescape(re.sub(r'<[^>]+>', '', t)).strip()
    faqs[v] = [{'q': limpa(q), 'a': limpa(r)} for q, r in qa]

# Página 404: mesma moldura, sem conteúdo de nenhuma vista
s = links(filtra(corpo, '404'))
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
print({k: len(x) for k, x in faqs.items()}, 'fotos:', len(list(dest.iterdir())))
