import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const emptyValue = { district: '', municipality: '', locality: '', school_id: '', school_name: '' }

const SchoolPicker = ({ value = emptyValue, onChange, label = 'Escola', showLocality = true }) => {
  const [districts, setDistricts] = useState([])
  const [municipalities, setMunicipalities] = useState([])
  const [localities, setLocalities] = useState([])
  const [schools, setSchools] = useState([])
  const [loadingDistricts, setLoadingDistricts] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let cancelled = false
    const loadDistricts = async () => {
      setLoadingDistricts(true)
      setErrorMessage('')
      const { data, error } = await supabase.from('districts').select('district_id, name').order('name')
      if (cancelled) return
      if (!error && data?.length) {
        setDistricts(data)
        setLoadingDistricts(false)
        return
      }

      const { data: schoolData, error: schoolError } = await supabase.from('schools').select('district').order('district')
      if (cancelled) return
      const names = [...new Set((schoolData || []).map(school => school.district).filter(Boolean))]
      setDistricts(names.map((name, index) => ({ district_id: `${index}-${name}`, name })))
      setLoadingDistricts(false)
      if (schoolError || (!data?.length && !names.length)) setErrorMessage('Não foi possível carregar os distritos. Tente novamente.')
    }
    loadDistricts()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!value.district) {
      setMunicipalities([])
      return
    }
    let cancelled = false
    const load = async () => {
      const { data, error } = await supabase
        .from('schools')
        .select('municipality')
        .eq('district', value.district)
        .order('municipality')
      if (cancelled) return
      setMunicipalities([...new Set((data || []).map(school => school.municipality).filter(Boolean))])
      if (error) setErrorMessage('Não foi possível carregar os concelhos deste distrito.')
    }
    load()
    return () => { cancelled = true }
  }, [value.district])

  useEffect(() => {
    if (!value.district || !value.municipality) {
      setLocalities([])
      return
    }
    let cancelled = false
    const load = async () => {
      const { data, error } = await supabase
        .from('schools')
        .select('locality')
        .eq('district', value.district)
        .eq('municipality', value.municipality)
        .order('locality')
      if (cancelled) return
      setLocalities([...new Set((data || []).map(school => school.locality).filter(Boolean))])
      if (error) setErrorMessage('Não foi possível carregar as localidades deste concelho.')
    }
    load()
    return () => { cancelled = true }
  }, [value.district, value.municipality])

  useEffect(() => {
    if (!value.district || !value.municipality) {
      setSchools([])
      return
    }
    let cancelled = false
    const load = async () => {
      let query = supabase
        .from('schools')
        .select('school_id, name, locality')
        .eq('district', value.district)
        .eq('municipality', value.municipality)
      if (showLocality && value.locality) query = query.eq('locality', value.locality)
      const { data, error } = await query.order('name')
      if (cancelled) return
      setSchools(data || [])
      if (error) setErrorMessage('Não foi possível carregar as escolas.')
    }
    load()
    return () => { cancelled = true }
  }, [value.district, value.municipality, value.locality, showLocality])

  const update = (patch) => onChange({ ...value, ...patch })
  const selectCls = 'w-full px-4 py-3 bg-[hsl(36,33%,93%)] border-2 border-[hsl(35,25%,85%)] rounded-xl focus:border-[hsl(35,92%,50%)] focus:ring-4 focus:ring-[hsl(35,92%,50%)]/20 transition-all disabled:opacity-50'

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-1">Distrito</label>
          <select
            value={value.district}
            onChange={event => update({ district: event.target.value, municipality: '', locality: '', school_id: '', school_name: '' })}
            required
            disabled={loadingDistricts}
            className={selectCls}
          >
            <option value="">{loadingDistricts ? 'A carregar...' : 'Selecionar...'}</option>
            {districts.map(district => <option key={district.district_id} value={district.name}>{district.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-1">Concelho</label>
          <select
            value={value.municipality}
            onChange={event => update({ municipality: event.target.value, locality: '', school_id: '', school_name: '' })}
            required
            disabled={!value.district}
            className={selectCls}
          >
            <option value="">Selecionar...</option>
            {municipalities.map(municipality => <option key={municipality} value={municipality}>{municipality}</option>)}
          </select>
        </div>
      </div>

      {showLocality && (
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-1">Localidade (opcional)</label>
          <select
            value={value.locality}
            onChange={event => update({ locality: event.target.value, school_id: '', school_name: '' })}
            disabled={!value.municipality}
            className={selectCls}
          >
            <option value="">Todas as localidades</option>
            {localities.map(locality => <option key={locality} value={locality}>{locality}</option>)}
          </select>
        </div>
      )}

      <div>
        <label className="block text-sm font-bold text-slate-700 mb-1">{label}</label>
        <select
          value={value.school_id}
          onChange={event => {
            const school = schools.find(item => item.school_id === event.target.value)
            update(school ? { school_id: school.school_id, school_name: school.name } : { school_id: '', school_name: '' })
          }}
          required
          disabled={!value.municipality}
          className={selectCls}
        >
          <option value="">Selecionar...</option>
          {schools.map(school => <option key={school.school_id} value={school.school_id}>{school.name}</option>)}
        </select>
      </div>

      {errorMessage && <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">{errorMessage}</p>}
    </div>
  )
}

export default SchoolPicker
