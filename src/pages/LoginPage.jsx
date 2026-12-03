import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Swords, Mail, Lock, AlertCircle, KeyRound } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../lib/supabase'

const LoginPage = () => {
  const navigate = useNavigate()
  const { login, fetchProfile } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showReset, setShowReset] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [resetSent, setResetSent] = useState(false)

  const handlePasswordReset = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
      redirectTo: `${window.location.origin}/#/reset-password`,
    })
    setLoading(false)
    if (error) {
      setError(error.message)
      return
    }
    setResetSent(true)
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const result = await login(email, password)
      let prof = await fetchProfile(result.user.id)

      if (result.mustChangePassword) {
        toast.info('Por favor altere a sua password')
        navigate('/login')
        return
      }

      if (!prof) {
        // Perfil ainda não criado/visível — tenta uma vez mais antes de desistir
        await new Promise(r => setTimeout(r, 800))
        prof = await fetchProfile(result.user.id)
      }

      toast.success('Login bem-sucedido!')
      if (!prof) {
        setError('Não foi possível carregar o seu perfil. Tente novamente dentro de momentos.')
        return
      }
      if (prof.approval_status === 'pending' || prof.approval_status === 'rejected' || prof.is_active === false) {
        navigate('/pending-approval')
        return
      }
      if (prof.role === 'pending_role') {
        navigate('/role-choice')
        return
      }
      const dashboardByRole = {
        student: '/student/dashboard',
        parent: '/parent/dashboard',
        association: '/association/dashboard',
        admin: '/admin',
        teacher: '/teacher/dashboard',
      }
      navigate(dashboardByRole[prof.role] || '/')
    } catch (err) {
      setError(err.message || 'Erro ao fazer login')
      toast.error('Credenciais inválidas')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[hsl(40,33%,96%)] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-3 mb-4">
            <img src="/logo.png" alt="QUESTEDUCA" className="h-16 w-auto drop-shadow-md" />
            <span className="text-3xl font-bold text-[hsl(24,10%,18%)] tracking-wide" style={{ fontFamily: 'Cinzel, serif' }}>
              QUESTEDUCA
            </span>
          </Link>
          <p className="text-slate-600 mt-2" style={{ fontFamily: 'Nunito, sans-serif' }}>
            Bem-vindo de volta!
          </p>
        </div>

        <div className="parchment rounded-3xl shadow-xl p-8">
          <h2 className="text-2xl font-bold text-[hsl(24,10%,18%)] mb-6" style={{ fontFamily: 'Cinzel, serif' }}>
            Entrar
          </h2>

          {error && (
            <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 mb-6 flex items-start gap-3">
              <AlertCircle className="text-red-600 flex-shrink-0 mt-0.5" size={20} />
              <p className="text-red-800 text-sm" style={{ fontFamily: 'Nunito, sans-serif' }}>{error}</p>
            </div>
          )}

          {showReset ? (
            resetSent ? (
              <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4 mb-6 text-sm text-green-800" style={{ fontFamily: 'Nunito, sans-serif' }}>
                Enviámos um link de recuperação para <strong>{resetEmail}</strong>. Verifica a caixa de entrada (e o spam) e segue as instruções para definir uma nova password.
              </div>
            ) : (
              <form onSubmit={handlePasswordReset} className="space-y-5 mb-6">
                <p className="text-sm text-slate-600" style={{ fontFamily: 'Nunito, sans-serif' }}>
                  Indica o teu email e enviamos-te um link para criares uma nova password.
                </p>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2" style={{ fontFamily: 'Nunito, sans-serif' }}>Email</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      required
                      className="w-full pl-12 pr-4 py-3 bg-[hsl(36,33%,93%)] border-2 border-[hsl(35,25%,85%)] rounded-xl focus:border-[hsl(35,92%,50%)] focus:ring-4 focus:ring-[hsl(35,92%,50%)]/20 transition-all"
                      style={{ fontFamily: 'Nunito, sans-serif' }}
                      placeholder="seu@email.com"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full px-8 py-3 rounded-xl font-bold text-white btn-gold hover:-translate-y-0.5 transition-all disabled:opacity-50"
                  style={{ fontFamily: 'Nunito, sans-serif' }}
                >
                  {loading ? 'A enviar...' : 'Enviar link de recuperação'}
                </button>
              </form>
            )
          ) : (
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2" style={{ fontFamily: 'Nunito, sans-serif' }}>
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full pl-12 pr-4 py-3 bg-[hsl(36,33%,93%)] border-2 border-[hsl(35,25%,85%)] rounded-xl focus:border-[hsl(35,92%,50%)] focus:ring-4 focus:ring-[hsl(35,92%,50%)]/20 transition-all"
                  style={{ fontFamily: 'Nunito, sans-serif' }}
                  placeholder="seu@email.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2" style={{ fontFamily: 'Nunito, sans-serif' }}>
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full pl-12 pr-4 py-3 bg-[hsl(36,33%,93%)] border-2 border-[hsl(35,25%,85%)] rounded-xl focus:border-[hsl(35,92%,50%)] focus:ring-4 focus:ring-[hsl(35,92%,50%)]/20 transition-all"
                  style={{ fontFamily: 'Nunito, sans-serif' }}
                  placeholder="••••••••"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => { setShowReset(true); setResetEmail(email); setResetSent(false); setError('') }}
                className="text-sm font-bold text-[hsl(28,85%,40%)] hover:text-[hsl(28,85%,32%)] flex items-center gap-1"
                style={{ fontFamily: 'Nunito, sans-serif' }}
              >
                <KeyRound size={14} /> Esqueci-me da password
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full px-8 py-4 rounded-xl font-bold text-white text-lg btn-gold hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ fontFamily: 'Nunito, sans-serif' }}
            >
              {loading ? 'A entrar...' : 'Entrar'}
            </button>
          </form>
          )}

          {showReset && (
            <p className="text-center mt-4">
              <button
                onClick={() => { setShowReset(false); setError(''); setResetSent(false) }}
                className="text-sm font-bold text-slate-500 hover:text-slate-700"
                style={{ fontFamily: 'Nunito, sans-serif' }}
              >
                Voltar ao início de sessão
              </button>
            </p>
          )}

          <p className="text-center mt-6 text-slate-600" style={{ fontFamily: 'Nunito, sans-serif' }}>
            Não tens conta?{' '}
            <Link to="/register" className="text-[hsl(28,85%,40%)] font-bold hover:text-[hsl(28,85%,32%)]">
              Registar
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

export default LoginPage
