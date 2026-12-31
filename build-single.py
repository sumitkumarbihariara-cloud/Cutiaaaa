import base64, re, pathlib
root = pathlib.Path(__file__).parent
read = lambda p: (root/p).read_text(encoding='utf-8')
b64 = lambda p: base64.b64encode((root/p).read_bytes()).decode()
css = re.sub(r'url\("(assets/fonts/[^"]+)"\)', lambda m: f'url("data:font/ttf;base64,{b64(m[1])}")', read('style.css'))
data = f'window.VIDEO_DATA="data:video/mp4;base64,{b64("assets/video/portrait-packed.mp4")}";'
html = read('index.html').replace('<link rel="stylesheet" href="style.css">', f'<style>{css}</style>')
html = html.replace('<script src="assets/video/track.js"></script>', f'<script>{read("assets/video/track.js")}{data}</script>')
html = html.replace('<script src="script.js"></script>', f'<script>{read("script.js")}</script>')
html = html.replace('<script src="extras.js"></script>', f'<script>{read("extras.js")}</script>')
for f in ('memories.js', 'more.js', 'cute.js'):
    html = html.replace(f'<script src="{f}"></script>', f'<script>{read(f)}</script>')
song = f'window.SONG_DATA="data:audio/mpeg;base64,{b64("assets/audio/song.mp3")}";'
html = html.replace('</body>', f'<script>{song}</script>\n</body>')
(root/'every-flower-single-file.html').write_text(html, encoding='utf-8')
