# Project memory

## Product intent & audience

- Plataforma de registo e gestão de professores em Portugal.
- Professores registam-se, adicionam múltiplas escolas associadas e gerem-nas posteriormente.
- Componente gamificado extenso: quizzes, mini-jogo, duelos assíncronos entre amigos, construção de vila, streaks, rankings por escola/turma, missões diárias, desafios de turma, livro de aventuras, efeitos sonoros e loja de personalização de avatar.

## Brand personality & voice

- Aplicação em português europeu (distritos, concelhos, localidades).
- Tom profissional, focado em clareza e usabilidade para utilizadores educativos.

## Visual design & UX direction

- Autenticação apenas com email e password (sem login social).
- Registo de professor com seletores em cascata: distritos → concelhos → localidades → escolas; várias escolas durante o registo.
- Separador "Meu Perfil" para gestão posterior das escolas associadas.
- Fallback de dados de localização quando a fonte principal falha.
- Aluno: separadores "Perguntas", "Conquistas" (Livro de Aventuras no topo) e "Loja de Avatar" (categorias: cores, chapéus, molduras, mascotes; pré-visualização no topo; equipar o que possui).
- Ecrã de upgrade Premium dedicado: botão "Premium" no topo do painel do aluno; lista vantagens, escolha de plano (Mensal 6,99 € / Anual 69,90 €), campo de mensagem ao responsável, envio de pedido (sem pagamento direto pelo aluno).
- Loja de avatar: aviso não-Premium com "Saber mais" liga ao ecrã de pedido Premium.
- Painel do pai: pedidos pendentes dos filhos no topo, com Recusar (aluno vê a recusa) ou Aceitar → cartão "Pagar agora" → fluxo Stripe existente.
- Efeitos sonoros via Web Audio API (sem ficheiros externos): resposta certa/errada, vitória/perfeito, resgate de missões e bónus semanal.
- Professor: separador "Desafio de Turma"; alunos ligados recebem notificação e veem barra de progresso coletiva em tempo real.
- Vila com skins sazonais automáticas por mês (Natal/neve dez–jan, Primavera, Verão, Outono), sobreponíveis por escolha manual.
- Duelos assíncronos: resultado (Vitória/Derrota/Empate) e botão "Revanche" que pré-preenche adversário e tema.
- Livro de Aventuras: 6 capítulos com desbloqueio sequencial.

## Decisions, constraints & rationale

- Stack: vite-react.
- Login com Google removido por pedido do utilizador.
- Verificação automática da BD a cada 10 minutos via rotina (sem pedidos contínuos no navegador); suspensão do alojamento pode sobrepor-se ao health-check.
- Missões diárias: 3/dia com Qu€sts e diamantes; Bónus Semanal de 5 dias = 300 Qu€sts + 25 diamantes.
- Desafio de Turma usa tabela própria com RLS: professor gere só os seus; alunos só consultam progresso.
- Premium: `student_profiles.is_premium` identifica subscritores. Fluxo de subscrição via responsável: aluno envia pedido → pai aprova/recusa → pagamento Stripe → Premium ativo.
- Herança do Premium garantida na base de dados: subscrição ativa do pai ativa Premium para todos os filhos associados; expiração reverte automaticamente (independente do navegador).
- Loja de Avatar: tabela `shop_purchases` (item_id, custo) e tabela do avatar equipado (persistente); migração aplicada.
- Itens da loja: 2 grátis por categoria; compráveis com Qu€sts/diamantes (ex.: Doutor 150 Qu€sts, Coruja Sábia 5 diamantes); exclusivos Premium gratuitos (Coroa Real, Dragão, Arco-Íris, Mago, Anel de Diamante).
- Projeto compila sem erros após fluxo Premium via responsável, melhorias de jogo, sons e loja.

## Open questions & assumptions

- Comportamento real de suspensão do alojamento face ao health-check periódico.
- Estrutura exata da BD de distritos/concelhos/localidades e origens de fallback.
- Teste/feedback do utilizador sobre o fluxo Premium via responsável e restantes funcionalidades recentes.