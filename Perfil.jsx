import { FormMentor } from './Mentores'
import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import { enviarFoto, removerFoto } from './foto'
import Avatar from './Avatar'

export default function Perfil({ perfil, onAtualizado, onTrocarSenha, onFechar }) {
  const [nome, setNome] = useState(perfil.nome || '')
  const [foto, setFoto] = useState(perfil.foto_url || null)
  const [enviando, setEnviando] = useState(false)
  const [salvandoNome, setSalvandoNome] = useState(false)
  const [msg, setMsg] = useState({ tipo: '', texto: '' })
  const seletor = useRef(null)

  const suporta = 'foto_url' in perfil // perfil.sql já foi rodado?

  async function escolherFoto(e) {
    const arquivo = e.target.files?.[0]
    e.target.value = ''
    if (!arquivo) return
    setEnviando(true)
    setMsg({ tipo: '', texto: '' })
    try {
      const url = await enviarFoto(perfil.id, arquivo)
      setFoto(url)
      onAtualizado({ foto_url: url })
      setMsg({ tipo: 'ok', texto: 'Foto atualizada!' })
    } catch (err) {
      setMsg({ tipo: 'erro', texto: err.message })
    }
    setEnviando(false)
  }

  async function tirarFoto() {
    if (!confirm('Remover sua foto de perfil?')) return
    setEnviando(true)
    try {
      await removerFoto(perfil.id)
      setFoto(null)
      onAtualizado({ foto_url: null })
      setMsg({ tipo: 'ok', texto: 'Foto removida.' })
    } catch (err) {
      setMsg({ tipo: 'erro', texto: err.message })
    }
    setEnviando(false)
  }

  async function salvarNome(e) {
    e.preventDefault()
    const limpo = nome.trim()
    if (!limpo) return setMsg({ tipo: 'erro', texto: 'O nome não pode ficar vazio.' })
    setSalvandoNome(true)
    const { error } = await supabase.from('perfis').update({ nome: limpo }).eq('id', perfil.id)
    setSalvandoNome(false)
    if (error) return setMsg({ tipo: 'erro', texto: 'Não foi possível salvar o nome: ' + error.message })
    onAtualizado({ nome: limpo })
    setMsg({ tipo: 'ok', texto: 'Nome salvo!' })
  }

  return (
    <div className="fundo-modal" onClick={onFechar}>
      <div className="cartao modal modal-perfil" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="titulo-perfil">
        <div className="modal-topo">
          <h2 id="titulo-perfil">Meu perfil</h2>
          <button className="botao fantasma pequeno" onClick={onFechar} aria-label="Fechar">✕</button>
        </div>

        <div className="perfil-foto">
          <div className={enviando ? 'perfil-avatar enviando' : 'perfil-avatar'}>
            <Avatar src={foto} nome={nome || perfil.email} tamanho={112} />
          </div>
          {suporta ? (
            <div className="perfil-foto-acoes">
              <input ref={seletor} type="file" accept="image/*" onChange={escolherFoto} hidden />
              <button className="botao primario pequeno" onClick={() => seletor.current?.click()} disabled={enviando}>
                {enviando ? 'Enviando…' : foto ? 'Trocar foto' : 'Colocar foto'}
              </button>
              {foto && !enviando && (
                <button className="botao fantasma pequeno" onClick={tirarFoto}>Remover</button>
              )}
            </div>
          ) : (
            <p className="suave pequeno centro">A troca de foto ainda não foi ativada pelo mentor.</p>
          )}
        </div>

        <form className="form-coluna" onSubmit={salvarNome}>
          <label>
            Nome
            <div className="linha-campo">
              <input value={nome} maxLength={80} onChange={(e) => { setNome(e.target.value); setMsg({ tipo: '', texto: '' }) }} />
              {nome.trim() !== (perfil.nome || '') && (
                <button className="botao primario pequeno" disabled={salvandoNome}>{salvandoNome ? 'Salvando…' : 'Salvar'}</button>
              )}
            </div>
          </label>
        </form>

        <p className="suave pequeno perfil-email">E-mail de acesso: {perfil.email}</p>

        {'mostrar_contagem' in perfil && (
          <label className="caixa-marcar">
            <input
              type="checkbox"
              checked={perfil.mostrar_contagem !== false}
              onChange={async (e) => {
                const v = e.target.checked
                onAtualizado({ mostrar_contagem: v })
                await supabase.from('perfis').update({ mostrar_contagem: v }).eq('id', perfil.id)
              }}
            />
            <span>Mostrar a contagem regressiva do ENEM</span>
          </label>
        )}

        {(perfil.papel === 'mentor' || perfil.papel === 'ceo') && 'whatsapp' in perfil && (
          <WhatsappMentor perfil={perfil} onAtualizado={onAtualizado} />
        )}

        {msg.texto && <p className={msg.tipo === 'erro' ? 'erro' : 'aviso-ok'} role="status">{msg.texto}</p>}

        {(perfil.papel === 'mentor' || perfil.papel === 'ceo') && 'vitrine' in perfil && (
          <VitrineMentor perfil={perfil} onAtualizado={onAtualizado} />
        )}

        {perfil.papel === 'aluno' && <MeusDados perfil={perfil} />}

        <div className="linha-botoes perfil-rodape">
          <button className="botao fantasma" onClick={onTrocarSenha}>🔒 Trocar senha</button>
          <button className="botao" onClick={onFechar}>Fechar</button>
        </div>
      </div>
    </div>
  )
}

// WhatsApp do mentor: é para onde vai o botão "Precisa de ajuda?" dos seus alunos
function WhatsappMentor({ perfil, onAtualizado }) {
  const [zap, setZap] = useState(perfil.whatsapp || '')
  const [estado, setEstado] = useState('')
  async function salvar(e) {
    e.preventDefault()
    const limpo = zap.replace(/\D/g, '')
    if (limpo && (limpo.length < 10 || limpo.length > 13)) return setEstado('Coloque o número com DDD, por exemplo (84) 99999-9999.')
    setEstado('Salvando…')
    const { error } = await supabase.from('perfis').update({ whatsapp: limpo }).eq('id', perfil.id)
    if (error) return setEstado('Não foi possível salvar: ' + error.message)
    onAtualizado({ whatsapp: limpo })
    setEstado('Salvo! O botão de ajuda dos seus alunos abre este número.')
  }
  return (
    <form className="form-coluna" onSubmit={salvar}>
      <label>
        Seu WhatsApp (botão de ajuda dos alunos)
        <div className="linha-campo">
          <input value={zap} inputMode="tel" placeholder="(84) 99999-9999" onChange={(e) => { setZap(e.target.value); setEstado('') }} />
          {zap.replace(/\D/g, '') !== (perfil.whatsapp || '') && <button className="botao primario pequeno">Salvar</button>}
        </div>
      </label>
      {estado && <p className="suave pequeno" role="status">{estado}</p>}
    </form>
  )
}

// O que aparece na página de apresentação e na escolha do assessor
function VitrineMentor({ perfil, onAtualizado }) {
  return (
    <div className="vitrine-form">
      <div>
        <h3>Página de mentores</h3>
        <p className="suave pequeno">O que pais e futuros alunos veem na página de apresentação, junto com a sua foto. A página mostra só a sua idade, nunca a data.</p>
      </div>
      <FormMentor mentor={perfil} mostrarNome={false} onSalvo={onAtualizado} />
    </div>
  )
}

// LGPD: o aluno baixa uma cópia dos seus dados e pede correção ou exclusão
const STATUS = { aberta: 'em análise', concluida: 'concluído', recusada: 'recusado' }
const TIPOS = { exclusao: 'Exclusão da conta', correcao: 'Correção de dados', informacao: 'Informação' }
function MeusDados({ perfil }) {
  const [pedidos, setPedidos] = useState([])
  const [msg, setMsg] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const carregar = () => supabase.from('solicitacoes_privacidade').select('tipo, status, resposta, criado_em').eq('aluno_id', perfil.id).order('criado_em', { ascending: false }).limit(5).then(({ data }) => setPedidos(data ?? []))
  useEffect(() => { carregar() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function baixar() {
    setOcupado(true)
    const { data, error } = await supabase.rpc('meus_dados')
    setOcupado(false)
    if (error) return setMsg('Não foi possível gerar o arquivo agora.')
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `meus-dados-assessoria-jc-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 3000)
    setMsg('Pronto! O arquivo com os seus dados foi baixado.')
  }
  async function pedir(tipo) {
    const texto = tipo === 'exclusao'
      ? window.prompt('Tem certeza? A exclusão apaga a sua conta e o seu histórico de estudos. Se quiser, conte o motivo:', '')
      : window.prompt(tipo === 'correcao' ? 'Qual dado está errado e qual é o certo?' : 'O que você quer saber sobre os seus dados?', '')
    if (texto === null) return
    const { error } = await supabase.rpc('solicitar_privacidade', { p_tipo: tipo, p_mensagem: texto })
    setMsg(error ? (error.message.includes('vários pedidos') ? error.message : 'Não foi possível enviar o pedido.') : 'Pedido enviado. A equipe responde em até 15 dias.')
    carregar()
  }
  return (
    <details className="meus-dados">
      <summary>🔐 Meus dados e privacidade</summary>
      <p className="suave pequeno">Pela LGPD, você pode ver, corrigir, baixar ou pedir a exclusão dos seus dados. <a href="/privacidade" target="_blank" rel="noreferrer">Política de Privacidade</a></p>
      <div className="linha-botoes" style={{ justifyContent: 'flex-start' }}>
        <button className="botao pequeno" onClick={baixar} disabled={ocupado}>{ocupado ? 'Gerando…' : '⬇ Baixar meus dados'}</button>
        <button className="botao pequeno" onClick={() => pedir('correcao')}>Corrigir um dado</button>
        <button className="botao fantasma pequeno" onClick={() => pedir('exclusao')}>Pedir exclusão da conta</button>
      </div>
      {msg && <p className="suave pequeno" role="status">{msg}</p>}
      {pedidos.length > 0 && (
        <ul className="meus-pedidos">
          {pedidos.map((p, i) => <li key={i}><b>{TIPOS[p.tipo]}</b> · {new Date(p.criado_em).toLocaleDateString('pt-BR')} · {STATUS[p.status]}{p.resposta ? ` — ${p.resposta}` : ''}</li>)}
        </ul>
      )}
    </details>
  )
}
