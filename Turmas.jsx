import { useState } from 'react'

// Turma = ano do ENEM do aluno (2026, 2027...). Abas para separar as turmas nas telas da equipe.
const CHAVE = 'turmaSelecionada'

export function turmasDe(alunos) {
  const anos = new Set(alunos.map((a) => a.turma).filter(Boolean))
  anos.add(2026)
  anos.add(2027)
  return [...anos].sort((a, b) => a - b)
}

// Começa na turma mais recente que já tem alunos (e lembra a escolha)
export function useTurma(alunos) {
  const [escolhida, setEscolhida] = useState(() => {
    try { const v = localStorage.getItem(CHAVE); return v === 'todas' ? 'todas' : v ? Number(v) : null } catch { return null }
  })
  const comAlunos = [...new Set(alunos.map((a) => a.turma).filter(Boolean))].sort((a, b) => b - a)
  const turma = escolhida ?? (comAlunos[0] || 2027)
  const mudar = (t) => { setEscolhida(t); try { localStorage.setItem(CHAVE, String(t)) } catch { /* ok */ } }
  const filtrar = (lista) => (turma === 'todas' ? lista : lista.filter((a) => (a.turma || 2026) === turma))
  return { turma, mudar, filtrar }
}

export function AbasTurma({ alunos, turma, onMudar }) {
  const anos = turmasDe(alunos)
  const conta = (t) => alunos.filter((a) => (a.turma || 2026) === t).length
  return (
    <div className="abas abas-turma" role="tablist" aria-label="Turma">
      {anos.map((t) => (
        <button key={t} role="tab" aria-selected={turma === t} className={turma === t ? 'aba ativa' : 'aba'} onClick={() => onMudar(t)}>
          Turma {t} <span className="turma-n">{conta(t)}</span>
        </button>
      ))}
      <button role="tab" aria-selected={turma === 'todas'} className={turma === 'todas' ? 'aba ativa' : 'aba'} onClick={() => onMudar('todas')}>
        Todas <span className="turma-n">{alunos.length}</span>
      </button>
    </div>
  )
}

export const OPCOES_TURMA = [2025, 2026, 2027, 2028]
