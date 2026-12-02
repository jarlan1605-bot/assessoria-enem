import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

const TIPO = { exclusao: '🗑️ Exclusão da conta', correcao: '✏️ Correção de dados', informacao: 'ℹ️ Informação sobre os dados' }

// CEO: pedidos dos alunos (LGPD) e registro de auditoria
export default function PrivacidadeCeo() {
  const [pedidos, setPedidos] = useState(null)
  const [audit, setAudit] = useState([])
  const [nomes, setNomes] = useState({})
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    const [p, a, pf] = await Promise.all([
      supabase.from('solicitacoes_privacidade').select('*').order('criado_em', { ascending: false }).limit(200),
      supabase.from('auditoria').select('*').order('quando', { ascending: false }).limit(150),
      supabase.from('perfis').select('id, nome, email'),
    ])
    if (p.error) { setErro('A parte de privacidade ainda não foi ativada no banco.'); setPedidos([]); return }
    setPedidos(p.data ?? [])
    setAudit(a.data ?? [])
    setNomes(Object.fromEntries((pf.data ?? []).map((x) => [x.id, x.nome || x.email])))
  }, [])
  useEffect(() => { carregar() }, [carregar])

  async function responder(p, status) {
    const resposta = window.prompt(status === 'concluida' ? 'Mensagem para o aluno (o que foi feito):' : 'Por que o pedido foi recusado? (o aluno vai ver)', p.resposta || '')
    if (resposta === null) return
    const { error } = await supabase.from('solicitacoes_privacidade').update({ status, resposta: resposta.slice(0, 1000), concluida_em: new Date().toISOString() }).eq('id', p.id)
    if (error) return setErro('Não foi possível salvar: ' + error.message)
    carregar()
  }

  const abertos = (pedidos ?? []).filter((p) => p.status === 'aberta')
  return (
    <section className="secao">
      <div className="hoje-destaque">
        <span className="hoje-kicker">LGPD · direitos dos alunos</span>
        <h2>{abertos.length ? `${abertos.length} ${abertos.length === 1 ? 'pedido aberto' : 'pedidos abertos'}` : 'Nenhum pedido aberto ✓'}</h2>
        <p>A lei dá até 15 dias para responder. Exclusão de conta: remova o aluno em <b>Gestão → Equipe</b> e marque o pedido como concluído. Política pública: <a href="/privacidade" target="_blank" rel="noreferrer" style={{ color: 'var(--lima)' }}>/privacidade</a></p>
      </div>
      {erro && <p className="erro">{erro}</p>}
      {pedidos?.map((p) => (
        <article key={p.id} className={p.status === 'aberta' ? 'cartao pv-pedido aberto' : 'cartao pv-pedido'}>
          <header>
            <strong>{TIPO[p.tipo]}</strong>
            <span>{nomes[p.aluno_id] || 'Aluno'}</span>
            <span className="suave pequeno">{new Date(p.criado_em).toLocaleString('pt-BR')}</span>
            <span className={`fbc-selo ${p.status === 'concluida' ? 'sim' : p.status === 'recusada' ? 'nao' : ''}`}>{p.status === 'aberta' ? 'Aberto' : p.status === 'concluida' ? 'Concluído' : 'Recusado'}</span>
          </header>
          {p.mensagem && <p>“{p.mensagem}”</p>}
          {p.resposta && <p className="suave pequeno">Resposta: {p.resposta}</p>}
          {p.status === 'aberta' && (
            <div className="linha-botoes" style={{ justifyContent: 'flex-start' }}>
              <button className="botao primario pequeno" onClick={() => responder(p, 'concluida')}>Marcar como concluído</button>
              <button className="botao fantasma pequeno" onClick={() => responder(p, 'recusada')}>Recusar</button>
            </div>
          )}
        </article>
      ))}
      <details className="cartao pv-audit">
        <summary><b>Registro de auditoria</b> <span className="suave pequeno">(últimas {audit.length} ações sensíveis)</span></summary>
        <ul>
          {audit.map((a) => (
            <li key={a.id}>
              <span className="suave">{new Date(a.quando).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
              <b>{a.acao}</b>
              <span>{a.quem ? `por ${nomes[a.quem] || 'equipe'}` : 'pelo sistema'}</span>
              {a.alvo && <span className="suave">· {nomes[a.alvo] || 'aluno'}</span>}
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}
