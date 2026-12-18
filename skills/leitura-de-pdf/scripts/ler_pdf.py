"""Inventário e extração de PDF.

Uso:
  python ler_pdf.py ARQUIVO.pdf                 inventário + texto de todas as páginas
  python ler_pdf.py ARQUIVO.pdf --paginas 3-7   só essas páginas
  python ler_pdf.py ARQUIVO.pdf --tabelas       tabelas (precisa de pdfplumber)
  python ler_pdf.py ARQUIVO.pdf --imagens       salva imagens embutidas em ./outputs/imagens_pdf/
  python ler_pdf.py ARQUIVO.pdf --campos        campos de formulário preenchíveis
  python ler_pdf.py ARQUIVO.pdf --render 2      salva a página 2 como PNG em ./outputs/ (precisa de pypdfium2)
  python ler_pdf.py ARQUIVO.pdf --ocr           OCR das páginas sem texto (precisa de pytesseract + Tesseract)
"""
import sys
from pathlib import Path


def pages_arg(spec, total):
    if not spec:
        return list(range(total))
    out = []
    for part in spec.split(','):
        a, _, b = part.partition('-')
        a = int(a); b = int(b) if b else a
        out.extend(range(max(1, a) - 1, min(total, b)))
    return out


def main(argv):
    if not argv or argv[0] in ('-h', '--help'):
        print(__doc__); return 2
    try:
        from pypdf import PdfReader
    except ImportError:
        print('pypdf não está instalado. Rode Instalar-Skills.bat (ou: py -3 -m pip install pypdf).'); return 1
    path = Path(argv[0]); flags = argv[1:]
    if not path.is_file():
        print(f'Arquivo não encontrado: {path}'); return 1
    reader = PdfReader(str(path))
    if reader.is_encrypted:
        try:
            reader.decrypt('')
        except Exception:
            print('PDF protegido por senha. Peça ao Caio para abrir e salvar sem senha.'); return 1
    total = len(reader.pages)
    spec = flags[flags.index('--paginas') + 1] if '--paginas' in flags else ''
    sel = pages_arg(spec, total)
    meta = reader.metadata or {}
    print(f'Arquivo: {path.name} · {total} páginas · título: {meta.get("/Title", "-")} · autor: {meta.get("/Author", "-")}')
    out = Path('outputs'); out.mkdir(exist_ok=True)

    if '--campos' in flags:
        fields = reader.get_fields() or {}
        print(f'{len(fields)} campos de formulário')
        for name, f in fields.items():
            print(f'- {name}: tipo={f.get("/FT")} valor={f.get("/V")}')
        return 0
    if '--imagens' in flags:
        dest = out / 'imagens_pdf'; dest.mkdir(exist_ok=True); n = 0
        for i in sel:
            for img in reader.pages[i].images:
                n += 1; (dest / f'p{i + 1}_{n}_{img.name}').write_bytes(img.data)
        print(f'{n} imagens salvas em outputs/imagens_pdf/'); return 0
    if '--render' in flags:
        try:
            import pypdfium2 as pdfium
        except ImportError:
            print('pypdfium2 não está instalado (py -3 -m pip install pypdfium2).'); return 1
        num = int(flags[flags.index('--render') + 1])
        doc = pdfium.PdfDocument(str(path))
        doc[num - 1].render(scale=2).to_pil().save(out / f'pagina_{num}.png')
        print(f'Página {num} salva em outputs/pagina_{num}.png'); return 0
    if '--tabelas' in flags:
        try:
            import pdfplumber
        except ImportError:
            print('pdfplumber não está instalado (py -3 -m pip install pdfplumber).'); return 1
        with pdfplumber.open(str(path)) as pdf:
            for i in sel:
                for t, rows in enumerate(pdf.pages[i].extract_tables(), 1):
                    print(f'\n## Página {i + 1} · tabela {t}')
                    for r in rows:
                        print(' | '.join('' if c is None else str(c).replace('\n', ' ') for c in r))
        return 0

    empty = []
    for i in sel:
        text = reader.pages[i].extract_text() or ''
        if len(text.strip()) < 20:
            empty.append(i)
        print(f'\n## Página {i + 1}\n{text}')
    if empty and '--ocr' in flags:
        try:
            import pypdfium2 as pdfium, pytesseract
        except ImportError:
            print('\nOCR precisa de pypdfium2 e pytesseract, além do programa Tesseract instalado no Windows.'); return 1
        doc = pdfium.PdfDocument(str(path))
        for i in empty:
            img = doc[i].render(scale=2.5).to_pil()
            print(f'\n## Página {i + 1} (OCR)\n' + pytesseract.image_to_string(img, lang='por+eng'))
    elif empty:
        print(f'\n{len(empty)} página(s) sem texto (provavelmente escaneadas): ' + ', '.join(str(i + 1) for i in empty[:30])
              + '. Use --ocr para tentar reconhecer o texto.')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
