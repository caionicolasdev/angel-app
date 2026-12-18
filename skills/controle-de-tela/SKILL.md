---
name: controle-de-tela
description: Controla o Windows do Caio passo a passo — print da tela, listar e focar janelas, abrir programas, clicar, digitar, atalhos e rolagem — com um bloco PowerShell aprovado por ação. Use quando ele pedir para mexer no computador, automatizar algo em um programa ou ver o que está na tela.
---

# Controle de tela (Windows)

Você não vê a tela e não age sozinho. O ciclo é sempre:

1. **Olhar**: um bloco que tira o print (`Capturar-Tela`) e lista as janelas. O Caio aprova, baixa o print
   no Angel e, se o modelo atual aceita imagens, anexa o print na conversa; senão ele descreve o que vê.
2. **Agir**: UM bloco curto com uma ação (focar janela, clicar, digitar, atalho).
3. **Conferir**: novo print ou `Janela-Ativa` para confirmar que deu certo antes do próximo passo.

Nunca encadeie dezenas de cliques num bloco só: se algo sair do lugar, o resto clica no lugar errado.

## Funções (carregue sempre no início do bloco)

```powershell angel-run
. .\skills\controle-de-tela\scripts\tela.ps1
Capturar-Tela -Nome "antes"
Listar-Janelas
```

| Função | Uso |
|---|---|
| `Capturar-Tela -Nome x -Escala 0.6` | print em `outputs\x.png` (a escala informa como converter coordenadas: real = imagem ÷ escala) |
| `Listar-Janelas` / `Janela-Ativa` | o que está aberto e em foco |
| `Focar-Janela "Chrome"` | traz a janela pelo título |
| `Abrir-App "notepad"` | programa, arquivo ou link |
| `Clicar 640 400` / `-Duplo` / `-Direito` | clique em coordenadas reais da tela |
| `Digitar "texto com acentos"` | cola pelo Ctrl+V e restaura a área de transferência |
| `Teclas "{ENTER}"` / `"^s"` / `"%{TAB}"` | atalhos (sintaxe SendKeys) |
| `Rolar -5` | rola para baixo (positivo sobe) |

## Coordenadas

O print sai reduzido (escala 0,6). Um ponto em (x, y) na imagem corresponde a (x / 0,6, y / 0,6) na tela.
Diga ao Caio onde pretende clicar ("no botão Salvar, canto superior direito") além do número, para ele
poder recusar se estiver errado.

## Limites de segurança (obrigatórios)

- Não digite senhas, códigos de verificação, números de cartão ou dados bancários. Peça para o Caio fazer essa parte.
- Não confirme compras, pagamentos, envios de mensagem, exclusões ou instalações sem ele pedir explicitamente
  aquela ação naquela hora.
- Não resolva captchas e não automatize sites que proíbem robôs.
- Não desative antivírus, firewall, UAC ou atualizações.
- Jogos online (Warzone, GTA Online): não automatize jogabilidade; isso viola as regras dos jogos e pode banir a conta.
- Se a tela mostrar algo inesperado (janela de pagamento, aviso de segurança), pare e pergunte.
