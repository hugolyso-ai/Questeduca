import React, { useState, useEffect, useCallback } from 'react';
import { Flag, Plus, Trash2, Users, Target, PartyPopper } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { toast } from 'sonner';

const SUBJECT_MAP = {
  matematica: 'Matemática',
  portugues: 'Português',
  estudo_meio: 'Estudo do Meio',
  historia: 'História',
  geografia: 'Geografia',
  ciencias: 'Ciências',
  ingles: 'Inglês',
};

const mondayOf = (d = new Date()) => {
  const date = new Date(d);
  const day = date.getDay() === 0 ? 7 : date.getDay();
  date.setDate(date.getDate() - (day - 1));
  date.setHours(0, 0, 0, 0);
  return date;
};

const fmtDate = (iso) => new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' });

const ClassChallengesPanel = () => {
  const { user, profile } = useAuth();
  const [challenges, setChallenges] = useState([]);
  const [progressMap, setProgressMap] = useState({});
  const [form, setForm] = useState({ title: '', subject: 'matematica', target_quizzes: 30 });
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const monday = mondayOf();
      const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const { data, error } = await supabase
        .from('class_challenges')
        .select('*')
        .eq('teacher_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10);
      if (error) throw error;
      setChallenges(data || []);

      const map = {};
      for (const c of data || []) {
        const { data: prog, error: pErr } = await supabase.rpc('class_challenge_progress', { p_challenge_id: c.id });
        if (!pErr && prog) {
          const row = Array.isArray(prog) ? prog[0] : prog;
          map[c.id] = { participantes: Number(row?.participantes || 0), quizzes: Number(row?.quizzes || 0) };
        }
      }
      setProgressMap(map);
    } catch (e) {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const createChallenge = async (e) => {
    e.preventDefault();
    const title = form.title.trim();
    if (!title) { toast.error('Indica o título do desafio'); return; }
    const target = parseInt(form.target_quizzes, 10);
    if (!target || target < 1) { toast.error('Indica um objetivo válido de quizzes'); return; }
    setCreating(true);
    try {
      const monday = mondayOf();
      const sunday = new Date(monday);
      sunday.setDate(sunday.getDate() + 6);
      const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const { error } = await supabase.from('class_challenges').insert({
        title,
        subject: form.subject,
        target_quizzes: target,
        week_start: fmt(monday),
        week_end: fmt(sunday),
      });
      if (error) throw error;

      // Notifica todos os alunos ligados ao professor
      const { data: links } = await supabase.from('teacher_students').select('student_id').eq('teacher_id', user.id);
      const ids = (links || []).map(l => l.student_id);
      if (ids.length > 0) {
        await supabase.from('notifications').insert(ids.map(uid => ({
          user_id: uid,
          type: 'class_challenge',
          title: 'Desafio de Turma!',
          message: `${profile?.name || 'O teu professor'} lançou o desafio "${title}": ${target} quizzes de ${SUBJECT_MAP[form.subject] || form.subject} até domingo!`,
        })));
      }

      toast.success('Desafio de turma criado! Alunos notificados.');
      setForm({ title: '', subject: 'matematica', target_quizzes: 30 });
      load();
    } catch (err) {
      toast.error(err.message || 'Erro ao criar desafio');
    } finally {
      setCreating(false);
    }
  };

  const removeChallenge = async (id) => {
    await supabase.from('class_challenges').delete().eq('id', id);
    toast.success('Desafio removido.');
    load();
  };

  return (
    <div className="space-y-4">
      {/* Criar desafio */}
      <div className="bg-white rounded-3xl shadow-lg overflow-hidden">
        <div className="bg-gradient-to-r from-fuchsia-600 to-rose-600 p-5 text-white flex items-center gap-3">
          <div className="bg-white/20 p-2.5 rounded-xl"><Flag size={24} /></div>
          <div>
            <h4 className="font-bold" style={{ fontFamily: 'Cinzel, serif' }}>Novo Desafio de Turma</h4>
            <p className="text-white/80 text-xs">A turma junta esforços: todos os quizzes contam para o objetivo comum até domingo.</p>
          </div>
        </div>
        <form onSubmit={createChallenge} className="p-5 space-y-3">
          <div className="grid md:grid-cols-3 gap-3">
            <input
              type="text"
              value={form.title}
              onChange={e => setForm({ ...form, title: e.target.value })}
              placeholder="Título (ex.: Conquistadores da Multiplicação) *"
              className="px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-fuchsia-500 focus:outline-none transition"
            />
            <select
              value={form.subject}
              onChange={e => setForm({ ...form, subject: e.target.value })}
              className="px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-fuchsia-500 focus:outline-none transition"
            >
              {Object.entries(SUBJECT_MAP).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
            <input
              type="number"
              min={1}
              max={500}
              value={form.target_quizzes}
              onChange={e => setForm({ ...form, target_quizzes: e.target.value })}
              placeholder="Objetivo de quizzes"
              className="px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-fuchsia-500 focus:outline-none transition"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="w-full py-3 bg-gradient-to-r from-fuchsia-600 to-rose-600 text-white font-bold rounded-xl hover:opacity-90 transition disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <Plus size={18} />
            {creating ? 'A criar...' : 'Lançar desafio à turma'}
          </button>
        </form>
      </div>

      {/* Lista de desafios */}
      <div className="bg-white rounded-3xl shadow-lg p-5">
        <h4 className="font-bold text-slate-800 mb-3 flex items-center gap-2" style={{ fontFamily: 'Cinzel, serif' }}>
          <Target size={18} /> Desafios Ativos e Recentes
        </h4>
        {loading ? (
          <p className="text-slate-400 text-sm text-center py-4">A carregar…</p>
        ) : challenges.length === 0 ? (
          <p className="text-slate-400 text-sm text-center py-4">Ainda sem desafios. Cria o primeiro acima!</p>
        ) : (
          <div className="space-y-3">
            {challenges.map(c => {
              const prog = progressMap[c.id] || { participantes: 0, quizzes: 0 };
              const pct = Math.min(Math.round((prog.quizzes / c.target_quizzes) * 100), 100);
              const done = prog.quizzes >= c.target_quizzes;
              return (
                <div key={c.id} className="bg-slate-50 rounded-2xl p-4">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <p className="font-bold text-slate-800 text-sm">{c.title}</p>
                      <p className="text-xs text-slate-500">
                        {SUBJECT_MAP[c.subject] || c.subject} · {fmtDate(c.week_start)} – {fmtDate(c.week_end)} · {prog.participantes} participante{prog.participantes === 1 ? '' : 's'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {done && <span className="flex items-center gap-1 text-emerald-600 font-bold text-xs px-3 py-1.5 bg-emerald-50 rounded-xl"><PartyPopper size={14} /> Objetivo atingido!</span>}
                      <button onClick={() => removeChallenge(c.id)} className="p-2 text-red-400 hover:bg-red-50 rounded-lg transition" title="Remover desafio">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <div className="flex-1 h-3 bg-slate-200 rounded-full overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-rose-500 transition-all duration-500" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-xs font-bold text-slate-600 shrink-0">{prog.quizzes}/{c.target_quizzes}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ClassChallengesPanel;
