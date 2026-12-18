---
name: criar-video
description: Cria vídeos curtos e animações — slideshow de fotos, vídeo com texto animado, Reels/Shorts verticais, legendas, cortes e junção de clipes — gerando código ffmpeg ou Python para o executor do Angel. Use quando o Caio pedir um vídeo, animação, Reels, montagem ou edição simples de vídeo.
---

# Criar vídeo

## Antes de gerar

Defina com o Caio (pergunte só o que faltar):
- **Formato**: vertical 1080×1920 (Reels, Shorts, TikTok), horizontal 1920×1080 (YouTube) ou quadrado 1080×1080.
- **Duração** e **material**: fotos, clipes, logo, música (caminhos no notebook) ou só texto.
- **Roteiro**: cena por cena, com tempo de cada uma (ex.: 0–3 s título, 3–8 s foto 1…). Mostre o roteiro e
  peça aprovação antes de renderizar quando o vídeo tiver mais de 15 s.

Música: só arquivos que ele tem direito de usar. Não baixe músicas nem vídeos de terceiros.

## Ferramentas

- **ffmpeg** (recomendado, rápido): precisa estar instalado no Windows (`winget install Gyan.FFmpeg`).
  Teste com `ffmpeg -version` num bloco PowerShell.
- **Python** (Pillow + imageio, instalados por `Instalar-Skills.bat`) para desenhar texto e formas quadro a quadro.

## Receitas

Slideshow vertical com zoom suave e música:

```python angel-run
import subprocess, shutil, pathlib
fotos = [r'C:\caminho\foto1.jpg', r'C:\caminho\foto2.jpg']      # trocar pelos arquivos do Caio
musica = None                                                   # r'C:\caminho\musica.mp3'
seg = 3; fps = 30
pathlib.Path('outputs').mkdir(exist_ok=True)
assert shutil.which('ffmpeg'), 'Instale o ffmpeg: winget install Gyan.FFmpeg'
args = ['ffmpeg', '-y']
for f in fotos: args += ['-loop', '1', '-t', str(seg), '-i', f]
if musica: args += ['-i', musica]
filtros = ''.join(
    f'[{i}:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,'
    f"zoompan=z='min(zoom+0.0008,1.08)':d={seg*fps}:s=1080x1920:fps={fps},setsar=1[v{i}];" for i in range(len(fotos)))
filtros += ''.join(f'[v{i}]' for i in range(len(fotos))) + f'concat=n={len(fotos)}:v=1:a=0,format=yuv420p[v]'
args += ['-filter_complex', filtros, '-map', '[v]']
if musica: args += ['-map', f'{len(fotos)}:a', '-shortest', '-c:a', 'aac', '-b:a', '192k']
args += ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', 'outputs/video.mp4']
r = subprocess.run(args, capture_output=True, text=True)
print('OK: outputs/video.mp4' if r.returncode == 0 else r.stderr[-3000:])
```

Outras operações com ffmpeg (sempre `-y` e saída em `outputs/`):
- Cortar: `ffmpeg -ss 00:00:05 -to 00:00:20 -i entrada.mp4 -c:v libx264 -preset veryfast -crf 20 -c:a aac outputs/corte.mp4`
- Juntar clipes iguais: lista em `lista.txt` (`file 'a.mp4'`) e `ffmpeg -f concat -safe 0 -i lista.txt -c copy outputs/junto.mp4`
- Legenda gravada: gere `legenda.srt` e use `-vf subtitles=legenda.srt`
- Texto na tela: `drawtext=text='MrAlzor':fontfile='C\:/Windows/Fonts/arialbd.ttf':fontsize=80:fontcolor=white:x=(w-text_w)/2:y=h*0.15`
- GIF leve: `-vf "fps=12,scale=480:-1:flags=lanczos"` (ou use a skill GIFs animados)

## Regras

- Use `-preset veryfast` (renderiza bem mais rápido no notebook); `-crf 18–23` controla a qualidade.
- Vídeos longos podem passar do tempo limite do executor (10 min): renderize em partes e junte.
- Confira o resultado: ao final, rode `ffprobe` e imprima duração, resolução e tamanho do arquivo.
