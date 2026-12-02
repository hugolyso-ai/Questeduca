import React, { useEffect, useState } from 'react'
import { Plus, Save, School, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { toast } from 'sonner'
import SchoolPicker from './SchoolPicker'

const emptyDraft = { district: '', municipality: '', locality: '', school_id: '', school_name: '' }

const TeacherProfilePanel = () => {
  const { user } = useAuth()
  const [teacherProfile, setTeacherProfile] = useState(null)
  const [schools, setSchools] = useState([])
  const [schoolDraft, setSchoolDraft] = useState(emptyDraft)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const load = async () => {
      if (!user) return
      const { data, error } = await supabase.from('teacher_profiles').select('*').eq('user_id', user.id).maybeSingle()
      if (error) {
        toast.error('Não foi possível carregar o perfil do professor.')
      } else {
        const legacySchool = data?.school_id
          ? [{ school_id: data.school_id, school_name: data.school_name, district: '', municipality: '', locality: '' }]
          : []
        setTeacherProfile(data)
        setSchools(Array.isArray(data?.schools) && data.schools.length ? data.schools : legacySchool)
      }
      setLoading(false)
    }
    load()
  }, [user])

  const addSchool = () => {
    if (!schoolDraft.school_id) {
      toast.error('Escolha o distrito, concelho e escola.')
      return
    }
    if (schools.some(school => school.school_id === schoolDraft.school_id)) {
      toast.error('Essa escola já está associada ao perfil.')
      return
    }
    setSchools(current => [...current, { ...schoolDraft }])
    setSchoolDraft(emptyDraft)
  }

  const removeSchool = (schoolId) => setSchools(current => current.filter(school => school.school_id !== schoolId))

  const save = async () => {
    if (!user || schools.length === 0) {
      toast.error('Adicione pelo menos uma escola.')
      return
    }
    setSaving(true)
    const firstSchool = schools[0]
    const { error } = await supabase
      .from('teacher_profiles')
      .update({ schools, school_id: firstSchool.school_id, school_name: firstSchool.school_name })
      .eq('user_id', user.id)
    setSaving(false)
    if (error) {
      toast.error('Não foi possível guardar as escolas.')
      return
    }
    setTeacherProfile(current => ({ ...current, schools, school_id: firstSchool.school_id, school_name: firstSchool.school_name }))
    toast.success('Escolas atualizadas.')
  }

  if (loading) return <div className="bg-white rounded-3xl p-6 text-slate-500">A carregar o perfil...</div>

  return (
    <div className="bg-white rounded-3xl shadow-xl overflow-hidden">
      <div className="bg-gradient-to-r from-indigo-600 to-[hsl(24,70%,42%)] p-6 text-white">
        <div className="flex items-center gap-3">
          <School size={28} />
          <div>
            <h2 className="text-2xl font-bold" style={{ fontFamily: 'Cinzel, serif' }}>Escolas onde lecionas</h2>
            <p className="text-white/80 text-sm">Podes adicionar ou remover escolas a qualquer momento.</p>
          </div>
        </div>
      </div>
      <div className="p-6 space-y-4">
        <div className="p-4 bg-slate-50 rounded-xl border-2 border-dashed border-slate-200">
          <SchoolPicker value={schoolDraft} onChange={setSchoolDraft} showLocality />
          <button type="button" onClick={addSchool} className="mt-3 w-full py-2.5 bg-emerald-100 text-emerald-800 font-bold rounded-xl hover:bg-emerald-200 transition flex items-center justify-center gap-2">
            <Plus size={16} /> Adicionar escola
          </button>
        </div>
        <div className="space-y-2">
          {schools.map(school => (
            <div key={school.school_id} className="flex items-center justify-between bg-slate-50 rounded-xl p-3 border border-slate-200">
              <div>
                <p className="font-semibold text-slate-800 text-sm">{school.school_name}</p>
                <p className="text-xs text-slate-500">{[school.locality, school.municipality, school.district].filter(Boolean).join(', ')}</p>
              </div>
              <button type="button" onClick={() => removeSchool(school.school_id)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition" aria-label={`Remover ${school.school_name}`}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          {schools.length === 0 && <p className="text-sm text-slate-500">Ainda não tens escolas associadas.</p>}
        </div>
        <button type="button" onClick={save} disabled={saving || !teacherProfile} className="w-full py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition disabled:opacity-50 flex items-center justify-center gap-2">
          <Save size={18} /> {saving ? 'A guardar...' : 'Guardar escolas'}
        </button>
      </div>
    </div>
  )
}

export default TeacherProfilePanel
