// Relatório para os pais: "Enviar agora" (mentor do aluno ou CEO) e prévia do e-mail.
// O envio automático do dia roda junto do agendamento diário (api/cobranca-automatica.js).
import { createClient } from '@supabase/supabase-js'
import { enviarRelatorio, htmlDoRelatorio, periodoPara, diasDaFrequencia } from './_relatorio.js'

const URL_SUPABASE = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
const CHAVE_SECRETA = process.env.SUPABASE_SERVICE_ROLE_KEY
const responder = (res, status, corpo) => res.status(status).json(corpo)
const uuidValido = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v || ''))

export default async function handler(req, res) {
  if (req.method !== 'POST') return responder(res, 405, { erro: 'Método não permitido.' })
  if (!URL_SUPABASE || !CHAVE_SECRETA) return responder(res, 500, { erro: 'Falta a variável SUPABASE_SERVICE_ROLE_KEY no Vercel.' })
  const admin = createClient(URL_SUPABASE, CHAVE_SECRETA, { auth: { persistSession: false, autoRefreshToken: false } })

  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return responder(res, 401, { erro: 'Faça login de novo.' })
  const { data: du } = await admin.auth.getUser(token)
  if (!du?.user) return responder(res, 401, { erro: 'Sessão expirada. Faça login de novo.' })
  const { data: eu } = await admin.from('perfis').select('id, papel').eq('id', du.user.id).single()

  let corpo = req.body
  if (typeof corpo === 'string') { try { corpo = JSON.parse(corpo) } catch { corpo = {} } }
  corpo = corpo || {}
  if (!uuidValido(corpo.aluno_id)) return responder(res, 400, { erro: 'Aluno não informado.' })

  // só o CEO ou o mentor do aluno
  const { data: aluno } = await admin.from('perfis').select('id, papel, mentor_id').eq('id', corpo.aluno_id).maybeSingle()
  if (!aluno || aluno.papel !== 'aluno') return responder(res, 404, { erro: 'Aluno não encontrado.' })
  if (!(eu?.papel === 'ceo' || (eu?.papel === 'mentor' && aluno.mentor_id === eu.id))) return responder(res, 403, { erro: 'Só o mentor do aluno ou o CEO pode fazer isso.' })

  try {
    if (corpo.acao === 'enviar') {
      const r = await enviarRelatorio(admin, aluno.id, { automatico: false })
      return responder(res, r.ok ? 200 : 400, r)
    }
    if (corpo.acao === 'previa') {
      const { data: resp } = await admin.from('responsaveis').select('nome, frequencia').eq('aluno_id', aluno.id).maybeSingle()
      const periodo = periodoPara()
      const { data: r, error } = await admin.rpc('relatorio_pais', { p_aluno: aluno.id, p_ini: periodo.ini, p_fim: periodo.fim, p_dias: diasDaFrequencia(resp?.frequencia) })
      if (error || !r) return responder(res, 400, { erro: 'Não foi possível montar o relatório.' })
      return responder(res, 200, { html: htmlDoRelatorio(r, periodo, resp?.nome || '') })
    }
    return responder(res, 400, { erro: 'Ação desconhecida.' })
  } catch (e) {
    return responder(res, 500, { erro: 'Erro inesperado: ' + (e?.message || e) })
  }
}
