---
name: leitura-de-pdf
description: Lê PDFs a fundo — texto página por página, tabelas, imagens embutidas, campos de formulário, renderização de página e OCR de PDF escaneado — pelo executor do Angel. Use para entender, resumir ou extrair dados de PDFs. Para criar, juntar ou dividir PDFs, use a skill PDF.
---

# Ler PDF

Escolha a estratégia pelo tipo de PDF antes de despejar tudo:

| Tipo | Estratégia |
|---|---|
| Texto corrido (contrato, artigo, manual) | inventário → texto das páginas que importam → resumo com número de página |
| Escaneado (foto, nota fiscal impressa) | inventário mostra páginas sem texto → `--ocr` (precisa do Tesseract) ou `--render` e pedir ao Caio para conferir |
| Tabelas (extrato, boletim, relatório) | `--tabelas`; confira somas e totais depois |
| Formulário | `--campos` lista nomes e valores |
| Slides em PDF | texto por página costuma bastar; `--render` para ver o layout |

## Comando

```python angel-run
import runpy, sys
sys.argv = ['ler_pdf.py', r'C:\caminho\do\arquivo.pdf', '--paginas', '1-5']
runpy.run_path('skills/leitura-de-pdf/scripts/ler_pdf.py', run_name='__main__')
```

Opções: `--paginas 3-7,10`, `--tabelas`, `--imagens`, `--campos`, `--render N`, `--ocr`.
Arquivos gerados (imagens, PNG de página) ficam em `./outputs/` e aparecem para download no Angel.

## Regras

- PDF grande (mais de 50 páginas): comece com as 3 primeiras e o sumário, depois peça só as seções necessárias.
- Ao responder, cite a página ("p. 12") para o Caio conferir.
- Números de tabelas: confira com cálculo em Python, não de cabeça.
- PDF com senha: peça para o Caio abrir e salvar sem senha; não tente quebrar.
- Dependências: `pypdf` (obrigatório), `pdfplumber`, `pypdfium2`, `pytesseract` (opcionais) — todas em
  `requirements-skills.txt`. O OCR também precisa do programa Tesseract (com o idioma português) no Windows.
