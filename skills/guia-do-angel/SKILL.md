---
name: guia-do-angel
description: Explica como o Angel funciona e como usar cada parte — IAs (NVIDIA Nemotron, Claude), chamar outra IA, skills, executor de código, Memória, Projetos e Code com SuperSkil, Atualizações, Consumo, backup, conta na nuvem e acesso pelo celular. Use quando o Caio perguntar sobre o próprio Angel.
---

# Guia do Angel

Responda de forma prática, dizendo onde clicar. Se não souber algo do Angel, diga que não sabe; não invente
recursos. Fatos (versão 0.12):

## Como roda
- Servidor Python no notebook (`Iniciar-Angel.bat`, porta 8765), banco SQLite em `%USERPROFILE%\.angel`.
- Celular: pelo Tailscale (rede privada), no mesmo endereço e com o mesmo código de acesso. O notebook
  precisa estar ligado com o Angel aberto. Nunca expor à internet pública.

## IAs
- **NVIDIA** (chave `NVIDIA_API_KEY` no notebook): padrão **Nemotron 3 Ultra** (contexto de 1 milhão de
  tokens, respostas de até ~65 mil tokens). Plano gratuito com créditos e limite por minuto.
- **Claude**: pelo Claude Code oficial instalado e logado no notebook, usando a assinatura dele.
- **Gemini**: desligado por escolha do Caio (religa com `ANGEL_PROVIDERS=nvidia,claude,gemini`).
- **Chamar outra IA**: selecione outro chip e clique em "Chamar outra IA"; até 5 respostas por pedido,
  "Concluir" pede a síntese. Nada é chamado automaticamente, e não há troca automática para outra IA paga.
- **Gerar imagem**: menu + → Gerar imagem (geradores NVIDIA).

## Skills
- Menu + → **Skills**: liga skills manualmente (ficam ligadas até você desligar no chip ×). Além disso o Angel escolhe até
  duas pelo assunto. A resposta mostra embaixo quais skills foram usadas.
- As skills ficam na pasta `skills/` do Angel (formato SKILL.md). Skills que precisam de navegador ou
  telefone aparecem como indisponíveis.

## Executor
- Quando uma resposta traz um bloco `angel-run` (Python, JavaScript ou PowerShell), aparece o botão
  **Executar código**. Ele mostra o código, pede confirmação e roda numa pasta nova
  (`%USERPROFILE%\.angel\runs\…`). Os arquivos gerados aparecem para baixar, inclusive no celular.
- Não é uma área isolada: o código roda com as permissões do usuário do Windows. Ler antes de aprovar.
- Bibliotecas de documentos: rodar `Instalar-Skills.bat` uma vez.

## Agentes
- Menu **Agentes**: tarefas longas em passos. O Nemotron faz e o Claude revisa o código e o resultado final.
  O agente para quando termina (teto padrão de 30 passos). Há também agentes fixos com papel e skills, tarefas
  agendadas e o painel "Precisa de você" para perguntas, aprovação de código, teto e erros.
- Só trabalham com o notebook ligado e o Angel aberto. Código sempre pede aprovação, e erros nunca se repetem sozinhos.

## Outras áreas
- **Memória**: frases curtas que vão para todas as conversas.
- **Projetos / Code**: pasta do notebook; a SuperSkil indexa e escolhe trechos relevantes antes de mandar
  para a IA. Code propõe alterações (diff/patch); não aplica sozinho.
- **Atualizações**: a IA propõe mudanças no próprio Angel; vira uma versão candidata em outra pasta, nunca
  altera a instalação em uso.
- **Consumo**: chamadas, erros e limites diários por provedor.
- **Backup-Angel.bat**: cópia do banco (sem a sessão da conta na nuvem).
- **Conta** (Supabase): criar conta, entrar, recuperar senha; uma conta por Angel.
