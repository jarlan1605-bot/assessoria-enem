// Função do Vercel: cria contas, redefine senhas e remove contas.
// O CEO faz tudo. O mentor só cadastra alunos para si mesmo e troca a senha dos próprios alunos.
// A chave secreta fica SÓ aqui no servidor (variável SUPABASE_SERVICE_ROLE_KEY no Vercel) e nunca vai para o navegador.
import { createClient } from '@supabase/supabase-js'
import { enviarBoasVindas } from './_email.js'

const URL_SUPABASE = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const CHAVE_SECRETA = process.env.SUPABASE_SERVICE_ROLE_KEY

const responder = (res, status, corpo) => res.status(status).json(corpo)
const emailValido = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)

// Mesma regra de senha do site (senha.js)
function problemaSenha(s) {
  s = String(s || '')
  if (s.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.'
  if (!/[A-Za-zÀ-ÿ]/.test(s) || !/\d/.test(s)) return 'Use letras e números na senha.'
  if (/^(.)\1+$/.test(s) || /^(12345678|password|senha123|abc12345|qwerty12)/i.test(s)) return 'Essa senha é fácil demais de adivinhar.'
  return ''
}
const auditar = (admin, quem, acao, alvo, detalhe = {}) => admin.from('auditoria').insert({ quem, acao, alvo, detalhe }).then(() => {}, () => {})

export default async function handler(req, res) {
  if (req.method !== 'POST') return responder(res, 405, { erro: 'Método não permitido.' })
  if (!URL_SUPABASE || !CHAVE_SECRETA) {
    return responder(res, 500, { erro: 'Falta configurar a variável SUPABASE_SERVICE_ROLE_KEY no Vercel.' })
  }

  const admin = createClient(URL_SUPABASE, CHAVE_SECRETA, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // 1) Quem está pedindo? Precisa estar logado e ser CEO ou mentor.
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return responder(res, 401, { erro: 'Faça login de novo.' })
  const { data: dadosUsuario, error: erroUsuario } = await admin.auth.getUser(token)
  const quem = dadosUsuario?.user
  if (erroUsuario || !quem) return responder(res, 401, { erro: 'Sessão expirada. Faça login de novo.' })

  const { data: eu } = await admin.from('perfis').select('papel').eq('id', quem.id).single()
  const ehCeo = eu?.papel === 'ceo'
  if (!ehCeo && eu?.papel !== 'mentor') return responder(res, 403, { erro: 'Só a equipe pode fazer isso.' })

  let corpo = req.body
  if (typeof corpo === 'string') {
    try { corpo = JSON.parse(corpo) } catch { corpo = {} }
  }
  corpo = corpo || {}

  try {
    // 2) Criar mentor ou aluno
    if (corpo.acao === 'criar') {
      const email = String(corpo.email || '').trim().toLowerCase()
      const senha = String(corpo.senha || '')
      const nome = String(corpo.nome || '').trim().slice(0, 80)
      const papel = corpo.papel === 'mentor' ? 'mentor' : 'aluno'
      if (papel === 'mentor' && !ehCeo) return responder(res, 403, { erro: 'Só o CEO pode cadastrar mentores.' })

      if (!nome) return responder(res, 400, { erro: 'Coloque o nome.' })
      if (!emailValido(email)) return responder(res, 400, { erro: 'E-mail inválido.' })
      if (problemaSenha(senha)) return responder(res, 400, { erro: problemaSenha(senha) })

      let mentorId = null
      if (papel === 'aluno') {
        mentorId = ehCeo ? corpo.mentor_id || quem.id : quem.id // o mentor cadastra sempre para si
        const { data: mentor } = await admin.from('perfis').select('papel').eq('id', mentorId).single()
        if (!mentor || !['mentor', 'ceo'].includes(mentor.papel)) {
          return responder(res, 400, { erro: 'Mentor responsável inválido.' })
        }
      }

      const { data: criado, error } = await admin.auth.admin.createUser({
        email,
        password: senha,
        email_confirm: true,
        user_metadata: { nome, trocar_senha: true }, // pede uma senha nova no primeiro acesso
      })
      if (error) {
        const ja = /already|registered|exists/i.test(error.message)
        return responder(res, 400, { erro: ja ? 'Já existe uma conta com esse e-mail.' : 'Não foi possível criar: ' + error.message })
      }

      const id = criado.user.id
      const dados = { nome, email, papel, mentor_id: mentorId }
      const limite = Number(corpo.limite_mensal)
      if (papel === 'aluno' && Number.isFinite(limite) && limite >= 0 && limite <= 60) dados.limite_mensal = limite
      const turma = Number(corpo.turma)
      if (papel === 'aluno' && Number.isInteger(turma) && turma >= 2020 && turma <= 2100) dados.turma = turma

      // o perfil é criado automaticamente junto com a conta; aqui completamos os dados
      const { error: erroPerfil } = await admin.from('perfis').upsert({ id, ...dados })
      if (erroPerfil) {
        await admin.auth.admin.deleteUser(id)
        return responder(res, 500, { erro: 'Não foi possível salvar o perfil: ' + erroPerfil.message })
      }
      let mentorNome = ''
      if (papel === 'aluno' && mentorId) {
        const { data: m } = await admin.from('perfis').select('nome').eq('id', mentorId).single()
        mentorNome = m?.nome || ''
      }
      await auditar(admin, quem.id, 'conta:criou_' + papel, id, { email })
      const emailEnviado = await enviarBoasVindas({ para: email, nome, email, senha, papel, assessor: mentorNome })
      return responder(res, 200, { ok: true, id, emailEnviado })
    }

    // 3) Redefinir senha de alguém
    if (corpo.acao === 'senha') {
      const senha = String(corpo.senha || '')
      if (!corpo.id) return responder(res, 400, { erro: 'Pessoa não informada.' })
      if (problemaSenha(senha)) return responder(res, 400, { erro: problemaSenha(senha) })
      if (!ehCeo) {
        const { data: alvo } = await admin.from('perfis').select('papel, mentor_id').eq('id', corpo.id).single()
        if (alvo?.papel !== 'aluno' || alvo.mentor_id !== quem.id) {
          return responder(res, 403, { erro: 'Você só pode trocar a senha dos seus alunos.' })
        }
      }
      const { error } = await admin.auth.admin.updateUserById(corpo.id, { password: senha, user_metadata: { trocar_senha: true } })
      if (error) return responder(res, 400, { erro: 'Não foi possível trocar a senha: ' + error.message })
      await auditar(admin, quem.id, 'conta:redefiniu_senha', corpo.id)
      return responder(res, 200, { ok: true })
    }

    // 4) Remover conta (apaga horário e simulados do aluno)
    if (corpo.acao === 'excluir') {
      if (!ehCeo) return responder(res, 403, { erro: 'Só o CEO pode remover contas.' })
      if (!corpo.id) return responder(res, 400, { erro: 'Pessoa não informada.' })
      if (corpo.id === quem.id) return responder(res, 400, { erro: 'Você não pode remover a própria conta.' })
      const { data: alvo } = await admin.from('perfis').select('papel').eq('id', corpo.id).single()
      if (alvo?.papel === 'ceo') return responder(res, 400, { erro: 'Não é possível remover um CEO por aqui.' })
      const { data: dadosAlvo } = await admin.from('perfis').select('email, papel').eq('id', corpo.id).maybeSingle()
      const { error } = await admin.auth.admin.deleteUser(corpo.id)
      if (error) return responder(res, 400, { erro: 'Não foi possível remover: ' + error.message })
      await auditar(admin, quem.id, 'conta:removeu_' + (dadosAlvo?.papel || 'conta'), null, { conta_removida: corpo.id })
      return responder(res, 200, { ok: true })
    }

    return responder(res, 400, { erro: 'Ação desconhecida.' })
  } catch (e) {
    return responder(res, 500, { erro: 'Erro inesperado: ' + (e?.message || e) })
  }
}
