# Project memory

## Product intent & audience

- Plataforma de registo e gestão de professores em Portugal.
- Professores registam-se, adicionam múltiplas escolas associadas e gerem-nas posteriormente.

## Brand personality & voice

- Aplicação em português europeu (distritos, concelhos, localidades).
- Tom profissional, focado em clareza e usabilidade para utilizadores educativos.

## Visual design & UX direction

- Registo de professor com seletores de localização em cascata: distritos → concelhos → localidades → escolas.
- Possibilidade de adicionar várias escolas durante o registo.
- Separador "Meu Perfil" para gestão posterior das escolas associadas.
- Fallback de dados de localização quando a fonte principal falha.

## Decisions, constraints & rationale

- Stack: vite-react.
- Verificação automática da base de dados a cada 10 minutos via routine, evitando pedidos contínuos no navegador.
- Risco de inatividade do fornecedor de alojamento pode sobrepor-se à rotina de health-check.
- Projeto compila sem erros.

## Open questions & assumptions

- Comportamento real de suspensão/sleep do plano de alojamento face ao health-check periódico.
- Estrutura exata da base de dados de distritos/concelhos/localidades e origens de fallback.