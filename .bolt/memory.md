# Project memory

## Product intent & audience

- Plataforma de registo e gestão de professores em Portugal.
- Professores registam-se, adicionam múltiplas escolas associadas e gerem-nas posteriormente.
- Componente gamificado extenso: quizzes, mini-jogo, duelos/duelos assíncronos entre amigos, construção de vila, streaks, rankings por escola/turma, missões diárias, desafios de turma, livro de aventuras, efeitos sonoros e loja de personalização de avatar.

## Brand personality & voice

- Aplicação em português europeu (distritos, concelhos, localidades).
- Tom profissional, focado em clareza e usabilidade para utilizadores educativos.

## Visual design & UX direction

- Autenticação apenas com email e password (sem login social).
- Registo de professor com seletores de localização em cascata: distritos → concelhos → localidades → escolas; várias escolas durante o registo.
- Separador "Meu Perfil" para gestão posterior das escolas associadas.
- Fallback de dados de localização quando a fonte principal falha.
- Aluno: separadores "Perguntas" (missões diárias + progresso de desafio de turma), "Conquistas" (Livro de Aventuras no topo) e "Loja de Avatar" (categorias: cores, chapéus, molduras, mascotes; pré-visualização do avatar no topo; equipar o que possui).
- Efeitos sonoros gerados via Web Audio API (sem ficheiros externos): resposta certa (dois tons), resposta errada (tom grave), vitória/perfeito no fim de quiz (arpejo festivo), resgate de missões diárias e bónus semanal (brilho de moedas).
- Professor: separador "Desafio de Turma" para lançar objetivos comuns; alunos ligados recebem notificação e veem barra de progresso coletiva em tempo real.
- Cidade/vila com skins sazonais automáticas por mês (Natal/neve dez–jan, Primavera, Verão, Outono), sobreponíveis por escolha manual do jogador.
- Duelos assíncronos mostram resultado (Vitória/Derrota/Empate com pontuações) e botão "Revanche" que pré-preenche adversário e tema.
- Livro de Aventuras: 6 capítulos com desbloqueio sequencial (padrão das conquistas, sem tabelas novas).

## Decisions, constraints & rationale

- Stack: vite-react.
- Login com Google removido por pedido do utilizador; fornecedor Google ainda pode existir na consola Supabase.
- Verificação automática da base de dados a cada 10 minutos via rotina, evitando pedidos contínuos no navegador; risco de suspensão do alojamento pode sobrepor-se ao health-check.
- Missões diárias: 3 missões novas/dia (quizzes, respostas certas, mini-jogo) com Qu€sts e diamantes; Bónus Semanal de 5 dias = 300 Qu€sts + 25 diamantes.
- Desafio de Turma usa tabela própria na BD com RLS: professor vê/gere só os seus desafios; alunos ligados só consultam progresso.
- Premium: `student_profiles.is_premium` identifica subscritores.
- Loja de Avatar: tabela `shop_purchases` (item_id, custo em moedas/diamantes) regista compras; tabela nova guarda o avatar equipado por aluno (persistente entre sessões); migração já aplicada.
- Níveis de itens da loja: 2 itens grátis por categoria (ex.: "Sem chapéu", Azul, Verde), itens compráveis com Qu€sts/diamantes (ex.: Doutor 150 Qu€sts, Coruja Sábia 5 diamantes) e itens exclusivos Premium gratuitos para subscritores (Coroa Real, Dragão, Arco-Íris, Mago, Anel de Diamante); não-Premium vê aviso a convidar a subscrever.
- Projeto compila sem erros após implementação das 5 melhorias de jogo, sons e loja de avatar.

## Open questions & assumptions

- Comportamento real de suspensão/sleep do plano de alojamento face ao health-check periódico.
- Estrutura exata da base de dados de distritos/concelhos/localidades e origens de fallback.
- Reação do utilizador às 5 melhorias de jogo, aos sons e à loja de avatar ainda por confirmar.