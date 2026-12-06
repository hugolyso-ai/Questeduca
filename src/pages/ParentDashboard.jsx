import React, { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { toast } from 'sonner'
import {
  Castle, LogOut, Plus, Users, CreditCard, TrendingUp, Trophy,
  Coins, Gem, BookOpen, Calendar, Star, Eye, Download, X,
  Check, AlertCircle, Crown, Heart, UserPlus, FileText, GraduationCap,
  School
} from 'lucide-react'
import ReportExport, { ExportReportButton } from '../components/ReportExport'
import DiagnosisPanel from '../components/DiagnosisPanel'
import ParentAuthorizations from '../components/ParentAuthorizations'
import ChildChatMonitor from '../components/ChildChatMonitor'
import ChildWeaknesses from '../components/ChildWeaknesses'
import FamilyPlayPanel from '../components/FamilyPlayPanel'
import AccessibilityPanel from '../components/AccessibilityPanel'
import { OnlineStatusIndicator } from '../components/OfflineComponents'
import PremiumRequestsPanel from '../components/PremiumRequestsPanel'
import { Pencil } from 'lucide-react'

const ParentDashboard = () => {
  const { user, profile, logout } = useAuth()
  const navigate = useNavigate()
  const [children, setChildren] = useState([])
  const [selectedChild, setSelectedChild] = useState(null)
  const [childGameData, setChildGameData] = useState({})
  const [loading, setLoading] = useState(true)
  const [showAddChild, setShowAddChild] = useState(false)
  const [showReport, setShowReport] = useState(false)
  const [subscription, setSubscription] = useState(null)
  const [newChild, setNewChild] = useState({ nickname: '', school_year: 1, school_id: '', class_name: '' })
  const [renameChild, setRenameChild] = useState(null)
  const [newNickname, setNewNickname] = useState('')
  const [editYearChild, setEditYearChild] = useState(null)
  const [newYear, setNewYear] = useState(1)
  const [editSchoolChild, setEditSchoolChild] = useState(null)
  const [schoolSearch, setSchoolSearch] = useState('')
  const [schoolOptions, setSchoolOptions] = useState([])

  const handleUpgrade = () => {
    navigate('/parent/plans')
  }

  // Ciclo do ano escolar: 1.º ciclo = anos 1–4, 2.º/3.º ciclos = anos 5–9
  const cycleForYear = (year) => (parseInt(year) <= 4 ? '1' : '2')

  const openSchoolEditor = (child) => {
    setEditSchoolChild(child)
    setSchoolSearch(child.school_name || '')
    setSchoolOptions([])
  }

  const searchSchools = async (query) => {
    if (!editSchoolChild || query.trim().length < 2) {
      setSchoolOptions([])
      return
    }
    try {
      const cycle = cycleForYear(editSchoolChild.school_year)
      // Só escolas que oferecem o ciclo do ano atual do filho
      const { data, error } = await supabase
        .from('schools')
        .select('school_id, name, district, municipality, cycles')
        .contains('cycles', [cycle])
        .ilike('name', `%${query.trim()}%`)
        .order('name')
        .limit(8)
      if (error) throw error
      setSchoolOptions(data || [])
    } catch {
      setSchoolOptions([])
    }
  }

  const saveChildSchool = async (school) => {
    try {
      const { error } = await supabase
        .from('student_profiles')
        .update({ school_id: school.school_id, school_name: school.name })
        .eq('user_id', editSchoolChild.user_id)
      if (error) throw error
      toast.success(`Escola de ${editSchoolChild.nickname} atualizada para ${school.name}. Fica guardada automaticamente na mudança de ano letivo.`)
      setEditSchoolChild(null)
      fetchChildren()
    } catch (err) {
      toast.error(err.message || 'Erro ao guardar escola')
    }
  }

  const fetchChildren = useCallback(async () => {
    if (!user?.id) return
    try {
      const { data, error } = await supabase.from('student_profiles').select('*').eq('parent_id', user.id)
      if (error) throw error
      setChildren(data || [])
      if (data && data.length > 0 && !selectedChild) {
        setSelectedChild(data[0])
      }
      const { data: subData } = await supabase
        .from('stripe_user_subscriptions')
        .select('subscription_status, current_period_end, cancel_at_period_end')
        .maybeSingle()
      const stripeActive = subData && ['active', 'trialing', 'past_due'].includes(subData.subscription_status)
      if (stripeActive) {
        setSubscription(subData)
      } else {
        // Fallback: subscrição manual (ex.: atribuída pelo admin)
        const { data: legacySub } = await supabase.from('subscriptions').select('*').eq('user_id', user.id).eq('status', 'active').maybeSingle()
        setSubscription(legacySub)
      }
    } catch (error) {
      toast.error('Erro ao carregar dados')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    fetchChildren()
  }, [fetchChildren])

  useEffect(() => {
    const fetchChildGame = async () => {
      if (!selectedChild) return
      const { data: gs } = await supabase.from('game_states').select('*').eq('user_id', selectedChild.user_id).single()
      const { data: quizzes } = await supabase.from('quiz_answers').select('*').eq('user_id', selectedChild.user_id).order('created_at', { ascending: false }).limit(10)
      setChildGameData({ gameState: gs, quizHistory: quizzes || [] })
    }
    fetchChildGame()
  }, [selectedChild])

  const handleAddChild = async (e) => {
    e.preventDefault()
    if (!newChild.nickname.trim()) {
      toast.error('Indique um nickname')
      return
    }
    try {
      const randomEmail = `child_${Date.now()}@questeduca.pt`
      const randomPassword = Math.random().toString(36).slice(2) + 'A1!'
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: randomEmail,
        password: randomPassword,
        options: { data: { name: newChild.nickname, role: 'student' } }
      })
      if (authError) throw authError

      const childId = authData.user.id
      await supabase.from('user_profiles').insert({
        id: childId,
        email: randomEmail,
        name: newChild.nickname,
        role: 'student',
      })
      await supabase.from('student_profiles').insert({
        user_id: childId,
        parent_id: user.id,
        nickname: newChild.nickname,
        school_year: parseInt(newChild.school_year),
        school_id: newChild.school_id || null,
        class_name: (newChild.class_name || '').trim() || null,
      })
      await supabase.from('game_states').insert({
        user_id: childId,
        coins: 100,
        diamonds: 10,
        xp: 0,
        level: 1,
        resources: { wood: 50, stone: 50, food: 50, gold: 20 },
        buildings: {
          town_hall: { x: 6, y: 6, level: 1, placed: true, producing: false },
          library: { x: 7, y: 7, level: 1, placed: true, producing: false },
        },
        roads: [],
        population: 0,
        max_population: 10,
        defense_power: 0,
        attack_power: 0,
        production_timers: {},
        quizzes_today: 0,
        last_quiz_date: new Date().toISOString().split('T')[0],
        current_streak: 0,
        longest_streak: 0,
        streak_claimed_today: false,
        city_name: 'Aldeia do ' + newChild.nickname,
      })

      toast.success(`${newChild.nickname} foi adicionado!`)
      setShowAddChild(false)
      setNewChild({ nickname: '', school_year: 1, school_id: '' })
      fetchChildren()
    } catch (error) {
      toast.error('Erro ao adicionar filho: ' + error.message)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[hsl(38,80%,93%)] to-[hsl(40,33%,96%)]">
        <div className="w-16 h-16 border-4 border-[hsl(35,92%,50%)] border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[hsl(40,33%,96%)]0 via-[hsl(40,33%,96%)] to-slate-50">
      <nav className="backdrop-blur-xl bg-white/80 border-b border-slate-200/50 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3">
              <img src="/logo.png" alt="QUESTEDUCA" className="h-10 w-auto flex-shrink-0 drop-shadow" />
              <span className="text-xl font-bold text-slate-900" style={{ fontFamily: 'Cinzel, serif' }}>QUESTEDUCA</span>
              <span className="text-sm text-slate-500 ml-2">Pai/Encarregado</span>
            </div>
            <div className="flex items-center gap-2 md:gap-4">
              <OnlineStatusIndicator />
              <button onClick={logout} className="p-2 hover:bg-red-50 text-red-500 rounded-xl transition"><LogOut size={20} /></button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Pedidos de Premium dos filhos */}
        <div className="mb-6">
          <PremiumRequestsPanel />
        </div>

        {/* Subscription banner */}
        {!subscription && (
          <div className="bg-gradient-to-r from-amber-400 to-orange-500 rounded-2xl p-6 text-white mb-6 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-lg mb-1">Conta Grátis</h3>
              <p className="text-white/90 text-sm">Premium: 6,99 €/mês ou 69,90 €/ano — desbloqueia tudo!</p>
            </div>
            <button onClick={handleUpgrade} className="px-6 py-3 bg-white text-orange-600 font-bold rounded-xl hover:bg-slate-50 transition">
              Upgrade
            </button>
          </div>
        )}

        <div className="mb-6">
          <ParentAuthorizations />
        </div>

        {/* Conversas dos filhos (monitorização parental) */}
        <div className="mb-6">
          <ChildChatMonitor children={children} />
        </div>

        {/* Jogar em família: mini-jogos + batalhas entre famílias */}
        <div className="mb-6">
          <FamilyPlayPanel children={children} />
        </div>

        {/* Relatório: onde o filho erra mais */}
        <div className="mb-6">
          <ChildWeaknesses children={children} />
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Children List */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-3xl shadow-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold" style={{ fontFamily: 'Cinzel, serif' }}>Os Meus Filhos</h2>
                <button onClick={() => setShowAddChild(true)} className="p-2 bg-[hsl(142,45%,88%)] text-[hsl(28,85%,40%)] rounded-xl hover:bg-green-200 transition"><Plus size={20} /></button>
              </div>
              {children.length === 0 ? (
                <div className="text-center py-12">
                  <Users className="mx-auto text-slate-300 mb-4" size={48} />
                  <p className="text-slate-500 mb-4">Ainda não adicionaste nenhum filho</p>
                  <button onClick={() => setShowAddChild(true)} className="px-6 py-3 bg-[hsl(35,92%,50%)] text-white font-bold rounded-xl hover:bg-[hsl(33,90%,45%)] transition flex items-center gap-2 mx-auto"><Plus size={20} /> Adicionar Filho</button>
                </div>
              ) : (
                <div className="space-y-3">
                  {children.map(child => (
                    <button onClick={() => setSelectedChild(child)} className={`w-full flex items-center gap-3 p-3 rounded-xl transition text-left ${selectedChild?.user_id === child.user_id ? 'bg-[hsl(38,80%,93%)] border-2 border-green-200' : 'hover:bg-slate-50'}`}>
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-green-400 to-[hsl(24,70%,42%)] flex items-center justify-center text-white font-bold text-lg">{child.nickname?.[0]?.toUpperCase() || '?'}</div>
                      <div className="flex-1">
                        <p className="font-bold text-slate-800">{child.nickname}</p>
                        <p className="text-sm text-slate-500">{child.school_year ? `${child.school_year}º Ano` : 'Ano não definido'}{child.birth_date ? ` · ${new Date().getFullYear() - new Date(child.birth_date).getFullYear()} anos` : ''}</p>
                      </div>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => { e.stopPropagation(); openSchoolEditor(child) }}
                        className="p-2 text-slate-400 hover:text-[hsl(28,85%,40%)] hover:bg-[hsl(38,80%,93%)] rounded-lg transition"
                        title="Alterar escola"
                      >
                        <School size={16} />
                      </span>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => { e.stopPropagation(); setEditYearChild(child); setNewYear(parseInt(child.school_year) || 1) }}
                        className="p-2 text-slate-400 hover:text-[hsl(28,85%,40%)] hover:bg-[hsl(38,80%,93%)] rounded-lg transition"
                        title="Alterar ano escolar"
                      >
                        <GraduationCap size={16} />
                      </span>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => { e.stopPropagation(); setRenameChild(child); setNewNickname(child.nickname || '') }}
                        className="p-2 text-slate-400 hover:text-[hsl(28,85%,40%)] hover:bg-[hsl(38,80%,93%)] rounded-lg transition"
                        title="Alterar nickname"
                      >
                        <Pencil size={16} />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Child Detail */}
          <div className="lg:col-span-2">
            {selectedChild ? (
              <div className="space-y-6">
                <div className="bg-white rounded-3xl shadow-lg p-6">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-full bg-gradient-to-br from-green-400 to-[hsl(24,70%,42%)] flex items-center justify-center text-white font-bold text-2xl">{selectedChild.nickname?.[0]?.toUpperCase()}</div>
                      <div>
                        <h2 className="text-2xl font-bold" style={{ fontFamily: 'Cinzel, serif' }}>{selectedChild.nickname}</h2>
                        <p className="text-slate-500">{selectedChild.school_year}º Ano</p>
                      </div>
                    </div>
                    <button onClick={() => setShowReport(true)} className="flex items-center gap-2 px-4 py-2 bg-[hsl(35,92%,50%)] text-white font-semibold rounded-xl hover:bg-[hsl(24,70%,42%)] transition"><FileText size={18} /> Relatório</button>
                  </div>

                  {childGameData.gameState && (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                      <div className="bg-amber-50 rounded-xl p-4 text-center"><Coins className="mx-auto text-amber-500 mb-2" size={24} /><p className="text-2xl font-bold text-amber-700">{childGameData.gameState.coins}</p><p className="text-xs text-slate-500">Qu€sts</p></div>
                      <div className="bg-cyan-50 rounded-xl p-4 text-center"><Gem className="mx-auto text-cyan-500 mb-2" size={24} /><p className="text-2xl font-bold text-cyan-700">{childGameData.gameState.diamonds}</p><p className="text-xs text-slate-500">Diamantes</p></div>
                      <div className="bg-[hsl(38,80%,93%)] rounded-xl p-4 text-center"><TrendingUp className="mx-auto text-[hsl(35,92%,45%)] mb-2" size={24} /><p className="text-2xl font-bold text-green-700">{childGameData.gameState.xp}</p><p className="text-xs text-slate-500">XP Total</p></div>
                      <div className="bg-purple-50 rounded-xl p-4 text-center"><Trophy className="mx-auto text-purple-500 mb-2" size={24} /><p className="text-2xl font-bold text-purple-700">{childGameData.gameState.current_streak}</p><p className="text-xs text-slate-500">Dias Seguidos</p></div>
                    </div>
                  )}

                  {/* Learning Diagnosis */}
                  <DiagnosisPanel userId={selectedChild.user_id} />

                  {/* Acessibilidades do filho */}
                  <AccessibilityPanel embedded />

                  {/* Quiz History */}
                  <div>
                    <h3 className="font-bold text-lg mb-3" style={{ fontFamily: 'Cinzel, serif' }}>Histórico de Quizzes</h3>
                    {childGameData.quizHistory && childGameData.quizHistory.length > 0 ? (
                      <div className="space-y-2">
                        {childGameData.quizHistory.map((quiz, idx) => (
                          <div key={idx} className="flex items-center justify-between bg-slate-50 rounded-xl p-3">
                            <div className="flex items-center gap-3">
                              <BookOpen className="text-[hsl(35,92%,45%)]" size={20} />
                              <div>
                                <p className="font-semibold text-slate-700">{quiz.subject}</p>
                                <p className="text-xs text-slate-400">{new Date(quiz.created_at).toLocaleDateString('pt-PT')}</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="font-bold text-slate-700">{quiz.correct_answers}/{quiz.total_questions}</p>
                              <p className="text-xs text-[hsl(28,85%,40%)]">{Math.round((quiz.correct_answers / quiz.total_questions) * 100)}% acerto</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-400 text-center py-4">Sem quizzes completados ainda</p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-3xl shadow-lg p-12 text-center">
                <Castle className="mx-auto text-slate-300 mb-4" size={64} />
                <p className="text-slate-500">Seleciona um filho para ver o progresso</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add Child Modal */}
      {showAddChild && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowAddChild(false)}>
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold" style={{ fontFamily: 'Cinzel, serif' }}>Adicionar Filho</h2>
              <button onClick={() => setShowAddChild(false)} className="p-2 hover:bg-slate-100 rounded-xl"><X size={20} /></button>
            </div>
            <form onSubmit={handleAddChild} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Nickname</label>
                <input type="text" value={newChild.nickname} onChange={e => setNewChild({ ...newChild, nickname: e.target.value })} required className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-[hsl(35,92%,50%)] focus:ring-4 focus:ring-[hsl(35,92%,50%)]/20 transition" placeholder="Ex: João" />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Ano Escolar</label>
                <select value={newChild.school_year} onChange={e => setNewChild({ ...newChild, school_year: e.target.value })} className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-[hsl(35,92%,50%)] focus:ring-4 focus:ring-[hsl(35,92%,50%)]/20 transition">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(y => <option key={y} value={y}>{y}º Ano</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Turma (obrigatória)</label>
                <input type="text" value={newChild.class_name} onChange={e => setNewChild({ ...newChild, class_name: e.target.value.toUpperCase() })} required className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-[hsl(35,92%,50%)] focus:ring-4 focus:ring-[hsl(35,92%,50%)]/20 transition" placeholder="Ex: 5ºA" />
              </div>
              <button type="submit" className="w-full py-4 bg-[hsl(35,92%,50%)] text-white font-bold rounded-xl hover:bg-[hsl(33,90%,45%)] transition">Adicionar</button>
            </form>
          </div>
        </div>
      )}

      {/* Edit School Year Modal */}
      {editYearChild && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setEditYearChild(null)}>
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl p-6" onClick={e => e.stopPropagation()}>
            <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: 'Cinzel, serif' }}>Alterar Ano Escolar</h2>
            <p className="text-sm text-slate-500 mb-4">
              O ano é calculado automaticamente a partir da data de nascimento. Se alterar aqui, passa a ser fixo (deixa de ser atualizado automaticamente no início do ano letivo).
            </p>
            <form onSubmit={async (e) => {
              e.preventDefault()
              try {
                const { error } = await supabase
                  .from('student_profiles')
                  .update({ school_year: String(newYear), school_year_manual: true })
                  .eq('user_id', editYearChild.user_id)
                if (error) throw error
                toast.success(`Ano escolar de ${editYearChild.nickname} atualizado para ${newYear}º ano.`)
                setEditYearChild(null)
                fetchChildren()
              } catch (err) {
                toast.error(err.message || 'Erro ao alterar ano escolar')
              }
            }} className="space-y-4">
              <select
                value={newYear}
                onChange={e => setNewYear(parseInt(e.target.value))}
                className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-[hsl(35,92%,50%)] focus:ring-4 focus:ring-[hsl(35,92%,50%)]/20 transition"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(y => <option key={y} value={y}>{y}º Ano</option>)}
              </select>
              <button type="submit" className="w-full py-4 bg-[hsl(35,92%,50%)] text-white font-bold rounded-xl hover:bg-[hsl(33,90%,45%)] transition">Guardar</button>
            </form>
          </div>
        </div>
      )}

      {/* Rename Nickname Modal */}
      {renameChild && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setRenameChild(null)}>
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl p-6" onClick={e => e.stopPropagation()}>
            <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: 'Cinzel, serif' }}>Alterar Nickname</h2>
            <p className="text-sm text-slate-500 mb-4">
              O novo nickname atualiza automaticamente a listagem de professores e associações de pais onde {renameChild.nickname} já estiver inscrito.
            </p>
            <form onSubmit={async (e) => {
              e.preventDefault()
              try {
                const { data, error } = await supabase.rpc('set_child_nickname', {
                  p_student_user_id: renameChild.user_id,
                  p_new_nickname: newNickname.trim(),
                })
                if (error) throw error
                toast.success(`Nickname alterado para "${data}"!`)
                setRenameChild(null)
                fetchChildren()
              } catch (err) {
                toast.error(err.message || 'Erro ao alterar nickname')
              }
            }} className="space-y-4">
              <input
                type="text"
                value={newNickname}
                onChange={e => setNewNickname(e.target.value.replace(/\s/g, ''))}
                required
                className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-[hsl(35,92%,50%)] focus:ring-4 focus:ring-[hsl(35,92%,50%)]/20 transition"
                placeholder="Novo nickname (sem espaços)"
              />
              <button type="submit" className="w-full py-4 bg-[hsl(35,92%,50%)] text-white font-bold rounded-xl hover:bg-[hsl(33,90%,45%)] transition">Guardar</button>
            </form>
          </div>
        </div>
      )}

      {/* Edit School Modal */}
      {editSchoolChild && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setEditSchoolChild(null)}>
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl p-6" onClick={e => e.stopPropagation()}>
            <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: 'Cinzel, serif' }}>Alterar Escola</h2>
            <p className="text-sm text-slate-500 mb-4">
              Escolas para o {editSchoolChild.school_year}º ano ({cycleForYear(editSchoolChild.school_year) === '1' ? '1.º' : '2.º/3.º'} ciclo). A escola mantém-se automaticamente na mudança de ano letivo, salvo se o novo ciclo não existir na escola.
            </p>
            <input
              type="text"
              value={schoolSearch}
              onChange={(e) => { setSchoolSearch(e.target.value); searchSchools(e.target.value) }}
              placeholder="Escreve o nome da escola..."
              className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-[hsl(35,92%,50%)] focus:ring-4 focus:ring-[hsl(35,92%,50%)]/20 transition"
            />
            {schoolOptions.length > 0 && (
              <div className="mt-3 bg-white border-2 border-slate-200 rounded-xl overflow-hidden max-h-56 overflow-y-auto shadow-lg">
                {schoolOptions.map(s => (
                  <button
                    key={s.school_id}
                    onClick={() => saveChildSchool(s)}
                    className="w-full text-left px-4 py-2.5 hover:bg-emerald-50 transition flex items-center justify-between"
                  >
                    <div>
                      <p className="font-semibold text-slate-800 text-sm">{s.name}</p>
                      <p className="text-xs text-slate-500">{s.municipality || s.district}</p>
                    </div>
                    <Check size={16} className="text-emerald-600" />
                  </button>
                ))}
              </div>
            )}
            {schoolSearch.trim().length >= 2 && schoolOptions.length === 0 && (
              <p className="text-xs text-slate-400 mt-3">Nenhuma escola encontrada para este ciclo — tenta outro nome.</p>
            )}
            <button onClick={() => setEditSchoolChild(null)} className="w-full mt-4 py-3 bg-slate-100 rounded-xl font-semibold text-slate-600">Fechar</button>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {showReport && selectedChild && (
        <ReportExport isOpen={showReport} onClose={() => setShowReport(false)} studentData={{ ...selectedChild, ...childGameData.gameState, user_id: selectedChild.user_id }} />
      )}
    </div>
  )
}

export default ParentDashboard
