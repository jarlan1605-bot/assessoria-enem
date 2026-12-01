// Relatório para os pais: período de referência, e-mail em HTML e envio automático do dia.
import { enviarEmail } from './_email.js'

const SITE = process.env.SITE_URL || 'https://assessoria-enem.vercel.app'
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const AREAS = { linguagens: 'Linguagens', humanas: 'Humanas', natureza: 'Natureza', matematica: 'Matemática' }
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const n = (v) => Number(v || 0).toLocaleString('pt-BR')
const pct = (a, t) => (t ? Math.round((a / t) * 100) : null)
const horas = (min) => { min = Math.round(min || 0); const h = Math.floor(min / 60); const m = min % 60; return h ? `${h}h${m ? String(m).padStart(2, '0') : ''}` : `${m} min` }
const dataBR = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '')

// Hoje no horário de Brasília
export function hojeBrasil() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
}
const iso = (d) => d.toISOString().slice(0, 10)

// Período do relatório: até o dia 10, o mês que fechou; depois, o mês atual até hoje
export function periodoPara(hoje = hojeBrasil()) {
  const [a, m, d] = hoje.split('-').map(Number)
  if (d <= 10) {
    const ini = new Date(Date.UTC(a, m - 2, 1))
    const fim = new Date(Date.UTC(a, m - 1, 0))
    return { ini: iso(ini), fim: iso(fim), fechado: true }
  }
  return { ini: `${hoje.slice(0, 8)}01`, fim: hoje, fechado: false }
}

export function nomePeriodo(p) {
  const [a, m] = p.ini.split('-').map(Number)
  return p.fechado ? `${MESES[m - 1]} de ${a}` : `${MESES[m - 1]} de ${a} (até ${dataBR(p.fim)})`
}

// Quem recebe hoje (frequência escolhida pela equipe)
export function enviaHoje(resp, hoje = hojeBrasil()) {
  if (!resp?.ativo) return false
  const [a, m, d] = hoje.split('-').map(Number)
  if (resp.frequencia === 'semanal') return (new Date(Date.UTC(a, m - 1, d)).getUTCDay() + 6) % 7 === resp.dia
  if (resp.frequencia === 'quinzenal') return d === resp.dia || d === resp.dia + 14
  return d === resp.dia
}
export const diasDaFrequencia = (f) => (f === 'semanal' ? 7 : f === 'quinzenal' ? 14 : null)

function kpi(valor, rotulo, detalhe = '') {
  return `<td style="width:50%;padding:6px"><div style="background:#f7f2e8;border-radius:16px;padding:14px 16px">
    <div style="font-size:26px;font-weight:800;color:#0f3a2c;line-height:1.1">${valor}</div>
    <div style="font-size:13px;color:#14231d;font-weight:bold;margin-top:2px">${esc(rotulo)}</div>
    ${detalhe ? `<div style="font-size:12px;color:#5d6a63;margin-top:2px">${detalhe}</div>` : ''}</div></td>`
}
function secao(titulo, corpo) {
  return `<h2 style="font-size:16px;margin:26px 0 10px;color:#0f3a2c">${titulo}</h2>${corpo}`
}
function linha(rotulo, valor) {
  return `<tr><td style="padding:8px 0;border-bottom:1px solid #eee5d3;color:#5d6a63;font-size:14px">${esc(rotulo)}</td><td style="padding:8px 0;border-bottom:1px solid #eee5d3;text-align:right;font-size:14px"><b>${valor}</b></td></tr>`
}

// E-mail em HTML (o mesmo conteúdo da aba Relatório)
export function htmlDoRelatorio(r, periodo, responsavel = '') {
  const q = r.questoes, t = r.tempo, c = r.constancia, h = r.horario
  const primeiro = String(r.aluno.nome || '').trim().split(/\s+/)[0] || 'seu filho(a)'
  const acertoMes = pct(q.mes_acertos, q.mes_corrigidas)
  const acertoAno = pct(q.ano_acertos, q.ano_corrigidas)
  const cumprido = pct(h.feitos, h.previstos)
  const delta = q.mes_anterior ? Math.round(((q.mes - q.mes_anterior) / q.mes_anterior) * 100) : null
  const ultimos = r.periodo.dias ? `<p style="margin:10px 0 0;padding:12px 14px;background:#e1efe7;border-radius:12px;font-size:14px">Nos <b>últimos ${r.periodo.dias} dias</b>: ${n(q.ultimos_dias)} questões e ${horas(t.ultimos_dias_min)} na plataforma.</p>` : ''

  const simulados = r.simulados.length
    ? `<table style="width:100%;border-collapse:collapse">${r.simulados.map((s) => linha(`${dataBR(s.data)} · ${s.nome}`, s.acertos != null ? `${s.acertos}/${s.total} acertos${s.redacao ? ` · redação ${s.redacao}` : ''}` : 'aguardando correção')).join('')}</table>`
    : '<p style="color:#5d6a63;font-size:14px;margin:0">Nenhum simulado neste período.</p>'
  const areas = r.areas.length
    ? `<table style="width:100%;border-collapse:collapse">${r.areas.map((a) => linha(AREAS[a.area] || a.area, `${pct(a.a, a.n)}% de acerto <span style="color:#5d6a63;font-weight:normal">(${n(a.n)} questões)</span>`)).join('')}</table>`
    : ''
  const comentario = r.mentoria.comentario
    ? secao('💬 Palavra do mentor', `<div style="background:#0f3a2c;color:#f2efe6;border-radius:16px;padding:16px 18px;font-size:15px;line-height:1.55;white-space:pre-wrap">${esc(r.mentoria.comentario)}${r.mentor ? `<div style="color:#d6f36b;font-size:13px;margin-top:10px">— ${esc(r.mentor)}</div>` : ''}</div>`)
    : ''

  return `<div style="background:#f7f2e8;padding:22px 10px;font-family:Arial,Helvetica,sans-serif;color:#14231d">
  <div style="max-width:600px;margin:auto;background:#fffdf8;border:2px solid #14231d;border-radius:22px;overflow:hidden">
    <div style="background:#0f3a2c;padding:22px 24px">
      <div style="color:#d6f36b;font-size:12px;font-weight:bold;letter-spacing:.1em">ASSESSORIA J&amp;C · RELATÓRIO PARA A FAMÍLIA</div>
      <h1 style="margin:8px 0 2px;color:#f7f2e8;font-size:24px">${esc(r.aluno.nome)}</h1>
      <div style="color:#c9d6cf;font-size:14px">${esc(nomePeriodo(periodo))}${r.mentor ? ` · mentor(a): ${esc(r.mentor)}` : ''}</div>
    </div>
    <div style="padding:20px 18px 24px">
      <p style="margin:0 0 14px;font-size:15px;line-height:1.5">${responsavel ? `Olá, ${esc(responsavel)}! ` : 'Olá! '}Este é o resumo do que ${esc(primeiro)} fez na plataforma de estudos da Assessoria J&amp;C.</p>
      ${secao('📚 No período', `<table style="width:100%;border-collapse:collapse"><tr>
        ${kpi(n(q.mes), 'questões resolvidas', delta === null ? '' : `${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)}% em relação ao mês anterior`)}
        ${kpi(acertoMes === null ? '—' : `${acertoMes}%`, 'de acerto')}
      </tr><tr>
        ${kpi(horas(t.plataforma_mes_min), 'na plataforma', t.estudo_mes_min ? `${horas(t.estudo_mes_min)} de estudo cronometrado` : '')}
        ${kpi(`${c.dias_estudo_mes}`, 'dias de estudo', `de ${c.dias_no_periodo} dias do período`)}
      </tr></table>${ultimos}`)}
      ${secao(`🗓️ No ano de ${r.periodo.ano}`, `<table style="width:100%;border-collapse:collapse">
        ${linha('Questões resolvidas', n(q.ano))}
        ${linha('Acerto geral', acertoAno === null ? '—' : `${acertoAno}%`)}
        ${linha('Tempo na plataforma', horas(t.plataforma_ano_min))}
        ${t.estudo_ano_min ? linha('Estudo cronometrado (Hora do foco)', horas(t.estudo_ano_min)) : ''}
        ${linha('Redações enviadas', n(r.redacoes.ano))}
      </table>`)}
      ${secao('🔥 Constância e rotina', `<table style="width:100%;border-collapse:collapse">
        ${linha('Dias seguidos estudando (agora)', `${c.ofensiva_atual} ${c.ofensiva_atual === 1 ? 'dia' : 'dias'}`)}
        ${linha('Recorde de dias seguidos', `${c.ofensiva_recorde} dias`)}
        ${h.previstos ? linha('Horário de estudos cumprido', `${cumprido}% <span style="color:#5d6a63;font-weight:normal">(${h.feitos} de ${h.previstos} blocos)</span>`) : ''}
        ${linha('Aulas e mentorias no período', n(r.mentoria.aulas))}
      </table>`)}
      ${areas ? secao('🎯 Acerto por área (banco de questões)', areas) : ''}
      ${secao('🏁 Simulados', simulados)}
      ${secao('✍️ Redação e revisão', `<table style="width:100%;border-collapse:collapse">
        ${linha('Redações enviadas no período', n(r.redacoes.enviadas))}
        ${r.redacoes.media ? linha('Nota média das corrigidas', `${r.redacoes.media} / 1000`) : ''}
        ${linha('Erros anotados no caderno', n(r.erros.novos))}
        ${linha('Revisões de erros feitas', n(r.erros.revisoes))}
      </table>`)}
      ${comentario}
      <p style="margin:26px 0 0;font-size:13px;color:#5d6a63;line-height:1.5">Os números vêm direto da plataforma: questões do banco, simulados e cartões-resposta, tempo com o site aberto e o cronômetro de estudo. Dúvidas? É só responder este e-mail.</p>
    </div>
  </div>
  <p style="text-align:center;color:#5d6a63;font-size:12px;margin-top:14px">Assessoria J&amp;C · <a href="${SITE}" style="color:#1f5f4a">${SITE.replace(/^https?:\/\//, '')}</a></p>
</div>`
}

export function textoDoRelatorio(r, periodo) {
  const q = r.questoes
  return `Relatório de ${r.aluno.nome} — ${nomePeriodo(periodo)}\n\nQuestões no período: ${q.mes} (acerto ${pct(q.mes_acertos, q.mes_corrigidas) ?? '—'}%)\nQuestões no ano: ${q.ano}\nTempo na plataforma no período: ${horas(r.tempo.plataforma_mes_min)}\nDias de estudo: ${r.constancia.dias_estudo_mes}\n\n${r.mentoria.comentario ? `Palavra do mentor: ${r.mentoria.comentario}\n\n` : ''}Assessoria J&C — ${SITE}`
}

// Monta e envia o relatório de um aluno para o responsável; registra no histórico
export async function enviarRelatorio(admin, alunoId, { automatico = true, hoje = hojeBrasil() } = {}) {
  const { data: resp } = await admin.from('responsaveis').select('*').eq('aluno_id', alunoId).maybeSingle()
  if (!resp?.email) return { ok: false, erro: 'Cadastre o e-mail do responsável primeiro.' }
  const periodo = periodoPara(hoje)
  const { data: r, error } = await admin.rpc('relatorio_pais', { p_aluno: alunoId, p_ini: periodo.ini, p_fim: periodo.fim, p_dias: diasDaFrequencia(resp.frequencia) })
  if (error || !r) return { ok: false, erro: 'Não foi possível montar o relatório: ' + (error?.message || 'aluno não encontrado') }
  const para = [resp.email, resp.email2].filter(Boolean)
  const { data: aluno } = await admin.from('perfis').select('mentor_id').eq('id', alunoId).maybeSingle()
  const { data: mentor } = aluno?.mentor_id ? await admin.from('perfis').select('email').eq('id', aluno.mentor_id).maybeSingle() : { data: null }
  const env = await enviarEmail({
    para,
    assunto: `Relatório de ${String(r.aluno.nome).split(' ')[0]} — ${nomePeriodo(periodo)} · Assessoria J&C`,
    html: htmlDoRelatorio(r, periodo, resp.nome),
    texto: textoDoRelatorio(r, periodo),
    responderPara: mentor?.email || '',
  })
  await admin.from('relatorios_enviados').insert({ aluno_id: alunoId, para: para.join(', '), referencia: nomePeriodo(periodo), automatico, ok: env.ok, erro: env.erro || null })
  return env.ok ? { ok: true, para: para.join(', '), referencia: nomePeriodo(periodo) } : { ok: false, erro: env.erro }
}

// Chamado uma vez por dia pelo agendamento do Vercel
export async function enviarRelatoriosDoDia(admin) {
  const hoje = hojeBrasil()
  const { data: lista } = await admin.from('responsaveis').select('aluno_id, frequencia, dia, ativo').eq('ativo', true)
  const devidos = (lista ?? []).filter((x) => enviaHoje(x, hoje))
  let enviados = 0, falhas = 0, pulados = 0
  for (const x of devidos) {
    const { data: ja } = await admin.from('relatorios_enviados').select('id').eq('aluno_id', x.aluno_id).eq('automatico', true).eq('ok', true)
      .gte('enviado_em', new Date(`${hoje}T00:00:00-03:00`).toISOString()).limit(1)
    if (ja?.length) { pulados++; continue }
    const { data: aluno } = await admin.from('perfis').select('suspenso').eq('id', x.aluno_id).maybeSingle()
    if (!aluno || aluno.suspenso) { pulados++; continue }
    const r = await enviarRelatorio(admin, x.aluno_id, { automatico: true, hoje })
    if (r.ok) enviados++; else falhas++
  }
  return { devidos: devidos.length, enviados, falhas, pulados }
}
