import io
src = io.open('src.html', encoding='utf-8').read()
data = io.open('data.json', encoding='utf-8').read().strip().replace('<', '\u003c')
eng = io.open('engine.js', encoding='utf-8').read()
out = src.replace('/*@@DATA@@*/null', data).replace('/*@@ENGINE@@*/', eng)
io.open('index.html', 'w', encoding='utf-8', newline='\n').write(out)
print(len(out))
