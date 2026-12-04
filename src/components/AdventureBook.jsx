import React, { useState, useEffect } from 'react';
import { BookMarked, Lock, CheckCircle, Flame, Sparkles, Swords, Gamepad2, Users, Castle } from 'lucide-react';
import { supabase } from '../lib/supabase';

// Marcos de progressão: cada capítulo tem objetivos calculados a partir das estatísticas do jogador
const buildChapters = (stats) => {
  const pct = (value, target) => Math.min(Math.round(((value || 0) / target) * 100), 100);
  return [
    {
      id: 'ch1',
      title: 'Capítulo 1 — O Despertar',
      story: 'Uma pequena aldeia surge entre colinas verdes e um viajante curioso chega: tu. Para prosperares, terás de aprender e responder às primeiras perguntas.',
      icon: '🌱',
      goals: [
        { label: 'Completa o teu primeiro quiz', value: stats.quizzesCompleted, target: 1 },
        { label: 'Joga um mini-jogo', value: stats.minigamesPlayed, target: 1 },
      ],
    },
    {
      id: 'ch2',
      title: 'Capítulo 2 — A Chama Interior',
      story: 'A aldeia cresce mas o inverno aproxima-se. Só uma chama constante a manterá aquecida: a tua disciplina diária.',
      icon: '🔥',
      goals: [
        { label: 'Quiz com 10 respostas certas (perfeito)', value: stats.perfectQuizzes, target: 1 },
        { label: 'Sequência de 3 dias seguidos', value: stats.longestStreak, target: 3 },
      ],
    },
    {
      id: 'ch3',
      title: 'Capítulo 3 — Alianças',
      story: 'Um reino não se constrói sozinho. Mensageiros cruzam as estradas e chegam propostas de amizade e de duelo.',
      icon: '🤝',
      goals: [
        { label: 'Tem 2 amigos', value: stats.friendsCount, target: 2 },
        { label: 'Joga 5 mini-jogos', value: stats.minigamesPlayed, target: 5 },
      ],
    },
    {
      id: 'ch4',
      title: 'Capítulo 4 — O Duelo Honorável',
      story: 'Chega um desafio selado com cera: outro estudante quer medir conhecimentos contigo, face a face.',
      icon: '⚔️',
      goals: [
        { label: 'Completa 10 quizzes', value: stats.quizzesCompleted, target: 10 },
        { label: 'Acumula 500 Qu€sts', value: stats.coins, target: 500 },
      ],
    },
    {
      id: 'ch5',
      title: 'Capítulo 5 — A Cidade Brilhante',
      story: 'A aldeia é agora uma cidade de saber. Edifícios elevados, savios reunidos e uma chama que nunca se apaga.',
      icon: '🏰',
      goals: [
        { label: 'Sequência de 7 dias seguidos', value: stats.longestStreak, target: 7 },
        { label: 'Nível total dos edifícios: 15', value: stats.totalBuildingLevel, target: 15 },
        { label: 'Completa 25 quizzes', value: stats.quizzesCompleted, target: 25 },
      ],
    },
    {
      id: 'ch6',
      title: 'Capítulo 6 — A Lenda de Questeduca',
      story: 'O teu nome passa de geração em geração. Guardião do conhecimento, herói da aldeia, lenda do reino.',
      icon: '👑',
      goals: [
        { label: 'Acumula 2000 Qu€sts', value: stats.coins, target: 2000 },
        { label: 'Sequência de 14 dias seguidos', value: stats.longestStreak, target: 14 },
        { label: 'Completa 50 quizzes', value: stats.quizzesCompleted, target: 50 },
      ],
    },
  ].map(ch => ({
    ...ch,
    goals: ch.goals.map(g => ({ ...g, pct: pct(g.value, g.target) })),
    done: ch.goals.every(g => (g.value || 0) >= g.target),
  }));
};

const AdventureBook = ({ gameState, userId }) => {
  const [fetched, setFetched] = useState({ quizzesCompleted: 0, perfectQuizzes: 0, friendsCount: 0, minigamesPlayed: 0 });

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const load = async () => {
      try {
        const [answersRes, friendsRes, gamesRes] = await Promise.all([
          supabase.from('quiz_answers').select('quiz_id, correct').eq('user_id', userId),
          supabase.from('friendships').select('user1_id, user2_id').or(`user1_id.eq.${userId},user2_id.eq.${userId}`),
          supabase.from('mini_game_scores').select('id').eq('user_id', userId),
        ]);
        if (cancelled) return;
        const answers = answersRes.data || [];
        const byQuiz = {};
        answers.forEach(a => {
          if (!a.quiz_id) return;
          byQuiz[a.quiz_id] = byQuiz[a.quiz_id] || { total: 0, correct: 0 };
          byQuiz[a.quiz_id].total += 1;
          if (a.correct) byQuiz[a.quiz_id].correct += 1;
        });
        const quizzes = Object.values(byQuiz);
        setFetched({
          quizzesCompleted: quizzes.filter(q => q.total >= 10).length || quizzes.length,
          perfectQuizzes: quizzes.filter(q => q.total >= 10 && q.correct === q.total).length,
          friendsCount: (friendsRes.data || []).length,
          minigamesPlayed: (gamesRes.data || []).length,
        });
      } catch { /* ignora */ }
    };
    load();
    return () => { cancelled = true; };
  }, [userId]);

  const buildings = gameState?.buildings || {};
  const placed = Object.values(buildings).filter(b => b && b.placed && (b.level || 0) > 0);
  const stats = {
    ...fetched,
    longestStreak: gameState?.longest_streak || 0,
    coins: gameState?.coins || 0,
    totalBuildingLevel: placed.reduce((sum, b) => sum + (b.level || 0), 0),
  };
  const chapters = buildChapters(stats);
  const firstUndone = chapters.findIndex(c => !c.done);
  const currentChapter = firstUndone === -1 ? chapters.length : firstUndone;

  return (
    <div className="rounded-3xl shadow-xl overflow-hidden">
      <div className="bg-gradient-to-r from-amber-700 via-amber-600 to-yellow-600 p-5 text-white">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-3 rounded-2xl"><BookMarked size={26} /></div>
            <div>
              <h3 className="text-xl font-bold" style={{ fontFamily: 'Cinzel, serif' }}>Livro de Aventuras</h3>
              <p className="text-white/85 text-sm">A tua história na Questeduca — cada capítulo desbloqueia com o teu esforço.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-white/15 px-4 py-2 rounded-xl font-bold text-sm">
            <Sparkles size={16} />
            {chapters.filter(c => c.done).length}/{chapters.length} capítulos
          </div>
        </div>
      </div>

      <div className="bg-white p-4 space-y-3">
        {chapters.map((ch, i) => {
          const locked = i > currentChapter;
          const isCurrent = i === currentChapter && !ch.done;
          return (
            <div
              key={ch.id}
              className={`rounded-2xl p-4 border-2 transition ${
                ch.done ? 'bg-[hsl(38,80%,93%)] border-transparent'
                : isCurrent ? 'bg-gradient-to-r from-amber-50 to-yellow-50 border-amber-300'
                : 'bg-slate-50 border-transparent opacity-70'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <span className="text-2xl shrink-0">{locked ? <Lock className="text-slate-400" /> : ch.icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-slate-800 text-sm" style={{ fontFamily: 'Cinzel, serif' }}>{ch.title}</p>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">{ch.story}</p>
                  </div>
                </div>
                {ch.done && <span className="flex items-center gap-1 text-emerald-600 font-bold text-xs px-3 py-1.5 bg-white rounded-xl shrink-0"><CheckCircle size={14} /> Concluído</span>}
                {isCurrent && <span className="text-amber-600 font-bold text-xs px-3 py-1.5 bg-white rounded-xl shrink-0">A decorrer</span>}
              </div>
              {!locked && (
                <div className="mt-3 space-y-2">
                  {ch.goals.map((g, gi) => (
                    <div key={gi} className="flex items-center gap-3">
                      <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full transition-all duration-500 ${g.pct >= 100 ? 'bg-emerald-500' : 'bg-gradient-to-r from-amber-500 to-yellow-500'}`} style={{ width: `${g.pct}%` }} />
                      </div>
                      <span className={`text-xs font-semibold shrink-0 ${g.pct >= 100 ? 'text-emerald-600' : 'text-slate-500'}`}>{g.label}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default AdventureBook;
