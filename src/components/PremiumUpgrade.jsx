import React, { useState, useEffect, useCallback } from 'react';
import { Crown, Send, Check, Clock, XCircle, ShieldCheck, Shirt, Coins, Sparkles, BookOpen, Trophy } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { toast } from 'sonner';
import { playClick } from '../lib/soundEffects';

const PERKS = [
  { icon: Shirt, title: 'Personalizações exclusivas de avatar', text: 'Coroa Real, Dragão, Arco-Íris, Mago e mais itens que só os subscritores Premium equipam — sem custos extra.' },
  { icon: Coins, title: 'Bónus de Qu€sts e diamantes', text: 'Ganhos majorados nos quizzes e recompensas extra em missões e eventos especiais.' },
  { icon: BookOpen, title: 'Todo o conteúdo do 1.º ao 9.º ano', text: 'Quizzes ilimitados de todas as disciplinas, missões curriculares e livros da biblioteca.' },
  { icon: Trophy, title: 'Duelos, ligas e rankings completos', text: 'Acesso total a duelos com amigos, ligas mensais e desafios semanais.' },
  { icon: ShieldCheck, title: 'Acompanhamento pelos pais', text: 'Relatórios de progresso e monitorização das conversas para o teu responsável.' },
];

const PremiumUpgrade = () => {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [isPremium, setIsPremium] = useState(false);
  const [plan, setPlan] = useState('monthly');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [reqRes, profRes] = await Promise.all([
        supabase
          .from('premium_requests')
          .select('*')
          .eq('student_id', user.id)
          .order('created_at', { ascending: false })
          .limit(5),
        supabase.from('student_profiles').select('is_premium, parent_id').eq('user_id', user.id).maybeSingle(),
      ]);
      setRequests(reqRes.data || []);
      setIsPremium(!!profRes.data?.is_premium);
    } catch { /* ignora */ }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const pending = requests.find(r => r.status === 'pending');
  const latestDecision = requests.find(r => r.status === 'declined' || r.status === 'accepted');

  const sendRequest = async (e) => {
    e.preventDefault();
    if (!user || pending) return;
    setSending(true);
    try {
      const { error } = await supabase.from('premium_requests').insert({
        plan,
        message: message.trim() || null,
      });
      if (error) throw error;
      toast.success('Pedido enviado ao teu responsável!');
      setMessage('');
      load();
    } catch (err) {
      toast.error(err.message || 'Erro ao enviar o pedido');
    } finally {
      setSending(false);
    }
  };

  const cancelRequest = async () => {
    if (!pending) return;
    try {
      await supabase.from('premium_requests').update({ status: 'cancelled' }).eq('id', pending.id);
      toast.success('Pedido cancelado.');
      load();
    } catch { toast.error('Erro ao cancelar'); }
  };

  const statusLabel = {
    pending: { text: 'À espera da decisão do teu responsável', icon: Clock, cls: 'text-amber-600 bg-amber-50' },
    accepted: { text: 'Aceite! O teu responsável vai concluir o pagamento', icon: Check, cls: 'text-emerald-600 bg-emerald-50' },
    declined: { text: 'O teu responsável recusou por agora', icon: XCircle, cls: 'text-red-600 bg-red-50' },
    purchased: { text: 'Premium ativado! Bem-vindo', icon: Crown, cls: 'text-amber-600 bg-amber-50' },
    cancelled: { text: 'Cancelaste este pedido', icon: XCircle, cls: 'text-slate-500 bg-slate-50' },
  };

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-8">
      <button
        onClick={() => window.history.back()}
        className="flex items-center gap-2 text-slate-600 hover:text-slate-900 mb-6 transition"
      >
        ← Voltar
      </button>

      <div className="text-center mb-8">
        <Crown className="w-14 h-14 text-[hsl(35,92%,50%)] mx-auto mb-4" />
        <h1 className="text-3xl md:text-4xl font-bold text-slate-900 mb-3" style={{ fontFamily: 'Cinzel, serif' }}>
          QUESTEDUCA Premium
        </h1>
        {isPremium ? (
          <div className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-50 border-2 border-emerald-200 rounded-2xl text-emerald-700 font-bold">
            <Check size={18} /> Já tens Premium ativo — disfruta de todas as vantagens!
          </div>
        ) : (
          <p className="text-slate-600 max-w-xl mx-auto">
            As subscrições são feitas pelos pais ou encarregados de educação.
            Envía um pedido e o teu responsável decide se aceita e realiza o pagamento.
          </p>
        )}
      </div>

      {/* Estado do pedido mais recente */}
      {!isPremium && (pending || latestDecision) && (
        <div className={`mb-6 rounded-2xl p-4 flex items-center justify-between gap-3 flex-wrap ${statusLabel[pending ? pending.status : latestDecision.status]?.cls || 'bg-slate-50'}`}>
          <span className="flex items-center gap-2 font-bold text-sm">
            {React.createElement(statusLabel[pending ? pending.status : latestDecision.status]?.icon || Clock, { size: 16 })}
            {statusLabel[pending ? pending.status : latestDecision.status]?.text}
          </span>
          {pending && (
            <button onClick={cancelRequest} className="text-xs font-bold text-slate-500 hover:text-red-500 underline transition">
              Cancelar pedido
            </button>
          )}
        </div>
      )}

      {/* Vantagens */}
      <div className="bg-white rounded-3xl shadow-lg p-6 md:p-8 mb-8">
        <h2 className="text-xl font-bold text-slate-900 mb-1" style={{ fontFamily: 'Cinzel, serif' }}>Vantagens Premium</h2>
        <p className="text-slate-500 text-sm mb-6">Tudo o que fica desbloqueado quando o teu responsável subscreve.</p>
        <div className="space-y-4">
          {PERKS.map((perk, i) => (
            <div key={i} className="flex items-start gap-4">
              <div className="p-2.5 bg-[hsl(38,80%,93%)] rounded-xl shrink-0">
                <perk.icon className="text-[hsl(28,85%,40%)]" size={20} />
              </div>
              <div>
                <p className="font-bold text-slate-800 text-sm">{perk.title}</p>
                <p className="text-slate-500 text-sm">{perk.text}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-6 pt-6 border-t border-slate-100 grid md:grid-cols-2 gap-4 text-sm">
          <div className="flex justify-between bg-slate-50 rounded-xl p-4">
            <span className="font-semibold text-slate-600">Premium Mensal</span>
            <span className="font-bold text-slate-900">6,99 €/mês</span>
          </div>
          <div className="flex justify-between bg-slate-50 rounded-xl p-4">
            <span className="font-semibold text-slate-600">Premium Anual</span>
            <span className="font-bold text-slate-900">69,90 €/ano <span className="text-[hsl(28,85%,40%)] text-xs">(poupas 16%)</span></span>
          </div>
        </div>
      </div>

      {/* Pedido ao responsável */}
      {!isPremium && !loading && (
        <div className="bg-white rounded-3xl shadow-lg p-6 md:p-8">
          <h2 className="text-xl font-bold text-slate-900 mb-1 flex items-center gap-2" style={{ fontFamily: 'Cinzel, serif' }}>
            <Send size={20} className="text-[hsl(35,92%,50%)]" /> Pedir ao meu responsável
          </h2>
          <p className="text-slate-500 text-sm mb-6">
            O pedido vai para o pai/mãe associado à tua conta. Ele(a) recebe a notificação e pode aceitar (com pagamento seguro) ou recusar.
          </p>
          {pending ? (
            <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-5 text-center">
              <Clock className="mx-auto text-amber-500 mb-2" size={28} />
              <p className="font-bold text-slate-800">Já tens um pedido em análise</p>
              <p className="text-sm text-slate-500">Plano pedido: <strong>{pending.plan === 'annual' ? 'Anual' : 'Mensal'}</strong> · enviado a {new Date(pending.created_at).toLocaleDateString('pt-PT')}</p>
            </div>
          ) : (
            <form onSubmit={sendRequest} className="space-y-4">
              <div className="grid md:grid-cols-2 gap-3">
                {['monthly', 'annual'].map(p => (
                  <button
                    type="button"
                    key={p}
                    onClick={() => { playClick(); setPlan(p) }}
                    className={`p-4 rounded-2xl border-2 text-left transition ${
                      plan === p ? 'border-[hsl(35,92%,50%)] bg-[hsl(38,80%,93%)]' : 'border-slate-200 bg-slate-50 hover:border-[hsl(35,60%,60%)]'
                    }`}
                  >
                    <p className="font-bold text-slate-800">{p === 'annual' ? 'Premium Anual' : 'Premium Mensal'}</p>
                    <p className="text-sm text-slate-500">{p === 'annual' ? '69,90 €/ano' : '6,99 €/mês'}</p>
                  </button>
                ))}
              </div>
              <textarea
                value={message}
                onChange={e => setMessage(e.target.value)}
                placeholder="Mensagem para o teu responsável (opcional). Ex.: 'Preciso do Premium para a escola!'"
                rows={3}
                maxLength={300}
                className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-[hsl(35,92%,50%)] focus:outline-none transition text-sm"
              />
              <button
                type="submit"
                disabled={sending}
                className="w-full py-3.5 bg-gradient-to-r from-[hsl(35,92%,50%)] to-[hsl(24,70%,42%)] text-white font-bold rounded-xl hover:opacity-90 transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Send size={18} />
                {sending ? 'A enviar...' : 'Enviar pedido ao responsável'}
              </button>
              <p className="text-xs text-slate-400 text-center">
                Não é feito nenhum pagamento por esta via — só o teu responsável pode subscrever.
              </p>
            </form>
          )}
        </div>
      )}
    </div>
  );
};

export default PremiumUpgrade;
