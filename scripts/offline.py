"""Bundle this release's trusted, static assets as a single offline workshop file."""
import base64
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
docs = root / 'docs'


def read(name):
    return (docs / name).read_text(encoding='utf8')


def uri(name, mime):
    return 'data:' + mime + ';base64,' + base64.b64encode((docs / name).read_bytes()).decode()


def build():
    html = read('pilot.html')
    html = html.replace('<link rel="stylesheet" href="guide.css" />', '')
    for name in ("lessons", "guide"):
        html = html.replace(f'<script src="{name}.js"></script>', '')
    for js in ('locale.js', 'airline-ko.js'):
        html = html.replace(f'<script src="{js}"></script>', '<script>' + read(js) + '</script>')
    html = html.replace('<link rel="stylesheet" href="locale.css" />',
                        '<style>' + read('locale.css') + '</style>')
    css = read('style.css').replace('assets/Inter.ttf', uri('assets/Inter.ttf', 'font/ttf'))
    html = html.replace('<link rel="stylesheet" href="style.css" />',
                        '<!--\n' + read('assets/OFL.txt') + '\n-->\n<style>' + css + '</style>')
    html = html.replace('assets/mark.svg', uri('assets/mark.svg', 'image/svg+xml'))
    html = html.replace('href="./"', 'href="Architecture-Playground-001.html"')
    html = html.replace('href="results.json"', 'href="' + uri('results.json', 'application/json') + '"')
    snapshot = json.dumps(json.loads(read('results.json')), separators=(',', ':')).replace('<', r'\u003c')
    html = html.replace('<script defer src="app.js"></script>', '')
    html = html.replace('</body>', '<script type="application/json" id="snapshot">' + snapshot
                        + '</script>\n<script>' + read('app.js') + '</script>\n</body>')
    if any(x in html for x in ['src="app.js"', 'src="locale.js"', 'href="locale.css"', 'src="airline-ko.js"', 'href="style.css"', 'assets/Inter.ttf']):
        raise ValueError('Unbundled asset')
    target = root / 'dist' / 'Architecture-Playground-001.html'
    target.parent.mkdir(exist_ok=True)
    target.write_text(html, encoding='utf8')
    print(target.name, target.stat().st_size, 'bytes')


if __name__ == '__main__':
    build()
