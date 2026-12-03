import React, { useState, useEffect, useCallback } from 'react';
import { GraduationCap, UserPlus, BookPlus, Trash2, Users, BookOpen, FileText, Search, CalendarPlus, Eye, ClipboardList, Send, Flag } from 'lucide-react';
import AccessibilityPanel from './AccessibilityPanel';
import TeacherTestsPanel from './tests/TeacherTestsPanel';
import TeacherAutoQuiz from './tests/TeacherAutoQuiz';
import TeacherProfilePanel from './TeacherProfilePanel';
import ClassChallengesPanel from './ClassChallengesPanel';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { toast } from 'sonner';

const SUBJECTS = ['Matemática', 'Português', 'Estudo do Meio', 'História', 'Geografia', 'Ciências', 'Inglês', 'Educação Física', 'Educação Musical', 'Educação Visual'];

const TeacherDashboardContent = () => {
  const { user, profile } = useAuth();
  const [teacherProfile, setTeacherProfile] = useState(null);
  const [myStudents, setMyStudents] = useState([]);
  const [myBooks, setMyBooks] = useState([]);
  const [addNickname, setAddNickname] = useState('');
  const [addSubject, setAddSubject] = useState(SUBJECTS[0]);
  const [bookForm, setBookForm] = useState({ title: '', author: '', subject: SUBJECTS[0], book_type: 'digital', file_url: '', notes: '', target_nickname: '' });
  const [tab, setTab] = useState('students');
  const [loading, setLoading] = useState(false);
  const [assignForm, setAssignForm] = useState({ kind: 'quiz', title: '', description: '', target_class: '', target_nickname: '' });
  const [myAssignments, setMyAssignments] = useState([]);

  const fetchAll = useCallback(async () => {
    if (!user) return;
    try {
      const { data: tp } = await supabase.from('teacher_profiles').select('*').eq('user_id', user.id).maybeSingle();
      setTeacherProfile(tp);

      const { data: links } = await supabase
        .from('teacher_students')
        .select('id, student_id, subject, student_profiles!teacher_students_student_id_fkey(nickname, school_year, user_id, class_name)')
        .eq('teacher_id', user.id);
      setMyStudents(links || []);

      const { data: books } = await supabase
        .from('library_books')
        .select('*, book_reads(count)')
        .eq('teacher_id', user.id)
        .order('created_at', { ascending: false });
      setMyBooks(books || []);

      const { data: assigns } = await supabase
        .from('teacher_assignments')
        .select('*')
        .eq('teacher_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);
      setMyAssignments(assigns || []);
    } catch (e) { /* ignore */ }
  }, [user]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const addStudent = async (e) => {
    e.preventDefault();
    if (!addNickname.trim()) return;
    setLoading(true);
    try {
      const { data: student, error } = await supabase.rpc('find_student_by_nickname', { p_nickname: addNickname.trim() });
      if (error) throw error;
      const match = Array.isArray(student) ? student[0] : student;
      if (!match) {
        toast.error(`Nenhum aluno com o nickname "${addNickname.trim()}". Verifica com o aluno.`);
        return;
      }
      const { error: linkErr } = await supabase.from('teacher_students').insert({
        teacher_id: user.id,
        student_id: match.user_id,
        subject: addSubject,
      });
      if (linkErr) {
        toast.error(linkErr.code === '23505' ? 'Esse aluno já está na tua lista.' : 'Erro ao adicionar aluno.');
        return;
      }
      await supabase.from('notifications').insert({
        user_id: student.user_id,
        type: 'teacher',
        title: 'Novo Professor',
        message: `${profile?.name || 'O teu professor'} adicionou-te à disciplina de ${addSubject}!`,
      });
      toast.success('Aluno adicionado!');
      setAddNickname('');
      fetchAll();
    } catch {
      toast.error('Erro ao adicionar aluno.');
    } finally {
      setLoading(false);
    }
  };

  const removeStudent = async (linkId) => {
    await supabase.from('teacher_students').delete().eq('id', linkId);
    toast.success('Aluno removido da tua lista.');
    fetchAll();
  };

  const addBook = async (e) => {
    e.preventDefault();
    if (!bookForm.title.trim()) {
      toast.error('Indica o nome do livro.');
      return;
    }
    setLoading(true);
    try {
      let targetUserId = null;
      if (bookForm.target_nickname.trim()) {
        const { data: student, error } = await supabase.rpc('find_student_by_nickname', { p_nickname: bookForm.target_nickname.trim() });
        if (error) throw error;
        const match = Array.isArray(student) ? student[0] : student;
        if (!match) {
          toast.error(`Nenhum aluno com o nickname "${bookForm.target_nickname.trim()}". Deixa vazio para toda a turma.`);
          return;
        }
        targetUserId = match.user_id;
      }

      const { data: book, error } = await supabase.from('library_books').insert({
        teacher_id: user.id,
        title: bookForm.title.trim(),
        author: bookForm.author.trim() || null,
        subject: bookForm.subject,
        book_type: bookForm.book_type,
        file_url: bookForm.book_type === 'digital' ? (bookForm.file_url.trim() || null) : null,
        notes: bookForm.notes.trim() || null,
        target_user_id: targetUserId,
      }).select().single();
      if (error) throw error;

      // Notificar alunos no jogo + pais (via tabela notifications de cada um)
      const targets = targetUserId
        ? [{ user_id: targetUserId }]
        : (await supabase.from('teacher_students').select('student_id').eq('teacher_id', user.id)).data || [];
      const notifs = targets.map(t => ({
        user_id: t.student_id || t.user_id,
        type: 'library',
        title: 'Novo Livro na Biblioteca!',
        message: `${bookForm.title} (${bookForm.subject}) — sugerido por ${profile?.name || 'o teu professor'}.${bookForm.notes ? ` Nota: ${bookForm.notes}` : ''}`,
      }));
      if (notifs.length > 0) await supabase.from('notifications').insert(notifs);

      // Notificar pais por email (tabela email_queue processada pelo sistema)
      const parentEmails = [];
      for (const t of targets) {
        const uid = t.student_id || t.user_id;
        const { data: sp } = await supabase.from('student_profiles').select('parent_id, user_id').eq('user_id', uid).maybeSingle();
        if (sp) {
          const { data: pp } = await supabase.from('user_profiles').select('email').eq('id', sp.parent_id).maybeSingle();
          if (pp?.email) parentEmails.push(pp.email);
        }
      }
      const uniqueEmails = [...new Set(parentEmails)];
      if (uniqueEmails.length > 0) {
        await supabase.from('email_queue').insert(uniqueEmails.map(email => ({
          to_email: email,
          subject: `Novo livro sugerido: ${bookForm.title}`,
          body: `O professor ${profile?.name || ''} sugeriu o livro "${bookForm.title}" (${bookForm.subject}) para o seu filho.${bookForm.notes ? `\n\nObservações: ${bookForm.notes}` : ''}\n\nO download está disponível apenas dentro da app QUESTEDUCA.`,
        })));
      }

      toast.success('Livro adicionado! Alunos e pais foram notificados.');
      setBookForm({ title: '', author: '', subject: SUBJECTS[0], book_type: 'digital', file_url: '', notes: '', target_nickname: '' });
      fetchAll();
    } catch {
      toast.error('Erro ao adicionar livro.');
    } finally {
      setLoading(false);
    }
  };

  const removeBook = async (id) => {
    await supabase.from('library_books').delete().eq('id', id);
    toast.success('Livro removido.');
    fetchAll();
  };

  // Alunos agrupados por turma (ignora maiúsculas/minúsculas: 5ra = 5RA)
  const classGroups = (() => {
    const groups = {};
    (myStudents || []).forEach(link => {
      const s = link.student_profiles;
      const raw = (s?.class_name || '').trim();
      if (!raw) return;
      const key = raw.toUpperCase();
      groups[key] = groups[key] || { label: raw, students: [] };
      groups[key].students.push(s);
    });
    return groups;
  })();

  const findStudentByNickname = (nick) => {
    const key = nick.trim().toLowerCase();
    for (const link of myStudents) {
      const s = link.student_profiles;
      if (s?.nickname && s.nickname.toLowerCase() === key) return s;
    }
    return null;
  };

  const addAssignment = async (e) => {
    e.preventDefault();
    if (!assignForm.title.trim()) {
      toast.error('Indica o título da atribuição.');
      return;
    }
    const nick = assignForm.target_nickname.trim();
    const cls = assignForm.target_class.trim().toUpperCase();
    if (!nick && !cls) {
      toast.error('Escolhe uma turma ou um aluno específico.');
      return;
    }
    let targetStudentId = null;
    if (nick) {
      const s = findStudentByNickname(nick);
      if (!s) {
        toast.error(`Nenhum dos teus alunos tem o nickname "${nick}".`);
        return;
      }
      targetStudentId = s.user_id;
    }
    setLoading(true);
    try {
      const { error } = await supabase.from('teacher_assignments').insert({
        teacher_id: user.id,
        kind: assignForm.kind,
        title: assignForm.title.trim(),
        description: assignForm.description.trim() || null,
        school_id: teacherProfile?.school_id || null,
        target_class: nick ? null : cls,
        target_student_id: targetStudentId,
      });
      if (error) throw error;

      // Notifica os alunos visados (turma inteira ou o aluno escolhido)
      const targets = targetStudentId
        ? [targetStudentId]
        : (classGroups[cls]?.students || []).map(s => s.user_id);
      if (targets.length > 0) {
        const kindLabel = assignForm.kind === 'quiz' ? 'teste' : assignForm.kind === 'book' ? 'livro' : 'dica de livro';
        await supabase.from('notifications').insert(targets.map(uid => ({
          user_id: uid,
          type: 'assignment',
          title: 'Nova atribuição do professor!',
          message: `${assignForm.title} (${kindLabel})${assignForm.description ? ` — ${assignForm.description}` : ''}`,
        })));
      }
      toast.success(nick ? 'Atribuição enviada ao aluno!' : `Atribuição enviada à turma ${cls}!`);
      setAssignForm({ kind: 'quiz', title: '', description: '', target_class: '', target_nickname: '' });
      fetchAll();
    } catch (err) {
      toast.error(err.message || 'Erro ao criar atribuição.');
    } finally {
      setLoading(false);
    }
  };

  const removeAssignment = async (id) => {
    await supabase.from('teacher_assignments').delete().eq('id', id);
    toast.success('Atribuição removida.');
    fetchAll();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-600 to-[hsl(24,70%,42%)] rounded-3xl p-6 text-white shadow-xl">
        <div className="flex items-center gap-4">
          <div className="bg-white/20 p-3 rounded-2xl"><GraduationCap size={30} /></div>
          <div>
            <h2 className="text-2xl font-bold" style={{ fontFamily: 'Cinzel, serif' }}>Painel do Professor</h2>
            <p className="text-white/80 text-sm">
              {teacherProfile?.teacher_kind === 'explicador' ? 'Explicador / Centro de Estudos' : 'Professor Tutelar'}
              {' · '}{teacherProfile?.disciplines?.join(', ') || 'Sem disciplinas'}
              {teacherProfile?.class_name ? ` · Turma ${teacherProfile.class_name}` : ''}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        {[
          { id: 'students', label: 'Meus Alunos', icon: Users },
          { id: 'tests', label: 'Testes Personalizados', icon: FileText },
          { id: 'assignments', label: 'Atribuições', icon: ClipboardList },
          { id: 'library', label: 'Biblioteca', icon: BookOpen },
          { id: 'events', label: 'Testes e Aulas', icon: CalendarPlus },
          { id: 'challenges', label: 'Desafio de Turma', icon: Flag },
          { id: 'accessibility', label: 'Acessibilidade', icon: Eye },
          { id: 'profile', label: 'Meu Perfil', icon: GraduationCap },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-5 py-2.5 rounded-xl font-bold text-sm transition flex items-center gap-2 ${
              tab === t.id ? 'bg-indigo-500 text-white shadow-md' : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            <t.icon size={16} /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'students' && (
        <div className="space-y-4">
          {/* Adicionar por nickname */}
          <div className="bg-white rounded-3xl shadow-lg p-5">
            <h4 className="font-bold text-slate-800 mb-3" style={{ fontFamily: 'Cinzel, serif' }}>Adicionar Aluno pelo Nickname</h4>
            <form onSubmit={addStudent} className="grid md:grid-cols-[1fr_1fr_auto] gap-3 items-end">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 mb-1"><Search size={14} /> Nickname do aluno</label>
                <input
                  type="text"
                  value={addNickname}
                  onChange={e => setAddNickname(e.target.value)}
                  placeholder="Ex.: SuperPedro"
                  className="w-full px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-indigo-500 focus:outline-none transition"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1 block">Disciplina</label>
                <select
                  value={addSubject}
                  onChange={e => setAddSubject(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-indigo-500 focus:outline-none transition"
                >
                  {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2.5 bg-gradient-to-r from-indigo-500 to-[hsl(24,70%,42%)] text-white font-bold rounded-xl hover:opacity-90 transition disabled:opacity-50 flex items-center gap-2 whitespace-nowrap"
              >
                <UserPlus size={16} /> Adicionar
              </button>
            </form>
          </div>

          {/* Lista de alunos */}
          <div className="bg-white rounded-3xl shadow-lg p-5">
            <h4 className="font-bold text-slate-800 mb-3" style={{ fontFamily: 'Cinzel, serif' }}>Os Meus Alunos ({myStudents.length})</h4>
            {myStudents.length === 0 ? (
              <p className="text-slate-400 text-sm text-center py-4">Ainda não tens alunos. Adiciona-os pelo nickname acima.</p>
            ) : (
              <div className="space-y-2">
                {myStudents.map(link => {
                  const s = link.student_profiles;
                  return (
                    <div key={link.id} className="flex items-center justify-between bg-slate-50 rounded-xl p-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-400 to-[hsl(24,70%,42%)] flex items-center justify-center text-white font-bold">
                          {s?.nickname?.[0]?.toUpperCase() || '?'}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-800 text-sm">{s?.nickname || 'Sem nome'}</p>
                          <p className="text-xs text-slate-500">{link.subject}{s?.class_name ? ` · Turma ${s.class_name}` : ''}{s?.school_year ? ` · ${s.school_year}º ano` : ''}</p>
                        </div>
                      </div>
                      <button onClick={() => removeStudent(link.id)} className="p-2 text-red-400 hover:bg-red-50 rounded-lg transition" title="Remover">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'tests' && (
        <div className="space-y-4">
          <section>
            <h3 className="font-bold text-slate-700 mb-2" style={{ fontFamily: 'Cinzel, serif' }}>Testes Automáticos (perguntas sorteadas)</h3>
            <TeacherAutoQuiz myStudents={myStudents} />
          </section>
          <section>
            <h3 className="font-bold text-slate-700 mt-4 mb-2" style={{ fontFamily: 'Cinzel, serif' }}>Testes Personalizados (criados por ti)</h3>
            <TeacherTestsPanel teacherProfile={teacherProfile} myStudents={myStudents} />
          </section>
        </div>
      )}

      {tab === 'assignments' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl shadow-lg overflow-hidden">
            <div className="bg-gradient-to-r from-indigo-600 to-cyan-600 p-5 text-white flex items-center gap-3">
              <div className="bg-white/20 p-2.5 rounded-xl"><ClipboardList size={24} /></div>
              <div>
                <h4 className="font-bold" style={{ fontFamily: 'Cinzel, serif' }}>Nova Atribuição</h4>
                <p className="text-white/80 text-xs">Envia um teste, livro ou dica a uma turma inteira ou a um aluno específico.</p>
              </div>
            </div>
            <form onSubmit={addAssignment} className="p-5 space-y-3">
              <div className="grid md:grid-cols-3 gap-3">
                <select
                  value={assignForm.kind}
                  onChange={e => setAssignForm({ ...assignForm, kind: e.target.value })}
                  className="px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-indigo-500 focus:outline-none transition"
                >
                  <option value="quiz">Teste / Quiz</option>
                  <option value="book">Livro</option>
                  <option value="tip">Dica de livro</option>
                </select>
                <input
                  type="text"
                  value={assignForm.title}
                  onChange={e => setAssignForm({ ...assignForm, title: e.target.value })}
                  placeholder="Título *"
                  className="px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-indigo-500 focus:outline-none transition"
                />
                <input
                  type="text"
                  value={assignForm.description}
                  onChange={e => setAssignForm({ ...assignForm, description: e.target.value })}
                  placeholder="Descrição / instruções"
                  className="px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-indigo-500 focus:outline-none transition"
                />
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">Turma (recebem todos os alunos da turma)</label>
                  <select
                    value={assignForm.target_class}
                    onChange={e => setAssignForm({ ...assignForm, target_class: e.target.value, target_nickname: '' })}
                    className="w-full px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-indigo-500 focus:outline-none transition"
                  >
                    <option value="">— escolher turma —</option>
                    {Object.keys(classGroups).map(c => <option key={c} value={c}>Turma {classGroups[c].label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">…ou aluno específico (sobrepõe a turma)</label>
                  <input
                    type="text"
                    value={assignForm.target_nickname}
                    onChange={e => setAssignForm({ ...assignForm, target_nickname: e.target.value, target_class: '' })}
                    placeholder="Nickname do aluno (opcional)"
                    className="w-full px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-indigo-500 focus:outline-none transition"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-gradient-to-r from-indigo-500 to-cyan-600 text-white font-bold rounded-xl hover:opacity-90 transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Send size={18} />
                {loading ? 'A enviar...' : 'Enviar atribuição'}
              </button>
            </form>
          </div>

          <div className="bg-white rounded-3xl shadow-lg p-5">
            <h4 className="font-bold text-slate-800 mb-3" style={{ fontFamily: 'Cinzel, serif' }}>Atribuições Enviadas ({myAssignments.length})</h4>
            {myAssignments.length === 0 ? (
              <p className="text-slate-400 text-sm text-center py-4">Ainda sem atribuições.</p>
            ) : (
              <div className="space-y-2">
                {myAssignments.map(a => (
                  <div key={a.id} className="flex items-center justify-between bg-slate-50 rounded-xl p-3">
                    <div>
                      <p className="font-semibold text-slate-800 text-sm">{a.title}</p>
                      <p className="text-xs text-slate-500">
                        {a.kind === 'quiz' ? 'Teste' : a.kind === 'book' ? 'Livro' : 'Dica'} · {a.target_student_id ? 'Aluno específico' : `Turma ${a.target_class}`}
                        {a.description ? ` · ${a.description}` : ''}
                      </p>
                    </div>
                    <button onClick={() => removeAssignment(a.id)} className="p-2 text-red-400 hover:bg-red-50 rounded-lg transition">
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'events' && (
        <TeacherEventsForm profile={profile} />
      )}

      {tab === 'challenges' && (
        <ClassChallengesPanel />
      )}

      {tab === 'accessibility' && (
        <AccessibilityPanel embedded />
      )}

      {tab === 'profile' && (
        <TeacherProfilePanel />
      )}

      {tab === 'library' && (
        <div className="space-y-4">
          {/* Adicionar livro */}
          <div className="bg-white rounded-3xl shadow-lg overflow-hidden">
            <div className="bg-gradient-to-r from-amber-500 to-orange-600 p-5 text-white flex items-center gap-3">
              <div className="bg-white/20 p-2.5 rounded-xl"><BookPlus size={24} /></div>
              <div>
                <h4 className="font-bold" style={{ fontFamily: 'Cinzel, serif' }}>Adicionar / Sugerir Livro</h4>
                <p className="text-white/80 text-xs">Alunos e pais são notificados no jogo e por email. Downloads apenas dentro da app.</p>
              </div>
            </div>
            <form onSubmit={addBook} className="p-5 space-y-3">
              <div className="grid md:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={bookForm.title}
                  onChange={e => setBookForm({ ...bookForm, title: e.target.value })}
                  placeholder="Título do livro *"
                  className="px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-amber-500 focus:outline-none transition"
                />
                <input
                  type="text"
                  value={bookForm.author}
                  onChange={e => setBookForm({ ...bookForm, author: e.target.value })}
                  placeholder="Autor"
                  className="px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-amber-500 focus:outline-none transition"
                />
              </div>
              <div className="grid md:grid-cols-3 gap-3">
                <select
                  value={bookForm.subject}
                  onChange={e => setBookForm({ ...bookForm, subject: e.target.value })}
                  className="px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-amber-500 focus:outline-none transition"
                >
                  {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <select
                  value={bookForm.book_type}
                  onChange={e => setBookForm({ ...bookForm, book_type: e.target.value })}
                  className="px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-amber-500 focus:outline-none transition"
                >
                  <option value="digital">Digital (disponível na app)</option>
                  <option value="physical">Livro físico (sugestão)</option>
                </select>
                <input
                  type="text"
                  value={bookForm.target_nickname}
                  onChange={e => setBookForm({ ...bookForm, target_nickname: e.target.value })}
                  placeholder="Nickname específico (vazio = turma)"
                  className="px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-amber-500 focus:outline-none transition"
                />
              </div>
              {bookForm.book_type === 'digital' && (
                <input
                  type="url"
                  value={bookForm.file_url}
                  onChange={e => setBookForm({ ...bookForm, file_url: e.target.value })}
                  placeholder="URL do ficheiro digital (PDF/eBook)"
                  className="w-full px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-amber-500 focus:outline-none transition"
                />
              )}
              <textarea
                value={bookForm.notes}
                onChange={e => setBookForm({ ...bookForm, notes: e.target.value })}
                placeholder="Observações para o aluno e pais (ex.: 'Leitura até ao fim do mês')"
                rows={2}
                className="w-full px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-amber-500 focus:outline-none transition"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-gradient-to-r from-amber-500 to-orange-600 text-white font-bold rounded-xl hover:opacity-90 transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <BookPlus size={18} />
                {loading ? 'A adicionar...' : 'Adicionar à Biblioteca'}
              </button>
            </form>
          </div>

          {/* Lista de livros */}
          <div className="bg-white rounded-3xl shadow-lg p-5">
            <h4 className="font-bold text-slate-800 mb-3" style={{ fontFamily: 'Cinzel, serif' }}>Livros da Minha Biblioteca ({myBooks.length})</h4>
            {myBooks.length === 0 ? (
              <p className="text-slate-400 text-sm text-center py-4">Ainda sem livros na biblioteca.</p>
            ) : (
              <div className="space-y-2">
                {myBooks.map(b => (
                  <div key={b.id} className="flex items-center justify-between bg-slate-50 rounded-xl p-3">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${b.book_type === 'digital' ? 'bg-[hsl(200,55%,88%)]' : 'bg-amber-100'}`}>
                        <FileText size={18} className={b.book_type === 'digital' ? 'text-[hsl(28,85%,40%)]' : 'text-amber-600'} />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-800 text-sm">{b.title}{b.author ? ` — ${b.author}` : ''}</p>
                        <p className="text-xs text-slate-500">
                          {b.subject} · {b.book_type === 'digital' ? 'Digital' : 'Físico'} · {b.target_user_id ? 'Aluno específico' : 'Turma'} · {b.book_reads?.[0]?.count || 0} leituras
                        </p>
                      </div>
                    </div>
                    <button onClick={() => removeBook(b.id)} className="p-2 text-red-400 hover:bg-red-50 rounded-lg transition">
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default TeacherDashboardContent;
