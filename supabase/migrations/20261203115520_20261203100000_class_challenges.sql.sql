/*
# Desafios de Turma (professor lança, turma progride em conjunto)

1. Nova tabela `class_challenges`
- `id` (uuid, chave primária)
- `teacher_id` (uuid, professor criador, default auth.uid())
- `title` (text, título do desafio)
- `subject` (text, disciplina alvo: matematica, portugues, etc.)
- `target_quizzes` (integer, número de quizzes que a turma tem de completar em conjunto)
- `week_start` (date, início da semana do desafio — segunda-feira)
- `week_end` (date, fim da semana do desafio — domingo)
- `created_at` (timestamptz)

2. Função `class_challenge_progress(p_challenge_id uuid)`
- SECURITY DEFINER; devolve (participantes integer, quizzes integer).
- Conta quizzes distintos (quiz_answers) feitos na semana do desafio, na disciplina do desafio,
  por todos os alunos ligados ao professor (tabela teacher_students).
- Apenas o professor criador ou um aluno ligado a esse professor pode chamar.

3. Segurança
- RLS ativado em `class_challenges`.
- Professor: CRUD completo das suas próprias linhas.
- Alunos ligados ao professor (teacher_students): SELECT.
- GRANT SELECT/INSERT/UPDATE/DELETE ON class_challenges TO authenticated.
- REVOKE EXECUTE da função a PUBLIC e anon; GRANT EXECUTE a authenticated.
*/

CREATE TABLE IF NOT EXISTS class_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  subject text NOT NULL,
  target_quizzes integer NOT NULL DEFAULT 30 CHECK (target_quizzes >= 1 AND target_quizzes <= 500),
  week_start date NOT NULL,
  week_end date NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_class_challenges_teacher ON class_challenges(teacher_id);
CREATE INDEX IF NOT EXISTS idx_class_challenges_week ON class_challenges(week_start, week_end);

ALTER TABLE class_challenges ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON class_challenges TO authenticated;

DROP POLICY IF EXISTS "Teachers manage own class challenges" ON class_challenges;
CREATE POLICY "Teachers manage own class challenges"
ON class_challenges FOR SELECT
TO authenticated
USING (
  teacher_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM teacher_students ts
    WHERE ts.teacher_id = class_challenges.teacher_id
      AND ts.student_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Teachers insert own class challenges" ON class_challenges;
CREATE POLICY "Teachers insert own class challenges"
ON class_challenges FOR INSERT
TO authenticated
WITH CHECK (teacher_id = auth.uid());

DROP POLICY IF EXISTS "Teachers update own class challenges" ON class_challenges;
CREATE POLICY "Teachers update own class challenges"
ON class_challenges FOR UPDATE
TO authenticated
USING (teacher_id = auth.uid())
WITH CHECK (teacher_id = auth.uid());

DROP POLICY IF EXISTS "Teachers delete own class challenges" ON class_challenges;
CREATE POLICY "Teachers delete own class challenges"
ON class_challenges FOR DELETE
TO authenticated
USING (teacher_id = auth.uid());

CREATE OR REPLACE FUNCTION class_challenge_progress(p_challenge_id uuid)
RETURNS TABLE (participantes integer, quizzes integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_teacher uuid;
  v_subject text;
  v_week_start date;
  v_week_end date;
BEGIN
  SELECT teacher_id, subject, week_start, week_end
    INTO v_teacher, v_subject, v_week_start, v_week_end
  FROM class_challenges
  WHERE id = p_challenge_id;

  IF v_teacher IS NULL THEN
    RETURN;
  END IF;

  IF auth.uid() IS DISTINCT FROM v_teacher
     AND NOT EXISTS (
       SELECT 1 FROM teacher_students ts
       WHERE ts.teacher_id = v_teacher AND ts.student_id = auth.uid()
     ) THEN
    RAISE EXCEPTION 'Sem permissão para ver este desafio';
  END IF;

  RETURN QUERY
  SELECT
    COUNT(DISTINCT qa.user_id)::integer,
    COUNT(DISTINCT qa.quiz_id)::integer
  FROM quiz_answers qa
  WHERE qa.user_id IN (
      SELECT ts.student_id FROM teacher_students ts WHERE ts.teacher_id = v_teacher
    )
    AND qa.subject = v_subject
    AND qa.created_at >= v_week_start::timestamptz
    AND qa.created_at < (v_week_end + 1)::timestamptz;
END;
$$;

REVOKE EXECUTE ON FUNCTION class_challenge_progress(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION class_challenge_progress(uuid) TO authenticated;
