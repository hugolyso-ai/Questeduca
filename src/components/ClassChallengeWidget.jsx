import React, { useState, useEffect, useCallback } from 'react';
import { Flag, Users, Target, PartyPopper } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

const SUBJECT_NAMES = {
  matematica: 'Matemática',
  portugues: 'Português',
  estudo_meio: 'Estudo do Meio',
  historia: 'História',
  geografia: 'Geografia',
  ciencias: 'Ciências',
  ingles: 'Inglês',
};

const fmtDate = (iso) => new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' });

const ClassChallengeWidget = () => {
  const { user } = useAuth();
  const [challenges, setChallenges] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    try {
      const { data: links, error: lErr } = await supabase
        .from('teacher_students')
        .select('teacher_id')
        .eq('student_id', user.id);
      if (lErr) throw lErr;
      const teacherIds = (links || []).map(l => l.teacher_id);
      if (teacherIds.length === 0) { setChallenges([]); return; }

      const { data, error } = await supabase
        .from('class_challenges')
        .select('*, teacher_name:teacher_id(name)')
        .in('teacher_id', teacherIds)
        .order('created_at', { ascending: false })
        .limit(5);
      if (error) throw error;

      const withProgress = await Promise.all((data || []).map(async (c) => {
        const { data: prog, error: pErr } = await supabase.rpc('class_challenge_progress', { p_challenge_id: c.id });
        const row = Array.isArray(prog) ? prog[0] : prog;
        return {
          ...c,
          participantes: Number(row?.participantes || 0),
          quizzes: Number(row?.quizzes || 0),
          loadErr: !!pErr,
        };
      }));
      setChallenges(withProgress);
    } catch (e) {
      setChallenges([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  if (loading) return null;
  if (challenges.length === 0) return null;

  return (
    <div className="rounded-3xl shadow-xl overflow-hidden">
      <div className="bg-gradient-to-r from-fuchsia-600 to-rose-600 p-5 text-white">
        <div className="flex items-center gap-3">
          <div className="bg-white/20 p-3 rounded-2xl"><Flag size={26} /></div>
          <div>
            <h3 className="text-xl font-bold" style={{ fontFamily: 'Cinzel, serif' }}>Desafios de Turma</h3>
            <p className="text-white/85 text-sm">Cada quiz teu conta para o objetivo da turma!</p>
          </div>
        </div>
      </div>
      <div className="bg-white p-4 space-y-3">
        {challenges.map(c => {
          const pct = Math.min(Math.round((c.quizzes / c.target_quizzes) * 100), 100);
          const done = c.quizzes >= c.target_quizzes;
          return (
            <div key={c.id} className={`rounded-2xl p-4 ${done ? 'bg-[hsl(38,80%,93%)]' : 'bg-slate-50'}`}>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <p className="font-bold text-slate-800 text-sm">{c.title}</p>
                  <p className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                    <span>{SUBJECT_NAMES[c.subject] || c.subject}</span>
                    <span>·</span>
                    <span className="flex items-center gap-1"><Users size={12} /> {c.participantes} participante{c.participantes === 1 ? '' : 's'}</span>
                    <span>·</span>
                    <span>{fmtDate(c.week_start)} – {fmtDate(c.week_end)}</span>
                  </p>
                </div>
                {done && <span className="flex items-center gap-1 text-emerald-600 font-bold text-xs px-3 py-1.5 bg-white rounded-xl shrink-0"><PartyPopper size={14} /> Objetivo da turma atingido!</span>}
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex-1 h-3 bg-slate-200 rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-rose-500 transition-all duration-500" style={{ width: `${pct}%` }} />
                </div>
                <span className="text-xs font-bold text-slate-600 shrink-0 flex items-center gap-1">
                  <Target size={12} /> {c.quizzes}/{c.target_quizzes}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ClassChallengeWidget;
