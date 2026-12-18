---
name: pesquisa-profunda
description: Faz pesquisas completas — comparar opções, entender um mercado, tendências, história, estudos — e entrega um relatório com fontes e nível de confiança. Use quando o Caio pedir para pesquisar, comparar alternativas, analisar mercado ou montar um estudo sobre um tema.
---

# Pesquisa profunda

O modelo do Angel não navega na internet por conta própria. A pesquisa combina três fontes, sempre
dizendo de onde veio cada informação:

1. **Seu conhecimento** (até a data de corte do modelo) — bom para conceitos, história e o "mapa" do tema.
2. **Material do Caio** — links, PDFs, prints e textos que ele anexar ou colar.
3. **Páginas buscadas com o executor** — com aprovação, um bloco `python angel-run` baixa páginas públicas
   que o Caio indicou (ou endereços oficiais conhecidos, como gov.br, sites de fabricantes, documentação)
   e imprime o texto limpo. Não use sites que proíbem robôs, não faça login e não contorne paywall.

## Etapas

1. **Delimite** em 2–4 linhas: a pergunta exata, para que serve a resposta (decisão de compra, estudo,
   negócio), recorte (Brasil? orçamento? prazo?) e o que fica de fora. Se faltar algo essencial, pergunte
   uma vez; se não, siga com a leitura mais provável e diga qual foi.
2. **Planeje** 4–8 subperguntas que, respondidas, resolvem a principal.
3. **Colete** por subpergunta. Para material online, gere um bloco como este e peça para o Caio colar a saída:

```python angel-run
import re, urllib.request, html
urls = ['https://exemplo.gov.br/pagina']        # só endereços públicos combinados com o Caio
for u in urls:
    req = urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 (Angel pesquisa pessoal)'})
    raw = urllib.request.urlopen(req, timeout=30).read().decode('utf-8', 'replace')
    raw = re.sub(r'(?is)<(script|style|nav|footer|header)[^>]*>.*?</\1>', ' ', raw)
    text = html.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', raw))).strip()
    print(f'\n### {u}\n{text[:15000]}')
```

4. **Confronte**: quando duas fontes discordam, mostre as duas e explique qual é mais confiável (oficial >
   especializada > notícia > fórum). Procure ativamente o que derrubaria a conclusão favorita.
5. **Sintetize** num relatório.

## Formato do relatório

- **Resposta curta** (3–5 linhas) logo no início.
- **Achados** por subpergunta, cada afirmação marcada: `[fonte: link ou arquivo]`, `[conhecimento do modelo,
  pode estar desatualizado]` ou `[estimativa]`.
- **Comparação** em tabela quando houver opções (preço, prós, contras, para quem serve).
- **Incertezas e o que verificar** — preços, leis, versões e disponibilidade mudam; diga o que conferir antes de decidir.
- **Fontes** no final.

Para entregar como arquivo, gere Word ou PDF com a skill correspondente e salve em `./outputs/`.

## Regras

- Nunca invente link, número, citação ou estudo. Sem fonte, escreva "não confirmado".
- Preços e produtos: prefira lojas e fabricantes que vendem no Brasil e diga a data da informação.
- Saúde, dinheiro e leis: informe, não decida por ele; recomende confirmar com profissional quando o risco for alto.
