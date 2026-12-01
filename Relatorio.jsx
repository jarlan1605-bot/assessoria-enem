import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import { AREAS, NOME_SITE } from './constants'
import { MESES, inicioDoMes, somarMeses, hojeISO } from './agenda'
import Avatar from './Avatar'

// Relatório para os pais: tudo o que a família quer saber do mês (e do ano), igual ao e-mail automático.
const n = (v) => Number(v || 0).toLocaleString('pt-BR')
const pct = (a, t) => (t ? Math.round((a / t) * 100) : null)
const horas = (min) => { min = Math.round(min || 0); const h = Math.floor(min / 60); const m = min % 60; return h ? `${h}h${m ? String(m).padStart(2, '0') : ''}` : `${m} min` }
const dataBR = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '')
const DIAS_SEMANA = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']
const nomeArea = (k) => AREAS.find((a) => a.chave === k)?.nome || k
const corArea = (k) => AREAS.find((a) => a.chave === k)?.cor || '#868e96'

export default function Relatorio({ aluno, ehMentor, equipe = [] }) {
  const [mes, setMes] = useState(() => {
    const h = new Date()
    return h.getDate() <= 10 ? somarMeses(inicioDoMes(h), -1) : inicioDoMes(h) // no começo do mês, o mês que fechou
  })
  const [r, setR] = useState(null)
  const [erro, setErro] = useState('')
  const [comentario, setComentario] = useState('')
  const [salvo, setSalvo] = useState('')

  const alunoId = aluno.id
  const ini = hojeISO(mes)
  const fimMes = hojeISO(new Date(mes.getFullYear(), mes.getMonth() + 1, 0))
  const fim = fimMes > hojeISO() ? hojeISO() : fimMes
  const mesAtual = fimMes > hojeISO()

  useEffect(() => {
    let vivo = true
    setR(null)
    setErro('')
    supabase.rpc('relatorio_pais', { p_aluno: alunoId, p_ini: ini, p_fim: fim }).then(({ data, error }) => {
      if (!vivo) return
      if (error || !data) { setErro(error?.code === 'PGRST202' ? 'O relatório ainda não foi ativado no banco (arquivo relatorio_pais.sql).' : 'Não foi possível montar o relatório.'); return }
      setR(data)
      setComentario(data.mentoria?.comentario || '')
      setSalvo('')
    })
    return () => { vivo = false }
  }, [alunoId, ini, fim])

  async function salvarComentario() {
    setSalvo('salvando')
    const { error } = await supabase.from('relatorios').upsert({ aluno_id: alunoId, mes: ini, comentario: comentario.trim(), atualizado_em: new Date().toISOString() })
    setSalvo(error ? 'erro' : 'ok')
  }

  const mentor = equipe.find((m) => m.id === aluno.mentor_id)
  const nomeMes = `${MESES[mes.getMonth()]} de ${mes.getFullYear()}`

  return (
    <section className="secao relatorio">
      <div className="comunidade-topo nao-imprimir">
        <div className="navegar-mes">
          <button className="botao fantasma" onClick={() => setMes((m) => somarMeses(m, -1))} aria-label="Mês anterior">‹</button>
          <h2>{nomeMes}</h2>
          <button className="botao fantasma" onClick={() => setMes((m) => somarMeses(m, 1))} aria-label="Próximo mês" disabled={somarMeses(mes, 1) > new Date()}>›</button>
        </div>
        <button className="botao primario" onClick={() => window.print()}>⬇ Baixar PDF / imprimir</button>
      </div>

      {ehMentor && <EnvioResponsavel aluno={aluno} />}

      {erro && <div className="cartao vazio"><p>{erro}</p></div>}
      {!r && !erro && <div className="hoje-esqueleto" aria-label="Montando o relatório"><div /><div /></div>}
      {r && <FolhaRelatorio r={r} nomeMes={nomeMes} mesAtual={mesAtual} fim={fim} mentor={mentor}
        comentarioEditor={ehMentor ? (
          <div className="nao-imprimir rel-editor">
            <textarea rows={4} value={comentario} onChange={(e) => { setComentario(e.target.value); setSalvo('') }}
              placeholder="Escreva para a família: como foi o mês, pontos fortes, o que melhorar e o foco do próximo mês." />
            <div className="linha-botoes" style={{ justifyContent: 'flex-start', marginTop: 8 }}>
              <button className="botao primario pequeno" onClick={salvarComentario} disabled={salvo === 'salvando'}>{salvo === 'salvando' ? 'Salvando…' : 'Salvar palavra do mentor'}</button>
              {salvo === 'ok' && <span className="suave pequeno">Salvo ✓ (vai no PDF e no e-mail)</span>}
              {salvo === 'erro' && <span className="erro pequeno">Não foi possível salvar.</span>}
            </div>
          </div>
        ) : null}
        comentario={comentario} ehMentor={ehMentor}
      />}
    </section>
  )
}

function Kpi({ valor, rotulo, detalhe, destaque }) {
  return (
    <div className={destaque ? 'rel-kpi destaque' : 'rel-kpi'}>
      <strong>{valor}</strong>
      <span>{rotulo}</span>
      {detalhe && <small>{detalhe}</small>}
    </div>
  )
}

export function FolhaRelatorio({ r, nomeMes, mesAtual, fim, mentor, comentarioEditor, comentario, ehMentor }) {
  const q = r.questoes
  const t = r.tempo
  const c = r.constancia
  const h = r.horario
  const acertoMes = pct(q.mes_acertos, q.mes_corrigidas)
  const acertoAno = pct(q.ano_acertos, q.ano_corrigidas)
  const cumprido = pct(h.feitos, h.previstos)
  const delta = q.mes_anterior ? Math.round(((q.mes - q.mes_anterior) / q.mes_anterior) * 100) : null
  const deltaTempo = t.plataforma_anterior_min ? Math.round(((t.plataforma_mes_min - t.plataforma_anterior_min) / t.plataforma_anterior_min) * 100) : null
  const estudou = useMemo(() => new Set(r.constancia.calendario), [r])
  const diasDoMes = useMemo(() => {
    const [a, m] = r.periodo.ini.split('-').map(Number)
    const ultimo = new Date(a, m, 0).getDate()
    const vazios = (new Date(a, m - 1, 1).getDay() + 6) % 7
    return { ultimo, vazios, base: r.periodo.ini.slice(0, 8) }
  }, [r])
  const maxSemana = Math.max(1, ...q.por_semana.map((s) => s.n))
  const texto = ehMentor ? comentario : r.mentoria.comentario

  return (
    <article className="relatorio-folha">
      <header className="rel-cabecalho">
        <div className="rel-marca">
          <Avatar src={mentor?.foto_url} nome={mentor?.nome || NOME_SITE} tamanho={46} />
          <div>
            <strong>{NOME_SITE}</strong>
            <span>Relatório para a família · {nomeMes}{mesAtual ? ` (até ${dataBR(fim)})` : ''}</span>
          </div>
        </div>
        <div className="rel-aluno">
          <strong>{r.aluno.nome}</strong>
          <span>{r.mentor ? `Mentor(a): ${r.mentor}` : ''}</span>
        </div>
      </header>

      <h3 className="rel-titulo">📚 No mês</h3>
      <div className="rel-kpis rel-kpis-4">
        <Kpi destaque valor={n(q.mes)} rotulo="questões resolvidas" detalhe={delta === null ? null : `${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)}% vs. mês anterior`} />
        <Kpi valor={acertoMes === null ? '—' : `${acertoMes}%`} rotulo="de acerto" detalhe={q.mes_corrigidas ? `${n(q.mes_acertos)} de ${n(q.mes_corrigidas)}` : null} />
        <Kpi valor={horas(t.plataforma_mes_min)} rotulo="na plataforma" detalhe={deltaTempo === null ? null : `${deltaTempo >= 0 ? '▲' : '▼'} ${Math.abs(deltaTempo)}% vs. mês anterior`} />
        <Kpi valor={`${c.dias_estudo_mes}/${c.dias_no_periodo}`} rotulo="dias de estudo" detalhe={t.estudo_mes_min ? `${horas(t.estudo_mes_min)} de estudo cronometrado` : null} />
      </div>

      <div className="rel-colunas">
        <div>
          <h3 className="rel-titulo">🗓️ Dias em que estudou</h3>
          <div className="rel-calendario" role="img" aria-label={`Estudou em ${c.dias_estudo_mes} dias do mês`}>
            {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((d, i) => <span key={'c' + i} className="rc-cab">{d}</span>)}
            {Array.from({ length: diasDoMes.vazios }, (_, i) => <span key={'v' + i} />)}
            {Array.from({ length: diasDoMes.ultimo }, (_, i) => {
              const dia = diasDoMes.base + String(i + 1).padStart(2, '0')
              return <span key={dia} className={['rc-dia', estudou.has(dia) ? 'ok' : '', dia > fim ? 'futuro' : ''].join(' ')}>{i + 1}</span>
            })}
          </div>
          <p className="suave pequeno">Conta como dia de estudo: horário cumprido, 10+ questões, sessão de foco ou revisão do caderno de erros.</p>
        </div>
        <div>
          <h3 className="rel-titulo">📈 Questões por semana</h3>
          {q.por_semana.length ? (
            <div className="rel-barras">
              {q.por_semana.map((s) => (
                <div key={s.semana} className="rel-barra">
                  <i style={{ height: `${Math.max(4, (s.n / maxSemana) * 100)}%` }} />
                  <b>{s.n}</b>
                  <span>{dataBR(s.semana).slice(0, 5)}</span>
                </div>
              ))}
            </div>
          ) : <p className="suave pequeno">Nenhuma questão neste mês.</p>}
        </div>
      </div>

      <div className="rel-colunas">
        <div>
          <h3 className="rel-titulo">🔥 Constância e rotina</h3>
          <table className="tabela rel-tabela"><tbody>
            <tr><td>Dias seguidos estudando (agora)</td><td><b>{c.ofensiva_atual}</b></td></tr>
            <tr><td>Recorde de dias seguidos</td><td><b>{c.ofensiva_recorde}</b></td></tr>
            <tr><td>Horário de estudos cumprido</td><td><b>{h.previstos ? `${cumprido}%` : '—'}</b>{h.previstos ? <small className="suave"> ({h.feitos} de {h.previstos} blocos)</small> : null}</td></tr>
            <tr><td>Dias em que entrou na plataforma</td><td><b>{c.dias_acesso_mes}</b></td></tr>
            <tr><td>Aulas e mentorias</td><td><b>{n(r.mentoria.aulas)}</b></td></tr>
          </tbody></table>
        </div>
        <div>
          <h3 className="rel-titulo">🗂️ No ano de {r.periodo.ano}</h3>
          <table className="tabela rel-tabela"><tbody>
            <tr><td>Questões resolvidas</td><td><b>{n(q.ano)}</b></td></tr>
            <tr><td>Acerto geral</td><td><b>{acertoAno === null ? '—' : `${acertoAno}%`}</b></td></tr>
            <tr><td>Tempo na plataforma</td><td><b>{horas(t.plataforma_ano_min)}</b></td></tr>
            {t.estudo_ano_min > 0 && <tr><td>Estudo cronometrado</td><td><b>{horas(t.estudo_ano_min)}</b></td></tr>}
            <tr><td>Redações enviadas</td><td><b>{n(r.redacoes.ano)}</b></td></tr>
            <tr><td>Conteúdos da trilha concluídos</td><td><b>{n(r.trilha.concluidos)}</b></td></tr>
          </tbody></table>
        </div>
      </div>

      {r.areas.length > 0 && (
        <>
          <h3 className="rel-titulo">🎯 Acerto por área no mês</h3>
          <div className="rel-areas">
            {r.areas.map((a) => {
              const p = pct(a.a, a.n)
              return (
                <div key={a.area} className="rel-area">
                  <span><i className="rel-bolinha" style={{ background: corArea(a.area) }} />{nomeArea(a.area)}</span>
                  <div className="rel-area-barra"><b style={{ width: `${p}%`, background: corArea(a.area) }} /></div>
                  <strong>{p}%</strong><small className="suave">{n(a.n)} questões</small>
                </div>
              )
            })}
          </div>
        </>
      )}

      <h3 className="rel-titulo">🏁 Simulados do mês</h3>
      {r.simulados.length ? (
        <table className="tabela rel-tabela">
          <thead><tr><th>Data</th><th>Simulado</th><th>Resultado</th></tr></thead>
          <tbody>
            {r.simulados.map((s, i) => (
              <tr key={i}>
                <td>{dataBR(s.data)}</td>
                <td>{s.nome}</td>
                <td><b>{s.acertos != null ? `${s.acertos}/${s.total}` : 'aguardando'}</b>{s.acertos != null && s.total ? <small className="suave"> ({pct(s.acertos, s.total)}%)</small> : null}{s.redacao ? <small className="suave"> · redação {s.redacao}</small> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="suave pequeno">Nenhum simulado neste mês.</p>}

      <div className="rel-colunas">
        <div>
          <h3 className="rel-titulo">✍️ Redação</h3>
          <table className="tabela rel-tabela"><tbody>
            <tr><td>Enviadas no mês</td><td><b>{n(r.redacoes.enviadas)}</b></td></tr>
            <tr><td>Corrigidas no mês</td><td><b>{n(r.redacoes.corrigidas)}</b></td></tr>
            <tr><td>Nota média</td><td><b>{r.redacoes.media ? `${r.redacoes.media}/1000` : '—'}</b></td></tr>
          </tbody></table>
        </div>
        <div>
          <h3 className="rel-titulo">📕 Caderno de erros</h3>
          <table className="tabela rel-tabela"><tbody>
            <tr><td>Erros anotados no mês</td><td><b>{n(r.erros.novos)}</b></td></tr>
            <tr><td>Revisões feitas no mês</td><td><b>{n(r.erros.revisoes)}</b></td></tr>
            <tr><td>Erros já dominados</td><td><b>{n(r.erros.dominados)}</b></td></tr>
          </tbody></table>
        </div>
      </div>

      <h3 className="rel-titulo">⚡ Engajamento</h3>
      <p className="rel-engajamento">
        <b>{n(r.xp.mes)} XP</b> ganhos no mês{r.xp.posicao_mes ? <> · <b>{r.xp.posicao_mes}º</b> de {r.xp.alunos} alunos no ranking do mês</> : null}
        {r.xp.conquistas_mes.length > 0 && <> · {r.xp.conquistas_mes.length} {r.xp.conquistas_mes.length === 1 ? 'conquista nova' : 'conquistas novas'}</>}
      </p>

      <h3 className={texto ? 'rel-titulo' : 'rel-titulo nao-imprimir'}>💬 Palavra do mentor</h3>
      {comentarioEditor}
      {texto ? <p className={ehMentor ? 'rel-comentario so-imprimir' : 'rel-comentario'}>{texto}</p> : !ehMentor && <p className="suave pequeno">O mentor ainda não escreveu o comentário deste mês.</p>}

      <footer className="rel-rodape">
        Os números vêm direto da plataforma: banco de questões, listas, simulados e cartões-resposta, tempo com o site aberto e o cronômetro de estudo.
        <br />Gerado em {new Date().toLocaleDateString('pt-BR')} · {NOME_SITE}
      </footer>
    </article>
  )
}

// Equipe: e-mail do responsável, quando enviar automaticamente, "Enviar agora" e histórico
function EnvioResponsavel({ aluno }) {
  const [f, setF] = useState(null)
  const [existe, setExiste] = useState(false)
  const [historico, setHistorico] = useState([])
  const [estado, setEstado] = useState({ tipo: '', texto: '' })
  const [previa, setPrevia] = useState('')
  const [aberto, setAberto] = useState(false)

  const carregar = useCallback(async () => {
    const [{ data: resp, error }, { data: hist }] = await Promise.all([
      supabase.from('responsaveis').select('*').eq('aluno_id', aluno.id).maybeSingle(),
      supabase.from('relatorios_enviados').select('enviado_em, para, referencia, automatico, ok, erro').eq('aluno_id', aluno.id).order('enviado_em', { ascending: false }).limit(6),
    ])
    if (error) { setEstado({ tipo: 'erro', texto: 'O envio para os pais ainda não foi ativado no banco.' }); setF({ nome: '', email: '', email2: '', frequencia: 'mensal', dia: 1, ativo: true }); return }
    setExiste(!!resp)
    setF(resp ? { ...resp, email2: resp.email2 || '' } : { nome: '', email: '', email2: '', frequencia: 'mensal', dia: 1, ativo: true })
    setAberto(!resp)
    setHistorico(hist ?? [])
  }, [aluno.id])
  useEffect(() => { carregar() }, [carregar])

  async function chamarApi(acao) {
    const { data: s } = await supabase.auth.getSession()
    const r = await fetch('/api/relatorio-pais', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.session?.access_token}` },
      body: JSON.stringify({ acao, aluno_id: aluno.id }),
    })
    return r.json().catch(() => ({ erro: 'O servidor não respondeu.' }))
  }

  async function salvar(e) {
    e.preventDefault()
    const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())
    if (!emailOk(f.email)) return setEstado({ tipo: 'erro', texto: 'Coloque um e-mail válido do responsável.' })
    if (f.email2.trim() && !emailOk(f.email2)) return setEstado({ tipo: 'erro', texto: 'O segundo e-mail não é válido.' })
    const dia = Number(f.dia)
    const registro = { aluno_id: aluno.id, nome: f.nome.trim().slice(0, 100), email: f.email.trim().toLowerCase(), email2: f.email2.trim().toLowerCase() || null, frequencia: f.frequencia, dia, ativo: f.ativo, atualizado_em: new Date().toISOString() }
    const { error } = await supabase.from('responsaveis').upsert(registro)
    if (error) return setEstado({ tipo: 'erro', texto: 'Não foi possível salvar: ' + error.message })
    setEstado({ tipo: 'ok', texto: f.ativo ? `Salvo! ${quando(f)}.` : 'Salvo! O envio automático está desligado.' })
    setExiste(true)
    setAberto(false)
  }

  async function enviarAgora() {
    if (!window.confirm(`Enviar agora o relatório para ${f.email}${f.email2 ? ` e ${f.email2}` : ''}?`)) return
    setEstado({ tipo: 'enviando', texto: 'Enviando…' })
    const r = await chamarApi('enviar')
    setEstado(r.ok ? { tipo: 'ok', texto: `Relatório de ${r.referencia} enviado para ${r.para} ✓` } : { tipo: 'erro', texto: r.erro || 'Não foi possível enviar.' })
    carregar()
  }

  async function verEmail() {
    setEstado({ tipo: 'enviando', texto: 'Montando a prévia…' })
    const r = await chamarApi('previa')
    if (r.html) { setPrevia(r.html); setEstado({ tipo: '', texto: '' }) } else setEstado({ tipo: 'erro', texto: r.erro || 'Não foi possível montar a prévia.' })
  }

  if (!f) return null
  const muda = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const mudaFrequencia = (v) => setF((x) => ({ ...x, frequencia: v, dia: v === 'semanal' ? 0 : Math.min(Math.max(1, Number(x.dia) || 1), v === 'quinzenal' ? 14 : 28) }))

  return (
    <div className="cartao rel-envio nao-imprimir">
      <div className="hoje-missoes-topo">
        <div>
          <span className="hoje-kicker">Envio para os pais</span>
          <h2>{existe ? (f.ativo ? `📬 Automático: ${quando(f)}` : '📭 Envio automático desligado') : '📭 Cadastre o e-mail do responsável'}</h2>
          {existe && <p className="suave pequeno" style={{ margin: 0 }}>Para: {f.nome ? `${f.nome} · ` : ''}{f.email}{f.email2 ? `, ${f.email2}` : ''}</p>}
        </div>
        <div className="linha-botoes" style={{ marginTop: 0 }}>
          {existe && <button className="botao pequeno" onClick={verEmail}>👁 Ver e-mail</button>}
          {existe && <button className="botao primario pequeno" onClick={enviarAgora} disabled={estado.tipo === 'enviando'}>Enviar agora</button>}
          <button className="botao fantasma pequeno" onClick={() => setAberto((v) => !v)}>{aberto ? 'Fechar' : existe ? 'Editar' : 'Cadastrar'}</button>
        </div>
      </div>

      {aberto && (
        <form className="rel-envio-form" onSubmit={salvar}>
          <label>Nome do responsável<input value={f.nome} onChange={(e) => muda('nome', e.target.value)} placeholder="Ex.: Maria (mãe)" maxLength={100} /></label>
          <label>E-mail do responsável<input type="email" value={f.email} onChange={(e) => muda('email', e.target.value)} placeholder="responsavel@email.com" required /></label>
          <label>Segundo e-mail (opcional)<input type="email" value={f.email2} onChange={(e) => muda('email2', e.target.value)} placeholder="outro responsável" /></label>
          <label>Com que frequência
            <select value={f.frequencia} onChange={(e) => mudaFrequencia(e.target.value)}>
              <option value="mensal">Uma vez por mês</option>
              <option value="quinzenal">A cada 15 dias</option>
              <option value="semanal">Toda semana</option>
            </select>
          </label>
          <label>{f.frequencia === 'semanal' ? 'Em qual dia da semana' : f.frequencia === 'quinzenal' ? 'Nos dias' : 'Em qual dia do mês'}
            <select value={f.dia} onChange={(e) => muda('dia', Number(e.target.value))}>
              {f.frequencia === 'semanal'
                ? DIAS_SEMANA.map((d, i) => <option key={i} value={i}>{d}</option>)
                : Array.from({ length: f.frequencia === 'quinzenal' ? 14 : 28 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{f.frequencia === 'quinzenal' ? `${d} e ${d + 14}` : `Dia ${d}`}</option>)}
            </select>
          </label>
          <label className="caixa-marcar"><input type="checkbox" checked={f.ativo} onChange={(e) => muda('ativo', e.target.checked)} /> <span>Enviar automaticamente</span></label>
          <p className="suave pequeno rel-envio-dica">O e-mail sai por volta do meio-dia. Até o dia 10, vai o relatório do mês que fechou; depois, o do mês atual até a data. Semanal e quinzenal também mostram os últimos 7 ou 14 dias.</p>
          <button className="botao primario">Salvar</button>
        </form>
      )}

      {estado.texto && <p className={estado.tipo === 'erro' ? 'erro' : 'suave'} role="status">{estado.texto}</p>}

      {historico.length > 0 && (
        <details className="rel-historico">
          <summary>Últimos envios</summary>
          <ul>
            {historico.map((h, i) => (
              <li key={i}>
                <span>{new Date(h.enviado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                <span>{h.ok ? '✓' : '✗'} {h.referencia} · {h.automatico ? 'automático' : 'manual'}</span>
                {!h.ok && <small className="erro">{h.erro}</small>}
              </li>
            ))}
          </ul>
        </details>
      )}

      {previa && (
        <div className="fundo-modal" onClick={() => setPrevia('')}>
          <div className="cartao modal rel-previa" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Prévia do e-mail">
            <div className="hoje-missoes-topo"><h2>Prévia do e-mail</h2><button className="botao fantasma pequeno" onClick={() => setPrevia('')}>Fechar</button></div>
            <iframe title="Prévia do e-mail" srcDoc={previa} sandbox="" />
          </div>
        </div>
      )}
    </div>
  )
}

function quando(f) {
  if (f.frequencia === 'semanal') return `${f.dia >= 5 ? 'todo' : 'toda'} ${DIAS_SEMANA[f.dia].toLowerCase()}${f.dia >= 5 ? '' : '-feira'}`
  if (f.frequencia === 'quinzenal') return `dias ${f.dia} e ${Number(f.dia) + 14} de cada mês`
  return `todo dia ${f.dia} do mês`
}
