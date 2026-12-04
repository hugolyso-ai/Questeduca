import React, { useState, useEffect } from 'react';
import { CalendarCheck, Zap, CheckCircle, Flame } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { playReward, playClick } from '../lib/soundEffects';

const dayKey = (d) => {
  const date = d instanceof Date ? d : new Date(d);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const startOfDay = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

const startOfWeek = () => {
  const now = new Date();
  const monday = new Date(now);
  const day = now.getDay() === 0 ? 7 : now.getDay();
  monday.setDate(now.getDate() - (day - 1));
  monday.setHours(0, 0, 0, 0);
  return monday;
};

// Missões diárias determinísticas por dia: todos os alunos têm as mesmas metas no mesmo dia
const getDailyMissions = () => {
  const today = new Date();
  const seed = today.getDate() + today.getMonth() * 31;
  return [
    {
      key: 'quizzes',
      title: 'Quizzes do Dia',
      description: 'Completa 3 quizzes de qualquer disciplina',
      target: 3,
      reward: { coins: 50, diamonds: 0 },
      icon: '📚',
    },
    {
      key: 'correct',
      title: 'Precisão de Herói',
      description: `Acerta em ${12 + (seed % 4) * 2} respostas hoje`,
      target: 12 + (seed % 4) * 2,
      reward: { coins: 60, diamonds: 0 },
      icon: '🎯',
    },
    {
      key: 'minigame',
      title: 'Dose de Adrenalina',
      description: 'Joga 1 mini-jogo (memória ou matemática rápida)',
      target: 1,
      reward: { coins: 40, diamonds: 2 },
      icon: '🎮',
    },
  ];
};

const DailyMissions = ({ refreshKey }) => {
  const { user } = useAuth();
  const [progress, setProgress] = useState({});
  const [claimed, setClaimed] = useState({});
  const [weekBonusDays, setWeekBonusDays] = useState(0);
  const [weekBonusClaimed, setWeekBonusClaimed] = useState(false);
  const [loading, setLoading] = useState(true);
  const missions = getDailyMissions();

  useEffect(() => {
    const fetchAll = async () => {
      if (!user) { setLoading(false); return; }
      setLoading(true);
      try {
        const todayStart = startOfDay().toISOString();
        const weekStart = startOfWeek();

        const [quizRes, miniRes, claimRes] = await Promise.all([
          supabase
            .from('quiz_answers')
            .select('quiz_id, correct, created_at')
            .eq('user_id', user.id)
            .gte('created_at', todayStart),
          supabase
            .from('mini_game_scores')
            .select('id')
            .eq('user_id', user.id)
            .gte('created_at', todayStart),
          supabase
            .from('notifications')
            .select('type, data, created_at')
            .eq('user_id', user.id)
            .in('type', ['daily_mission_claimed', 'daily_week_bonus_claimed'])
            .gte('created_at', weekStart.toISOString()),
        ]);

        const quizzes = quizRes.data || [];
        const quizSets = new Set(quizzes.map(a => a.quiz_id));
        const correctCount = quizzes.filter(a => a.correct).length;
        const miniGames = (miniRes.data || []).length;

        const todayKey = dayKey(new Date());
        const claimedToday = {};
        const fullDays = new Set();
        for (const row of claimRes.data || []) {
          if (row.type !== 'daily_mission_claimed') continue;
          const data = row.data || {};
          if (!data.mission) continue;
          const day = dayKey(row.created_at);
          if (data.all_done) fullDays.add(day);
          if (day !== todayKey) continue;
          claimedToday[data.mission] = true;
        }

        const weekBonusRow = (claimRes.data || []).find(r => r.type === 'daily_week_bonus_claimed');
        setWeekBonusClaimed(!!weekBonusRow);

        setClaimed(claimedToday);
        setWeekBonusDays(fullDays.size + (claimedToday.m1 && claimedToday.m2 && claimedToday.m3 && !fullDays.has(todayKey) ? 1 : 0));
        setProgress({ quizzes: quizSets.size, correct: correctCount, minigame: miniGames });
      } catch (e) {
        setProgress({});
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, [user?.id, refreshKey]);

  const complete = (m) => (progress[m.key] || 0) >= m.target;
  const allDone = missions.every(m => claimed[m.key] || complete(m));
  const WEEK_TARGET = 5;

  const claimMission = async (m) => {
    if (!user || claimed[m.key] || !complete(m)) return;
    try {
      playReward();
      await supabase.from('game_states').select('coins, diamonds').eq('user_id', user.id).single()
        .then(async ({ data: gs }) => {
          if (gs) {
            await supabase.from('game_states').update({
              coins: gs.coins + m.reward.coins,
              diamonds: gs.diamonds + m.reward.diamonds,
            }).eq('user_id', user.id);
          }
        });
      await supabase.from('notifications').insert({
        user_id: user.id,
        type: 'daily_mission_claimed',
        title: 'Missão Diária',
        message: `Missão "${m.title}" resgatada!`,
        data: { mission: m.key },
      });
      const nowClaimed = { ...claimed, [m.key]: true };
      setClaimed(nowClaimed);

      // Bónus semanal: dia conta como completo quando as 3 missões foram resgatadas
      if (missions.every(k => nowClaimed[k.key])) {
        setWeekBonusDays(d => d + 1);
        await supabase.from('notifications').insert({
          user_id: user.id,
          type: 'daily_mission_claimed',
          title: 'Dia Completo',
          message: 'Todas as missões do dia concluídas!',
          data: { all_done: true },
        });
      }
    } catch (e) { /* ignore */ }
  };

  const claimWeekBonus = async () => {
    if (!user || weekBonusClaimed || weekBonusDays < WEEK_TARGET) return;
    try {
      playReward();
      const { data: gs } = await supabase.from('game_states').select('coins, diamonds').eq('user_id', user.id).single();
      if (gs) {
        await supabase.from('game_states').update({
          coins: gs.coins + 300,
          diamonds: gs.diamonds + 25,
        }).eq('user_id', user.id);
      }
      await supabase.from('notifications').insert({
        user_id: user.id,
        type: 'daily_week_bonus_claimed',
        title: 'Bónus Semanal',
        message: 'Bónus de 5 dias completos resgatado!',
      });
      setWeekBonusClaimed(true);
    } catch (e) { /* ignore */ }
  };

  if (loading) return null;

  return (
    <div className="rounded-3xl shadow-xl overflow-hidden">
      <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 p-5 text-white">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-3 rounded-2xl">
              <CalendarCheck size={26} />
            </div>
            <div>
              <h3 className="text-xl font-bold" style={{ fontFamily: 'Cinzel, serif' }}>
                Missões Diárias
              </h3>
              <p className="text-white/85 text-sm">Três missões novas todos os dias — completa-as todas!</p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-white/15 px-4 py-2 rounded-xl font-bold text-sm">
            <Flame size={16} />
            {Math.min(weekBonusDays, WEEK_TARGET)}/{WEEK_TARGET} dias esta semana
          </div>
        </div>
      </div>

      <div className="bg-white p-4 space-y-3">
        {missions.map(m => {
          const done = claimed[m.key] || complete(m);
          const pct = Math.min(Math.round(((progress[m.key] || 0) / m.target) * 100), 100);
          return (
            <div key={m.key} className={`flex items-center justify-between gap-3 rounded-2xl p-4 border-2 transition ${done ? 'bg-[hsl(38,80%,93%)] border-transparent' : 'bg-slate-50 border-transparent'}`}>
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <span className="text-2xl shrink-0">{m.icon}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-800 text-sm">{m.title}</p>
                  <p className="text-xs text-slate-500 truncate">{m.description}</p>
                  <div className="h-2 bg-slate-200 rounded-full overflow-hidden mt-2 max-w-xs">
                    <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </div>
              {claimed[m.key] ? (
                <span className="flex items-center gap-1 text-[hsl(28,85%,40%)] font-bold text-xs px-3 py-2 bg-white rounded-xl shrink-0">
                  <CheckCircle size={14} /> +{m.reward.coins}
                </span>
              ) : complete(m) ? (
                <button
                  onClick={() => claimMission(m)}
                  className="px-4 py-2 bg-gradient-to-r from-yellow-400 to-amber-500 text-white font-bold rounded-xl text-sm hover:opacity-90 transition shrink-0"
                >
                  Resgatar +{m.reward.coins}
                </button>
              ) : (
                <span className="text-xs text-slate-400 font-semibold shrink-0">{progress[m.key] || 0}/{m.target}</span>
              )}
            </div>
          );
        })}

        {/* Bónus semanal */}
        <div className={`flex items-center justify-between gap-3 rounded-2xl p-4 ${weekBonusClaimed ? 'bg-[hsl(38,80%,93%)]' : weekBonusDays >= WEEK_TARGET ? 'bg-gradient-to-r from-yellow-50 to-amber-50 border-2 border-yellow-300 animate-pulse' : 'bg-slate-100'}`}>
          <div className="flex items-center gap-3">
            <Zap className="text-amber-500" size={24} />
            <div>
              <p className="font-bold text-slate-800 text-sm">Bónus Semanal</p>
              <p className="text-xs text-slate-500">Completa as 3 missões em {WEEK_TARGET} dias → 300 Qu€sts + 25 diamantes</p>
            </div>
          </div>
          {weekBonusClaimed ? (
            <span className="flex items-center gap-1 text-[hsl(28,85%,40%)] font-bold text-xs px-3 py-2 bg-white rounded-xl">
              <CheckCircle size={14} /> Resgatado
            </span>
          ) : weekBonusDays >= WEEK_TARGET ? (
            <button
              onClick={() => { playClick(); claimWeekBonus() }}
              className="px-4 py-2 bg-gradient-to-r from-yellow-400 to-amber-500 text-white font-bold rounded-xl text-sm hover:opacity-90 transition"
            >
              Resgatar bónus!
            </button>
          ) : (
            <span className="text-xs text-slate-400 font-semibold">Faltam {WEEK_TARGET - weekBonusDays} dias</span>
          )}
        </div>

        {!allDone && (
          <p className="text-center text-xs text-slate-400">
            Volta amanhã para missões novas — cada dia completo aproxima-te do bónus semanal!
          </p>
        )}
      </div>
    </div>
  );
};

export default DailyMissions;
