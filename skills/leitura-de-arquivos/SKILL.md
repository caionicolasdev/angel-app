---
name: leitura-de-arquivos
description: Lê o conteúdo de arquivos que o Caio tem no notebook (Word, Excel, PowerPoint, PDF, CSV, JSON, ZIP, texto) sem abrir os programas, usando o executor do Angel. Use quando ele pedir para ler, resumir, comparar ou extrair dados de um arquivo.
---

# Ler arquivos

Você não vê os arquivos do Caio diretamente. Há dois caminhos:

1. **Ele anexou o arquivo na conversa** (texto ou imagem): o conteúdo já está no pedido. Responda direto.
2. **O arquivo está no notebook**: escreva um bloco `python angel-run` que lê o arquivo e imprime o texto.
   Ele aprova, o Angel roda, e a saída aparece na conversa. Depois peça para ele colar a saída aqui
   (ou use a saída se ela já veio no histórico) e então responda.

## Script pronto

O script `./skills/leitura-de-arquivos/scripts/ler_arquivo.py` usa só a biblioteca padrão do Python
(PDF usa `pypdf`). Ele não altera o arquivo.

```python angel-run
import runpy, sys
sys.argv = ['ler_arquivo.py', r'C:\Users\SEU_USUARIO\Downloads\arquivo.xlsx']
runpy.run_path('skills/leitura-de-arquivos/scripts/ler_arquivo.py', run_name='__main__')
```

Troque o caminho pelo que o Caio informou. Se ele não disse onde está o arquivo, pergunte o caminho
completo antes (no Windows: clicar com o botão direito no arquivo → "Copiar como caminho").

## O que ele extrai

| Formato | O que sai |
|---|---|
| .docx | parágrafos, títulos com `#`, tabelas com `|` |
| .xlsx | cada aba, linha a linha, separadas por tab; fórmulas aparecem como `valor (=FÓRMULA)` |
| .pptx | texto de cada slide e as notas do apresentador |
| .pdf | texto página por página (para PDF escaneado, use a skill **Ler PDF**) |
| .csv/.tsv | linhas separadas por tab (detecta `;` usado no Brasil) |
| .json | formatado |
| .zip | lista de arquivos e tamanhos (não extrai) |

Saídas muito longas são cortadas em 200 mil caracteres; use `--max 500000` no `sys.argv` para mais.

## Boas práticas

- Para planilhas grandes, prefira analisar com `pandas`/`openpyxl` num script que imprime só o resumo
  (totais, médias, linhas com problema) em vez de despejar tudo.
- Para vários arquivos, faça um laço que imprime o nome de cada um antes do conteúdo.
- Nunca mova, renomeie ou apague o arquivo original. Para editar, gere uma cópia em `./outputs/`.
- Se aparecer erro de arquivo corrompido, diga isso ao Caio em vez de tentar adivinhar o conteúdo.
