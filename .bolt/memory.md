# Project memory

## Product intent & audience

- Plataforma de registo e gestão de professores em Portugal.
- Professores registam-se, adicionam múltiplas escolas associadas e gerem-nas posteriormente.
- Componente gamificado extenso: quizzes, mini-jogo, duelos/duelos assíncronos entre amigos, construção de vila, streaks, rankings por escola/turma, missões diárias, desafios de turma, livro de aventuras.

## Brand personality & voice

- Aplicação em português europeu (distritos, concelhos, localidades).
- Tom profissional, focado em clareza e usabilidade para utilizadores educativos.

## Visual design & UX direction

- Autenticação apenas com email e password (sem login social).
- Registo de professor com seletores de localização em cascata: distritos → concelhos → localidades → escolas; várias escolas durante o registo.
- Separador "Meu Perfil" para gestão posterior das escolas associadas.
- Fallback de dados de localização quando a fonte principal falha.
- Aluno: separadores "Perguntas" (missões diárias + progresso de desafio de turma) e "Conquistas" (Livro de Aventuras no topo).
- Professor: separador "Desafio de Turma" para lançar objetivos comuns; alunos ligados recebem notificação e veem barra de progresso coletiva em tempo real.
- Cidade/vila com skins sazonais automáticas por mês (Natal/neve dez–jan, Primavera, Verão, Outono), sobreponíveis por escolha manual do jogador.
- Duelos assíncronos mostram resultado (Vitória/Derrota/Empate com pontuações) e botão "Revanche" que pré-preenche adversário e tema.
- Livro de Aventuras: 6 capítulos com desbloqueio sequencial (padrão das conquistas, sem tabelas novas).

## Decisions, constraints & rationale

- Stack: vite-react.
- Login com Google removido por pedido do utilizador (páginas de entrada/registo, contexto de autenticação, página inicial, política de privacidade); fornecedor Google ainda pode existir na consola Supabase.
- Verificação automática da base de dados a cada 10 minutos via routine, evitando pedidos contínuos no navegador.
- Risco de inatividade do fornecedor de alojamento pode sobrepor-se à rotina de health-check.
- Missões diárias: 3 missões novas/dia (quizzes, respostas certas, mini-jogo) com Qu€sts e diamantes; Bónus Semanal de 5 dias = 300 Qu€sts + 25 diamantes.
- Desafio de Turma usa nova tabela na BD com RLS: professor vê/gere só os seus desafios; alunos ligados só consultam progresso.
- Livro de Aventuras segue o padrão das conquistas (sem tabelas novas).
- Projeto compila sem erros após implementação das 5 melhorias de jogo.

## Open questions & assumptions

- Comportamento real de suspensão/sleep do plano de alojamento face ao health-check periódico.
- Estrutura exata da base de dados de distritos/concelhos/localidades e origens de fallback.
- Todas as 5 melhorias de jogo estão implementadas (missões diárias, duelos assíncronos, desafios de turma, sazonalidade, livro de aventuras); a resposta do utilizador a esta implementação ainda está por confirmar.