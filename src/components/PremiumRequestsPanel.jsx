import React, { useState, useEffect, useCallback } from 'react';
import { Bell, Check, XCircle, CreditCard, Clock } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { toast } from 'sonner';
import { startCheckout, STRIPE_PRODUCT_ID_MONTHLY, STRIPE_PRODUCT_ID_ANNUAL } from '../lib/stripe';

// Pedidos de Premium enviados pelos filhos: aceitar leva ao pagamento seguro, recusar arquiva o pedido.
const PremiumRequestsPanel = () => {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('premium_requests')
        .select('*')
        .eq('parent_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10);
      if (error) throw error;

      // Nomes dos filhos: numa consulta separada, pela ligação correta ao perfil do aluno
      const studentIds = [...new Set((data || []).map(r => r.student_id))];
      const nicknames = {};
      if (studentIds.length > 0) {
        const { data: students } = await supabase
          .from('student_profiles')
          .select('user_id, nickname')
          .in('user_id', studentIds);
        (students || []).forEach(s => { nicknames[s.user_id] = s.nickname; });
      }
      setRequests((data || []).map(r => ({ ...r, student_nickname: nicknames[r.student_id] || null })));
    } catch (e) {
      console.error('premium_requests load failed:', e);
      setRequests([]);
    }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const respond = async (id, status) => {
    try {
      const { error } = await supabase
        .from('premium_requests')
        .update({ status, responded_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
      toast.success(status === 'accepted' ? 'Pedido aceite — conclui o pagamento abaixo.' : 'Pedido recusado.');
      load();
    } catch (e) {
      toast.error(e.message || 'Erro ao responder');
    }
  };

  const payAccepted = async (req) => {
    setPayingId(req.id);
    try {
      await startCheckout({
        priceId: req.plan === 'annual' ? STRIPE_PRODUCT_ID_ANNUAL : STRIPE_PRODUCT_ID_MONTHLY,
        mode: 'subscription',
      });
    } catch (err) {
      toast.error(err.message || 'Erro ao iniciar o pagamento');
      setPayingId(null);
    }
  };

  const pending = requests.filter(r => r.status === 'pending');
  const accepted = requests.filter(r => r.status === 'accepted');
  const history = requests.filter(r => !['pending', 'accepted'].includes(r.status));

  if (loading) return null;

  if (requests.length === 0) return null;

  return (
    <div className="bg-white rounded-3xl shadow-lg p-6">
      <h2 className="text-xl font-bold text-slate-900 mb-1 flex items-center gap-2" style={{ fontFamily: 'Cinzel, serif' }}>
        <Bell size={20} className="text-[hsl(35,92%,50%)]" /> Pedidos de Premium dos filhos
      </h2>
      <p className="text-slate-500 text-sm mb-4">Os teus filhos podem pedir o Premium; só tu podes subscrever e pagar.</p>

      <div className="space-y-3">
        {pending.map(req => (
          <div key={req.id} className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 flex items-center justify-between gap-3 flex-wrap">
            <div>
              <p className="font-bold text-slate-800 text-sm">{req.student_nickname || 'O teu filho'} quer o Premium {req.plan === 'annual' ? 'Anual' : 'Mensal'}</p>
              {req.message && <p className="text-xs text-slate-500 italic mt-0.5">"{req.message}"</p>}
              <p className="text-xs text-slate-400 mt-1 flex items-center gap-1"><Clock size={11} /> {new Date(req.created_at).toLocaleDateString('pt-PT')}</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => respond(req.id, 'declined')}
                className="px-3 py-2 bg-white border-2 border-slate-200 text-slate-600 font-bold rounded-xl text-xs hover:bg-slate-50 transition"
              >
                <XCircle size={14} className="inline mr-1" /> Recusar
              </button>
              <button
                onClick={() => respond(req.id, 'accepted')}
                className="px-3 py-2 bg-emerald-500 text-white font-bold rounded-xl text-xs hover:bg-emerald-600 transition"
              >
                <Check size={14} className="inline mr-1" /> Aceitar
              </button>
            </div>
          </div>
        ))}

        {accepted.map(req => (
          <div key={req.id} className="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-4 flex items-center justify-between gap-3 flex-wrap">
            <div>
              <p className="font-bold text-slate-800 text-sm">Pedido de {req.student_nickname || 'filho'} aceite — Premium {req.plan === 'annual' ? 'Anual' : 'Mensal'}</p>
              <p className="text-xs text-slate-500">Falta concluir o pagamento para ativar.</p>
            </div>
            <button
              onClick={() => payAccepted(req)}
              disabled={payingId === req.id}
              className="px-4 py-2 bg-gradient-to-r from-[hsl(35,92%,50%)] to-[hsl(24,70%,42%)] text-white font-bold rounded-xl text-xs hover:opacity-90 transition disabled:opacity-50"
            >
              <CreditCard size={14} className="inline mr-1" />
              {payingId === req.id ? 'A abrir pagamento...' : 'Pagar agora'}
            </button>
          </div>
        ))}

        {history.map(req => (
          <div key={req.id} className="bg-slate-50 rounded-2xl p-3 flex items-center justify-between text-sm">
            <span className="text-slate-600">{req.student_nickname || 'Filho'} · Premium {req.plan === 'annual' ? 'Anual' : 'Mensal'}</span>
            <span className={`font-bold text-xs ${req.status === 'purchased' ? 'text-emerald-600' : req.status === 'accepted' ? 'text-amber-600' : 'text-slate-400'}`}>
              {req.status === 'purchased' ? 'Ativado' : req.status === 'accepted' ? 'Aceite' : req.status === 'declined' ? 'Recusado' : 'Cancelado'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default PremiumRequestsPanel;
