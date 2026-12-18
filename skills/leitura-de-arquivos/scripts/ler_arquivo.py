"""Lê o conteúdo de arquivos comuns usando só a biblioteca padrão (PDF usa pypdf, se instalado).

Uso: python skills/leitura-de-arquivos/scripts/ler_arquivo.py CAMINHO [--max 200000]
Formatos: .docx .xlsx .pptx .pdf .csv .tsv .json .txt .md .html .xml .zip (lista) e texto em geral.
Imprime um resumo (tipo, tamanho, partes) seguido do texto. Nunca altera o arquivo.
"""
import csv, io, json, re, sys, zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
S = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
A = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'


def decode(raw):
    for enc in ('utf-8-sig', 'utf-16', 'cp1252', 'latin-1'):
        try:
            text = raw.decode(enc)
            if enc != 'utf-16' or raw[:2] in (b'\xff\xfe', b'\xfe\xff'):
                return text
        except UnicodeDecodeError:
            continue
    return raw.decode('utf-8', 'replace')


def docx(path):
    with zipfile.ZipFile(path) as z:
        root = ET.fromstring(z.read('word/document.xml'))
    out = []
    for block in root.iter():
        if block.tag == W + 'p':
            style = block.find(f'{W}pPr/{W}pStyle')
            text = ''.join(t.text or '' for t in block.iter(W + 't'))
            if text.strip():
                level = style.get(W + 'val', '') if style is not None else ''
                m = re.match(r'(?:Heading|Ttulo|Titulo)(\d)', level)
                out.append(('#' * int(m.group(1)) + ' ' if m else '') + text)
        elif block.tag == W + 'tbl':
            for row in block.iter(W + 'tr'):
                cells = [''.join(t.text or '' for t in c.iter(W + 't')) for c in row.iter(W + 'tc')]
                out.append('| ' + ' | '.join(cells) + ' |')
    return '\n'.join(out)


def col_index(ref):
    n = 0
    for ch in re.match(r'[A-Z]+', ref).group(0):
        n = n * 26 + ord(ch) - 64
    return n - 1


def xlsx(path):
    with zipfile.ZipFile(path) as z:
        names = set(z.namelist())
        shared = []
        if 'xl/sharedStrings.xml' in names:
            for si in ET.fromstring(z.read('xl/sharedStrings.xml')).iter(S + 'si'):
                shared.append(''.join(t.text or '' for t in si.iter(S + 't')))
        wb = ET.fromstring(z.read('xl/workbook.xml'))
        rels = ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))
        target = {r.get('Id'): r.get('Target') for r in rels}
        out = []
        for sheet in wb.iter(S + 'sheet'):
            t = target.get(sheet.get(R + 'id'), '')
            t = t.lstrip('/') if t.startswith('/') else 'xl/' + t
            if t not in names:
                continue
            out.append(f'## Aba: {sheet.get("name")}')
            for row in ET.fromstring(z.read(t)).iter(S + 'row'):
                vals = {}
                for c in row.iter(S + 'c'):
                    v = c.find(S + 'v'); f = c.find(S + 'f'); typ = c.get('t')
                    if typ == 'inlineStr':
                        val = ''.join(x.text or '' for x in c.iter(S + 't'))
                    elif v is None:
                        val = ''
                    elif typ == 's':
                        val = shared[int(v.text)]
                    else:
                        val = v.text or ''
                    if f is not None and f.text:
                        val = f'{val} (={f.text})'
                    vals[col_index(c.get('r', 'A1'))] = val
                if vals:
                    out.append('\t'.join(vals.get(i, '') for i in range(max(vals) + 1)))
        return '\n'.join(out)


def pptx(path):
    with zipfile.ZipFile(path) as z:
        slides = sorted((n for n in z.namelist() if re.fullmatch(r'ppt/slides/slide\d+\.xml', n)),
                        key=lambda n: int(re.search(r'(\d+)', n.rsplit('/', 1)[1]).group(1)))
        out = []
        for i, name in enumerate(slides, 1):
            root = ET.fromstring(z.read(name))
            paras = [''.join(t.text or '' for t in p.iter(A + 't')) for p in root.iter(A + 'p')]
            out.append(f'## Slide {i}\n' + '\n'.join(p for p in paras if p.strip()))
            notes = name.replace('slides/slide', 'notesSlides/notesSlide')
            if notes in z.namelist():
                nt = ' '.join(t.text or '' for t in ET.fromstring(z.read(notes)).iter(A + 't')).strip()
                if nt:
                    out.append('Notas: ' + nt)
        return '\n\n'.join(out)


def pdf(path):
    try:
        from pypdf import PdfReader
    except ImportError:
        return 'pypdf não está instalado. Rode Instalar-Skills.bat (ou: py -3 -m pip install pypdf).'
    reader = PdfReader(str(path))
    if reader.is_encrypted:
        try:
            reader.decrypt('')
        except Exception:
            return 'PDF protegido por senha.'
    out = []
    for i, page in enumerate(reader.pages, 1):
        out.append(f'## Página {i}\n' + (page.extract_text() or '(sem texto: provavelmente imagem escaneada)'))
    return '\n\n'.join(out)


def table(path, delim):
    rows = list(csv.reader(io.StringIO(decode(path.read_bytes())), delimiter=delim))
    return '\n'.join('\t'.join(r) for r in rows)


def read(path):
    ext = path.suffix.lower()
    if ext in ('.docx', '.docm', '.dotx'):
        return docx(path)
    if ext in ('.xlsx', '.xlsm', '.xltx'):
        return xlsx(path)
    if ext in ('.pptx', '.potx'):
        return pptx(path)
    if ext == '.pdf':
        return pdf(path)
    if ext in ('.csv', '.tsv'):
        sample = decode(path.read_bytes()[:4096])
        return table(path, '\t' if ext == '.tsv' else (';' if sample.count(';') > sample.count(',') else ','))
    if ext == '.json':
        return json.dumps(json.loads(decode(path.read_bytes())), ensure_ascii=False, indent=2)
    if ext == '.zip':
        with zipfile.ZipFile(path) as z:
            return '\n'.join(f'{i.file_size:>12}  {i.filename}' for i in z.infolist())
    raw = path.read_bytes()
    if b'\x00' in raw[:4096]:
        return f'Arquivo binário ({ext or "sem extensão"}); não é texto.'
    return decode(raw)


def main(argv):
    if not argv:
        print(__doc__); return 2
    limit = 200_000
    if '--max' in argv:
        i = argv.index('--max'); limit = int(argv[i + 1]); argv = argv[:i] + argv[i + 2:]
    path = Path(argv[0])
    if not path.is_file():
        print(f'Arquivo não encontrado: {path}'); return 1
    try:
        text = read(path)
    except (zipfile.BadZipFile, KeyError, ET.ParseError) as e:
        print(f'Não consegui ler {path.name}: arquivo corrompido ou formato diferente ({e.__class__.__name__}).'); return 1
    print(f'Arquivo: {path.name} · {path.stat().st_size} bytes · {len(text)} caracteres extraídos')
    print(text[:limit] + (f'\n… (cortado em {limit} caracteres; use --max para ver mais)' if len(text) > limit else ''))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
