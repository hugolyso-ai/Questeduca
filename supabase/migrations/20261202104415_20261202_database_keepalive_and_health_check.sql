/*
# Verificação agendada da base de dados

1. Nova tabela
- `database_health`: guarda apenas o último momento em que a verificação foi executada. Não contém dados de utilizadores e não fica disponível para leitura direta pela aplicação.

2. Nova função
- `database_keepalive()`: atualiza o registo único de saúde e devolve a data da verificação. É usada pelo agendador interno do PostgreSQL.

3. Agendamento
- Ativa a extensão `pg_cron`, quando ainda não está ativa.
- Agenda uma verificação a cada 10 minutos, evitando que a aplicação tenha de manter pedidos contínuos no navegador.

4. Segurança
- A tabela tem RLS ativo e não recebe privilégios de leitura ou escrita para anon/authenticated.
- A função não pode ser chamada pelo navegador; apenas o agendador interno a executa.

5. Nota
- Esta rotina verifica a disponibilidade da base de dados e reduz o risco de inatividade. A política de suspensão do fornecedor/plano continua a poder sobrepor-se ao agendamento; nenhuma consulta interna pode garantir permanentemente que um projeto não seja suspenso pelo fornecedor.
*/

CREATE TABLE IF NOT EXISTS public.database_health (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  last_checked_at timestamptz NOT NULL DEFAULT now(),
  last_check_source text NOT NULL DEFAULT 'pg_cron'
);

ALTER TABLE public.database_health ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.database_health FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.database_keepalive()
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_checked_at timestamptz := now();
BEGIN
  INSERT INTO public.database_health (id, last_checked_at, last_check_source)
  VALUES (true, v_checked_at, 'pg_cron')
  ON CONFLICT (id) DO UPDATE
  SET last_checked_at = EXCLUDED.last_checked_at,
      last_check_source = EXCLUDED.last_check_source;
  RETURN v_checked_at;
END;
$$;

REVOKE ALL ON FUNCTION public.database_keepalive() FROM PUBLIC, anon, authenticated;

CREATE EXTENSION IF NOT EXISTS pg_cron;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'questeduca-database-keepalive') THEN
    PERFORM cron.schedule(
      'questeduca-database-keepalive',
      '*/10 * * * *',
      'SELECT public.database_keepalive();'
    );
  END IF;
END
$$;
