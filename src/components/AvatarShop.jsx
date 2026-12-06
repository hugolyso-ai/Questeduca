import React, { useState, useEffect, useCallback } from 'react';
import { Shirt, Coins, Diamond, Check, Crown, Sparkles, ShoppingBag } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { playPurchase, playReward } from '../lib/soundEffects';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';

// Catálogo de personalizações. `free: true` não custa nada; custos em Qu€sts (coins) e diamantes (diamonds).
// `premiumOnly: true` só aparece para subscritores Premium (student_profiles.is_premium).
export const AVATAR_CATALOG = {
  colors: [
    { id: 'blue', name: 'Azul', preview: 'from-blue-400 to-blue-600', free: true },
    { id: 'green', name: 'Verde', preview: 'from-emerald-400 to-emerald-600', free: true },
    { id: 'amber', name: 'Dourado', preview: 'from-amber-400 to-amber-600', cost: { coins: 80 } },
    { id: 'rose', name: 'Rosa', preview: 'from-rose-400 to-rose-600', cost: { coins: 80 } },
    { id: 'slate', name: 'Cavaleiro', preview: 'from-slate-500 to-slate-700', cost: { diamonds: 3 } },
    { id: 'rainbow', name: 'Arco-Íris', preview: 'from-red-500 via-yellow-400 to-blue-500', cost: { diamonds: 6 }, premiumOnly: true },
  ],
  hats: [
    { id: 'none', name: 'Sem chapéu', preview: '🎓', free: true },
    { id: 'cap', name: 'Boné', preview: '🧢', free: true },
    { id: 'graduate', name: 'Doutor', preview: '🎓', cost: { coins: 150 } },
    { id: 'party', name: 'Festa', preview: '🥳', cost: { coins: 120 } },
    { id: 'crown', name: 'Coroa Real', preview: '👑', cost: { diamonds: 8 }, premiumOnly: true },
    { id: 'wizard', name: 'Mago', preview: '🧙', cost: { diamonds: 5 }, premiumOnly: true },
  ],
  frames: [
    { id: 'none', name: 'Simples', preview: '⬜', free: true },
    { id: 'star', name: 'Estrelas', preview: '⭐', cost: { coins: 100 } },
    { id: 'flame', name: 'Fogo', preview: '🔥', cost: { diamonds: 4 } },
    { id: 'diamond_ring', name: 'Anel de Diamante', preview: '💠', cost: { diamonds: 6 }, premiumOnly: true },
  ],
  pets: [
    { id: 'none', name: 'Sem mascote', preview: '·', free: true },
    { id: 'dog', name: 'Cão', preview: '🐶', cost: { coins: 200 } },
    { id: 'cat', name: 'Gato', preview: '🐱', cost: { coins: 200 } },
    { id: 'owl', name: 'Coruja Sábia', preview: '🦉', cost: { diamonds: 5 }, premiumOnly: true },
    { id: 'dragon', name: 'Dragão', preview: '🐲', cost: { diamonds: 12 }, premiumOnly: true },
  ],
};

const CATEGORIES = [
  { id: 'colors', label: 'Cores', icon: Sparkles },
  { id: 'hats', label: 'Chapéus', icon: null },
  { id: 'frames', label: 'Molduras', icon: null },
  { id: 'pets', label: 'Mascotes', icon: null },
];

const freeCount = () =>
  Object.values(AVATAR_CATALOG).reduce((sum, items) => sum + items.filter(i => i.free).length, 0);

const premiumCount = () =>
  Object.values(AVATAR_CATALOG).reduce((sum, items) => sum + items.filter(i => i.free || i.premiumOnly).length, 0);

const AvatarShop = ({ gameState, onRefresh }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [category, setCategory] = useState('colors');
  const [owned, setOwned] = useState(new Set());
  const [equipped, setEquipped] = useState({});
  const [isPremium, setIsPremium] = useState(false);
  const [purchasing, setPurchasing] = useState(null);

  const load = useCallback(async () => {
    if (!user) return;
    const [purchasesRes, configRes, profileRes] = await Promise.all([
      supabase.from('shop_purchases').select('item_id').eq('user_id', user.id),
      supabase.from('avatar_configs').select('config').eq('user_id', user.id).maybeSingle(),
      supabase.from('student_profiles').select('is_premium').eq('user_id', user.id).maybeSingle(),
    ]);
    setOwned(new Set((purchasesRes.data || []).map(p => p.item_id)));
    setEquipped(configRes.data?.config || {});
    setIsPremium(!!profileRes.data?.is_premium);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const ownsItem = (item) => item.free || (item.premiumOnly && isPremium) || owned.has(`${category}_${item.id}`);

  const canAfford = (item) => {
    if (!item.cost) return true;
    const coins = gameState?.coins || 0;
    const diamonds = gameState?.diamonds || 0;
    return coins >= (item.cost.coins || 0) && diamonds >= (item.cost.diamonds || 0);
  };

  const buyOrEquip = async (item) => {
    if (!user) return;
    if (ownsItem(item)) {
      // Equipar: grava na configuração do avatar
      playReward();
      const next = { ...equipped, [category]: ownsItem(item) ? item.id : equipped[category] };
      setEquipped(next);
      const { error } = await supabase
        .from('avatar_configs')
        .upsert({ user_id: user.id, config: next }, { onConflict: 'user_id' });
      if (error) toast.error('Erro ao guardar o avatar');
      else toast.success(`${item.name} equipado!`);
      return;
    }
    // Comprar
    if (!canAfford(item)) { toast.error('Recursos insuficientes!'); return; }
    setPurchasing(item.id);
    try {
      const cost = item.cost || {};
      const itemId = `${category}_${item.id}`;
      const { error: purchaseError } = await supabase.from('shop_purchases').insert({
        item_id: itemId,
        quantity: 1,
        cost_coins: cost.coins || 0,
        cost_diamonds: cost.diamonds || 0,
      });
      if (purchaseError) throw purchaseError;
      const updates = {};
      if (cost.coins) updates.coins = (gameState?.coins || 0) - cost.coins;
      if (cost.diamonds) updates.diamonds = (gameState?.diamonds || 0) - cost.diamonds;
      if (Object.keys(updates).length > 0) {
        const { error: gsError } = await supabase.from('game_states').update(updates).eq('user_id', user.id);
        if (gsError) throw gsError;
      }
      playPurchase();
      toast.success(`${item.name} comprado! Já podes equipar.`);
      onRefresh?.();
      await load();
    } catch (e) {
      toast.error(e.message || 'Erro na compra');
    } finally {
      setPurchasing(null);
    }
  };

  const items = AVATAR_CATALOG[category] || [];
  const visibleItems = items.filter(i => !i.premiumOnly || isPremium);

  return (
    <div className="rounded-3xl shadow-xl overflow-hidden">
      <div className="bg-gradient-to-r from-purple-700 via-fuchsia-600 to-pink-600 p-5 text-white">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-3 rounded-2xl"><Shirt size={26} /></div>
            <div>
              <h3 className="text-xl font-bold" style={{ fontFamily: 'Cinzel, serif' }}>Loja de Avatar</h3>
              <p className="text-white/85 text-sm">
                {freeCount()} personalizações grátis
                {isPremium
                  ? ` · ${premiumCount()} disponíveis com o teu Premium 👑`
                  : ' · Premium desbloqueia mais itens exclusivos'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-white/15 px-3 py-2 rounded-xl font-bold text-sm">
              <Coins size={14} className="text-yellow-300" /> {gameState?.coins || 0}
            </div>
            <div className="flex items-center gap-1.5 bg-white/15 px-3 py-2 rounded-xl font-bold text-sm">
              <Diamond size={14} className="text-cyan-300" /> {gameState?.diamonds || 0}
            </div>
          </div>
        </div>
      </div>

      {/* Pré-visualização */}
      <div className="bg-white px-5 pt-5">
        <div className="flex items-center gap-4 bg-slate-50 rounded-2xl p-4">
          <div className={`relative w-20 h-20 rounded-full bg-gradient-to-br ${AVATAR_CATALOG.colors.find(c => c.id === (equipped.colors || 'blue'))?.preview || 'from-blue-400 to-blue-600'} flex items-center justify-center text-3xl ${equipped.frames && equipped.frames !== 'none' ? 'ring-4 ring-amber-400' : ''}`}>
            <span>🧑‍🎓</span>
            {equipped.hats && equipped.hats !== 'none' && (
              <span className="absolute -top-2 -right-2 text-xl">{AVATAR_CATALOG.hats.find(h => h.id === equipped.hats)?.preview}</span>
            )}
          </div>
          <div className="flex-1">
            <p className="font-bold text-slate-800 text-sm">O teu avatar</p>
            <p className="text-xs text-slate-500">
              {AVATAR_CATALOG.hats.find(h => h.id === equipped.hats)?.name || 'Sem chapéu'}
              {' · '}{AVATAR_CATALOG.pets.find(p => p.id === equipped.pets)?.name || 'Sem mascote'}
            </p>
            {equipped.pets && equipped.pets !== 'none' && (
              <p className="text-2xl mt-1">{AVATAR_CATALOG.pets.find(p => p.id === equipped.pets)?.preview}</p>
            )}
          </div>
          {isPremium && (
            <span className="flex items-center gap-1 text-amber-600 font-bold text-xs px-3 py-1.5 bg-amber-50 rounded-xl shrink-0">
              <Crown size={14} /> Premium
            </span>
          )}
        </div>
      </div>

      {/* Categorias */}
      <div className="bg-white px-5 pt-4 flex gap-2 flex-wrap">
        {CATEGORIES.map(cat => (
          <button
            key={cat.id}
            onClick={() => setCategory(cat.id)}
            className={`px-4 py-2 rounded-xl font-semibold text-sm transition ${
              category === cat.id ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Itens */}
      <div className="bg-white p-5 grid grid-cols-2 md:grid-cols-3 gap-3">
        {visibleItems.map(item => {
          const isOwned = ownsItem(item);
          const isEquipped = equipped[category] === item.id;
          return (
            <button
              key={item.id}
              onClick={() => buyOrEquip(item)}
              disabled={purchasing === item.id}
              className={`p-4 rounded-2xl border-2 text-left transition ${
                isEquipped ? 'border-purple-500 bg-purple-50'
                : isOwned ? 'border-emerald-300 bg-emerald-50 hover:border-emerald-400'
                : 'border-slate-200 bg-slate-50 hover:border-purple-300'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${item.preview?.startsWith('from') ? item.preview : 'from-slate-200 to-slate-300'} flex items-center justify-center text-lg`}>
                  {item.preview?.startsWith('from') ? '' : item.preview}
                </div>
                {isEquipped ? (
                  <span className="flex items-center gap-1 text-purple-600 font-bold text-xs"><Check size={12} /> Equipado</span>
                ) : isOwned ? (
                  <span className="text-emerald-600 font-bold text-xs">Tens</span>
                ) : item.cost ? (
                  <span className="flex items-center gap-1 text-slate-500 font-bold text-xs">
                    {item.cost.coins ? <><Coins size={12} className="text-amber-500" /> {item.cost.coins}</> : <><Diamond size={12} className="text-cyan-500" /> {item.cost.diamonds}</>}
                  </span>
                ) : (
                  <span className="text-slate-400 font-bold text-xs">Grátis</span>
                )}
              </div>
              <p className="font-bold text-slate-800 text-sm">{item.name}</p>
              {item.premiumOnly && !isPremium && (
                <p className="text-xs text-amber-600 flex items-center gap-1 mt-0.5"><Crown size={11} /> Premium</p>
              )}
            </button>
          );
        })}
      </div>

      {!isPremium && (
        <div className="bg-white px-5 pb-5">
          <div className="bg-gradient-to-r from-amber-50 to-yellow-50 border-2 border-amber-200 rounded-2xl p-4 flex items-center gap-3">
            <ShoppingBag className="text-amber-500 shrink-0" size={22} />
            <p className="text-xs text-slate-600 flex-1">
              Itens exclusivos como <strong>coroa real, dragão e arco-íris</strong> ficam grátis com o Premium — o pedido de subscrição é feito ao teu responsável.
            </p>
            <button onClick={() => navigate('/student/premium')} className="px-4 py-2 bg-gradient-to-r from-amber-400 to-orange-500 text-white font-bold rounded-xl text-xs hover:opacity-90 transition shrink-0">
              Saber mais
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AvatarShop;
