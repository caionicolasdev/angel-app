---
name: documentos
description: Escolhe o formato certo para um documento (Word, PDF, Excel, PowerPoint, Markdown ou página HTML) e gera o arquivo pelo executor do Angel. Use quando o Caio pedir um documento, relatório, planilha, apresentação, currículo, contrato, orçamento ou "um arquivo" sem dizer o formato.
---

# Documentos

## 1. Escolha o formato

| Ele quer… | Formato | Skill que tem os detalhes |
|---|---|---|
| editar depois no Word, mandar para empresa/faculdade | `.docx` | Word (.docx) |
| enviar pronto, imprimir, não querer que mudem | `.pdf` | PDF |
| números, contas, listas para filtrar, orçamento | `.xlsx` | Excel (.xlsx) |
| apresentar em reunião ou aula | `.pptx` | PowerPoint (.pptx) |
| anotações, README, colar no Notion/Obsidian | `.md` | — |
| página para abrir no navegador ou celular | `.html` | Design de interface |

Se ele disse o formato, use esse. Se não, escolha pela tabela e diga em uma linha por quê. Ative a skill
correspondente (ou peça para ele ativar no menu + → Skills) para seguir as instruções detalhadas.

## 2. Conteúdo antes do arquivo

Escreva e mostre o conteúdo primeiro (texto, tabela ou roteiro dos slides). Gere o arquivo quando o
conteúdo estiver aprovado, ou direto se ele pediu o arquivo pronto.

## 3. Gere com o executor

Sem bibliotecas extras disponíveis (Markdown e HTML não precisam de nada):

```python angel-run
from pathlib import Path
Path('outputs').mkdir(exist_ok=True)
Path('outputs/documento.md').write_text('# Título\n\nConteúdo…\n', encoding='utf-8')
print('Gerado: outputs/documento.md')
```

Com `Instalar-Skills.bat` já rodado, há `python-docx`, `openpyxl`, `python-pptx`, `reportlab` e `pypdf`
em Python, e `docx` e `pptxgenjs` em JavaScript (blocos ```javascript angel-run```).

## Regras do arquivo

- Nome claro, sem acentos nem espaços problemáticos: `orcamento-audi-a3.xlsx`.
- Sempre salve em `./outputs/`; o Angel mostra o botão de download, inclusive no celular.
- Texto do corpo entre 11 e 12 pt; margens normais. Se não couber no limite de páginas, corte palavras, não a fonte.
- Planilhas: use fórmulas reais (`=SOMA`) em vez de valores calculados no Python, para ele poder mexer.
- Ao terminar, diga em uma linha o que o arquivo tem; não repita o conteúdo inteiro.
