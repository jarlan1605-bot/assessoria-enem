import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import Hero3D from './Hero3D'
import { NOME_SITE, NOME_MENTOR, NOME_SOCIA, FOTO_SOCIA, WHATSAPP_SOCIA, INSTAGRAM_SOCIA, INSTAGRAM, FOTO_PERFIL, FOTOS_AULAS } from './constants'
import Avatar from './Avatar'
import FormInteresse from './Interesse'
import InscricaoRetorno from './InscricaoRetorno'
import { SecoesAssessoria, FAQ_ASSESSORIA } from './Assessoria2027'

const PADRAO = {
  titulo: 'Sua aprovação com um plano feito para você',
  subtitulo: 'Mentoria para o ENEM com horário de estudos personalizado, simulados acompanhados de perto e aulas individuais.',
  whatsapp: '',
  instagram: INSTAGRAM,
  planos: [],
  numeros: [],
}



const PAIS = [
  ['📊', 'Você acompanha a evolução', 'Notas dos simulados, metas e horário ficam na plataforma, com relatório mensal em PDF.'],
  ['🤝', 'Ele não estuda sozinho', 'Tem alguém acompanhando de perto, e você não precisa ficar cobrando todo dia.'],
  ['🧭', 'Rotina e calma', 'Um plano claro diminui a ansiedade: ele sabe o que estudar e por quê.'],
]

// Dúvidas: as mesmas da página /assessoria, com o pagamento explicado pela inscrição desta página
const FAQ = [
  ...FAQ_ASSESSORIA.map(([p, r]) => (p.startsWith('Como funciona o pagamento')
    ? [p, 'Pela inscrição aqui na página: Pix, cartão de crédito (com parcelamento) ou boleto, pelo Mercado Pago. Se preferir, chama no direct que a gente explica os detalhes.']
    : [p, r])),
  ['Como são os atendimentos?', 'Online e ao vivo, marcados pela própria plataforma, com mensagens todos os dias entre um encontro e outro.'],
]

const FAIXA = ['Horário sob medida', 'Simulados', 'Mentor individual', 'Aulas ao vivo', 'Caderno de erros', 'Metas por área']

export function linkWhatsApp(numero, texto) {
  const n = (numero || '').replace(/\D/g, '')
  if (!n) return null
  return `https://wa.me/${n.length <= 11 ? '55' + n : n}?text=${encodeURIComponent(texto)}`
}

// Divide o título para destacar as últimas palavras em itálico
function partesTitulo(titulo) {
  const palavras = titulo.trim().split(/\s+/)
  if (palavras.length < 4) return [titulo, '']
  const n = Math.min(3, Math.ceil(palavras.length / 3))
  return [palavras.slice(0, -n).join(' '), palavras.slice(-n).join(' ')]
}

export default function Landing({ onEntrar }) {
  const [cfg, setCfg] = useState(PADRAO)
  const [depoimentos, setDepoimentos] = useState([])
  const [mentores, setMentores] = useState([])
  // assessor escolhido no botão "Quero estudar com..." (vai junto com a inscrição)
  const [assessor, setAssessor] = useState(() => { try { return JSON.parse(localStorage.getItem('inscricaoJC_assessor') || 'null') } catch { return null } })
  function escolherAssessor(m) {
    const a = { id: m.id, nome: m.nome }
    setAssessor(a)
    try { localStorage.setItem('inscricaoJC_assessor', JSON.stringify(a)) } catch { /* sem armazenamento */ }
    document.getElementById('interesse')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  function tirarAssessor() {
    setAssessor(null)
    try { localStorage.removeItem('inscricaoJC_assessor') } catch { /* sem armazenamento */ }
  }
  // volta do Mercado Pago: ?inscricao=<id>
  const [inscricao, setInscricao] = useState(() => new URLSearchParams(window.location.search).get('inscricao'))

  useEffect(() => {
    supabase.from('site_config').select('*').eq('id', 1).maybeSingle().then(({ data }) => {
      if (data) setCfg({ ...PADRAO, ...Object.fromEntries(Object.entries(data).filter(([, v]) => v !== '' && v !== null)) })
    })
    supabase.from('depoimentos').select('*').eq('publicado', true).order('ordem').order('criado_em').then(({ data }) => setDepoimentos(data ?? []))
    supabase.rpc('mentores_publicos').then(({ data }) => setMentores(data ?? []))
  }, [])

  // Link do Instagram (?vagas ou #interesse): rola direto até o formulário de 2027
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('vagas') && window.location.hash !== '#interesse') return
    const t = setTimeout(() => document.getElementById('interesse')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 400)
    return () => clearTimeout(t)
  }, [])

  const arroba = cfg.instagram ? cfg.instagram.replace('@', '') : ''
  const insta = arroba ? `https://ig.me/m/${arroba}` : null
  const perfilInsta = arroba ? `https://instagram.com/${arroba}` : null
  const [inicio, destaque] = partesTitulo(cfg.titulo)

  const msgWpp = `Oi! Quero saber mais sobre a ${NOME_SITE} para 2027`
  const wpp2027 = linkWhatsApp(cfg.whatsapp, msgWpp)
  const contato = wpp2027 || insta
  const wppClara = linkWhatsApp(WHATSAPP_SOCIA, msgWpp)

  return (
    <div className="lp">
      <header className="lp-topo">
        <div className="lp-marca">
          <span className="lp-marca-duo" aria-hidden="true">
            <img src={FOTO_PERFIL} alt="" />
            <img src={FOTO_SOCIA} alt="" />
          </span>
          <strong>{NOME_SITE}</strong>
        </div>
        <div className="lp-topo-acoes">
          <a className="lp-link lp-topo-link" href="#o-que-voce-recebe">O que você recebe</a>
          <a className="lp-link lp-topo-link" href="#interesse">Vagas 2027</a>
          <button className="lp-botao lp-botao-pequeno" onClick={onEntrar}>Área do aluno</button>
        </div>
      </header>

      {/* 1. Dor primeiro */}
      <section className="lp-hero">
        <div className="lp-hero-texto">
          <span className="lp-etiqueta">✦ Mentoria individual para o ENEM</span>
          <h1>
            {inicio} {destaque && <em>{destaque}</em>}
          </h1>
          <p className="lp-sub">{cfg.subtitulo}</p>
          <div className="lp-ctas">
            {contato && <a className="lp-botao lp-botao-cheio" href={contato} target="_blank" rel="noreferrer">Quero conhecer a mentoria →</a>}
            <a className="lp-botao lp-botao-contorno" href="#interesse">Vagas 2027</a>
          </div>
          <button className="lp-link" onClick={onEntrar}>Já sou aluno · entrar →</button>
        </div>
        <Hero3D />
      </section>

      {/* 2. Números */}
      {cfg.numeros?.length > 0 && (
        <section className="lp-numeros-bloco" aria-label="Números da mentoria">
          <p className="lp-numeros-titulo">A mentoria em números · resultados dos alunos</p>
          <div className="lp-numeros-faixa">
          {cfg.numeros.map((n, i) => (
            <div key={i}><strong>{n.valor}</strong><span>{n.rotulo}</span></div>
          ))}
          </div>
        </section>
      )}

      {/* 3. Antes × depois */}
      <AntesDepois depoimentos={depoimentos} />

      {/* 4. Depoimentos */}
      <Feedbacks depoimentos={depoimentos} />

      {/* 5. O que você recebe (o mesmo conteúdo da página /assessoria) */}
      <div className="as as-embutido" id="o-que-voce-recebe">
        <SecoesAssessoria />
      </div>

      {mentores.length > 0 && (
        <section className="lp-secao" id="mentores">
          <div className="lp-cabeca">
            <span className="lp-kicker">Equipe</span>
            <h2>Conheça os <em>mentores</em></h2>
          </div>
          <div className="lp-mentores">
            {mentores.map((m) => {
              const primeiro = (m.nome || '').split(' ')[0]
              return (
                <article key={m.id} className="lp-mentor">
                  <div className="lp-mentor-foto">
                    {m.foto_url ? <img src={m.foto_url} alt={m.nome} loading="lazy" /> : <span className="lp-mentor-inicial" aria-hidden="true">{primeiro.slice(0, 1)}</span>}
                    <span className={m.esgotado ? 'lp-vaga' : 'lp-vaga aberta'}>{m.esgotado ? 'Esgotado' : m.vagas != null ? (m.vagas - m.ocupadas === 1 ? '● Última vaga' : `● Restam ${m.vagas - m.ocupadas} vagas`) : '● Vagas abertas'}</span>
                  </div>
                  <div className="lp-mentor-corpo">
                    <h3>{m.nome}</h3>
                    {(m.idade || m.naturalidade) && (
                      <p className="lp-mentor-dados">{[m.idade && `${m.idade} anos`, m.naturalidade].filter(Boolean).join(' · ')}</p>
                    )}
                    {(m.aprovacao || m.especialidade || m.questoes_feitas > 0) && (
                      <p className="lp-mentor-feitos">
                        {m.aprovacao && <span>🎓 {m.aprovacao}</span>}
                        {m.especialidade && <span>⭐ Forte em {m.especialidade}</span>}
                        {m.questoes_feitas > 0 && <span>✍️ {Number(m.questoes_feitas).toLocaleString('pt-BR')} questões feitas</span>}
                      </p>
                    )}
                    {m.caracteristicas?.length > 0 && (
                      <ul className="lp-mentor-tags">{m.caracteristicas.map((c) => <li key={c}>{c}</li>)}</ul>
                    )}
                    {m.legenda && (
                      <blockquote className="lp-mentor-legenda">
                        “{m.legenda}”
                        <cite>— {primeiro}</cite>
                      </blockquote>
                    )}
                    {!m.esgotado && (
                      <button type="button" className="lp-botao lp-botao-cheio lp-mentor-cta" onClick={() => escolherAssessor(m)}>Quero estudar com {primeiro}</button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}

      {/* 7. Para os pais */}
      <section className="lp-secao">
        <div className="lp-pais">
          <div className="lp-cabeca">
            <span className="lp-kicker">Para os pais</span>
            <h2>Seu filho não estuda sozinho, <em>e você fica tranquilo</em></h2>
          </div>
          <div className="lp-pais-grade">
            {PAIS.map(([ic, t, d]) => (
              <div key={t} className="lp-pais-item">
                <span aria-hidden="true">{ic}</span>
                <strong>{t}</strong>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {FOTOS_AULAS.length > 0 && (
        <section className="lp-secao">
          <div className="lp-cabeca">
            <span className="lp-kicker">Por dentro das aulas</span>
            <h2>Estudar junto <em>dá resultado</em></h2>
          </div>
          <div className="lp-mural">
            {FOTOS_AULAS.map((src, i) => (
              <figure key={i} className={`lp-foto lp-foto-${i % 8}`}>
                <img src={src} alt="Aula da mentoria" loading="lazy" />
              </figure>
            ))}
          </div>
          {perfilInsta && (
            <div className="lp-centro">
              <a className="lp-botao lp-botao-contorno" href={perfilInsta} target="_blank" rel="noreferrer">Ver mais no Instagram @{arroba}</a>
            </div>
          )}
        </section>
      )}

      {/* 8. Planos */}
      {cfg.planos?.length > 0 && (
        <section className="lp-secao">
          <div className="lp-cabeca">
            <span className="lp-kicker">Planos</span>
            <h2>Escolha o <em>seu plano</em></h2>
          </div>
          <div className="lp-planos">
            {cfg.planos.map((p, i) => (
              <div key={i} className={p.destaque ? 'lp-plano destaque' : 'lp-plano'}>
                {p.destaque && cfg.planos.length > 1 && <span className="lp-plano-selo">Mais escolhido</span>}
                <h3>{p.nome}</h3>
                {p.preco && <div className="lp-preco">{p.preco}</div>}
                <ul>{(p.itens || []).map((it, k) => <li key={k}>{it}</li>)}</ul>
                {contato && <a className="lp-botao lp-botao-cheio" href={contato} target="_blank" rel="noreferrer">{p.preco ? 'Quero este plano' : 'Consultar valores'}</a>}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 9. Escassez verdadeira + lista */}
      <div className="lp-escassez">
        <strong>Atendemos poucos alunos para manter a qualidade.</strong> As vagas para 2027 são limitadas. Entre na lista para saber primeiro quando abrirem.
      </div>
      <FormInteresse assessor={assessor} onTirarAssessor={tirarAssessor} />

      {/* Parceria: curso do Adilson Júnior */}
      <ParceiroAdilson />

      {/* 10. Dúvidas */}
      <section className="lp-secao">
        <div className="lp-cabeca">
          <span className="lp-kicker">Dúvidas</span>
          <h2>Perguntas <em>frequentes</em></h2>
        </div>
        <div className="lp-faq">
          {FAQ.map(([p, r]) => (
            <details key={p}>
              <summary>{p}</summary>
              <p>{r}</p>
            </details>
          ))}
        </div>
      </section>

      {/* 11. Chamada final */}
      <section className="lp-final">
        <h2>O próximo resultado pode ser <em>o do seu filho</em></h2>
        <p>Chama a gente no WhatsApp que explicamos como funciona a mentoria de 2027.</p>
        <div className="lp-ctas lp-ctas-centro">
          {contato && <a className="lp-botao lp-botao-cheio" href={contato} target="_blank" rel="noreferrer">💬 Falar com a gente no WhatsApp</a>}
        </div>
      </section>

      <footer className="lp-rodape">
        <span>{NOME_SITE} · {NOME_MENTOR} & {NOME_SOCIA}</span>
        <button className="lp-link" onClick={onEntrar}>Área do aluno</button>
        <a className="lp-link" href="/privacidade">Política de Privacidade</a>
      </footer>

      {inscricao && (
        <InscricaoRetorno
          id={inscricao}
          onEntrar={() => { window.location.href = '/#entrar' }}
          onFechar={() => { setInscricao(null); window.history.replaceState(null, '', window.location.pathname) }}
        />
      )}

      {wppClara && (
        <a className="lp-zap-fixo" href={wppClara} target="_blank" rel="noreferrer" aria-label="Falar no WhatsApp">
          <span aria-hidden="true">💬</span><span className="lp-zap-texto">WhatsApp</span>
        </a>
      )}
    </div>
  )
}

// Junta, por aluno, cada evolução "Área: de X para Y" e a fala dele
function evolucoesPorAluno(depoimentos) {
  const alunos = []
  for (const d of depoimentos) {
    const areas = []
    for (const parte of String(d.resultado || '').split('·')) {
      const m = parte.match(/^\s*([^:]+):\s*de\s*(\d+)\s*para\s*(\d+)/i)
      if (m && Number(m[3]) > Number(m[2])) areas.push({ area: m[1].trim(), de: Number(m[2]), para: Number(m[3]) })
    }
    if (!areas.length) continue
    let a = alunos.find((x) => x.nome === d.nome)
    if (!a) alunos.push((a = { nome: d.nome, foto: d.foto_url, areas: [], fala: '' }))
    a.areas.push(...areas)
    if (!a.fala) a.fala = d.texto
  }
  return alunos
}

const pct = (n) => Math.round((n / 45) * 100)

function AntesDepois({ depoimentos }) {
  const alunos = evolucoesPorAluno(depoimentos)
  if (!alunos.length) return null
  return (
    <section className="lp-secao">
      <div className="lp-cabeca">
        <span className="lp-kicker">Evolução dos alunos</span>
        <h2>Resultados de <em>alunos reais</em></h2>
        <p>Quanto esses alunos subiram nos simulados. Cada área do ENEM tem 45 questões.</p>
      </div>
      <div className="lp-evo">
        {alunos.map((a) => (
          <article key={a.nome} className="lp-evo-cartao">
            <header>
              <Avatar src={a.foto} nome={a.nome} tamanho={44} />
              <div>
                <strong>{a.nome}</strong>
                <span>Aluno(a) da mentoria</span>
              </div>
            </header>
            {a.areas.map((x) => (
              <div key={x.area} className="lp-evo-area">
                <div className="lp-evo-topo">
                  <span>{x.area}</span>
                  <b>+{x.para - x.de} acertos</b>
                </div>
                <div className="lp-evo-numeros">
                  <div><small>No começo</small><em>{x.de}</em><small>{pct(x.de)}% de acerto</small></div>
                  <span className="lp-evo-seta" aria-hidden="true">→</span>
                  <div className="agora"><small>Agora</small><em>{x.para}</em><small>{pct(x.para)}% de acerto</small></div>
                </div>
                <div className="lp-evo-trilho" aria-hidden="true">
                  <i className="antes" style={{ width: `${pct(x.de)}%` }} />
                  <i className="depois" style={{ left: `${pct(x.de)}%`, width: `${pct(x.para) - pct(x.de)}%` }} />
                </div>
              </div>
            ))}
            {a.fala && <p className="lp-evo-fala">“{a.fala}”</p>}
          </article>
        ))}
      </div>
    </section>
  )
}

// "de 25 para 37" -> { de: 25, para: 37 }
function evolucao(resultado) {
  const m = (resultado || '').match(/de\s*(\d+)\s*para\s*(\d+)/i)
  return m ? { de: Number(m[1]), para: Number(m[2]) } : null
}

// Feedbacks dos alunos no estilo de conversa do Instagram: um cartão por aluno com as mensagens dele
function Feedbacks({ depoimentos }) {
  if (!depoimentos.length) return null
  const porAluno = []
  for (const d of depoimentos) {
    let g = porAluno.find((x) => x.nome === d.nome)
    if (!g) porAluno.push((g = { nome: d.nome, foto: d.foto_url, mensagens: [] }))
    if (!g.foto && d.foto_url) g.foto = d.foto_url
    g.mensagens.push(d)
  }
  const resultados = depoimentos.filter((d) => d.resultado && !evolucao(d.resultado) && /acert|quest|nota|pontos/i.test(d.resultado))

  return (
    <section className="lp-secao lp-feedbacks" id="feedbacks">
      <div className="lp-cabeca">
        <span className="lp-kicker">Feedbacks reais</span>
        <h2>O que os alunos <em>estão dizendo</em></h2>
        <p>Mensagens que chegaram no direct e no WhatsApp, com autorização de quem mandou.</p>
      </div>

      <div className="lp-conversas">
        {porAluno.map((g, i) => (
          <article key={g.nome} className={`lp-conversa lp-conversa-${i % 4}`}>
            <header className="lp-conversa-topo">
              <span className="lp-conversa-avatar"><Avatar src={g.foto} nome={g.nome} tamanho={40} /></span>
              <span>
                <strong>{g.nome}</strong>
                <small>Aluno(a) da mentoria</small>
              </span>
              <span className="lp-conversa-icones" aria-hidden="true">📞 ⓘ</span>
            </header>
            <div className="lp-conversa-corpo">
              {g.mensagens.map((d) => (
                <div key={d.id} className="lp-msg">
                  <p className="lp-balao">{d.texto}<span className="lp-coracao" aria-hidden="true">❤️</span></p>
                  {d.resultado && <span className="lp-msg-resultado">🏆 {d.resultado}</span>}
                </div>
              ))}
            </div>
          </article>
        ))}
      </div>

      {resultados.length > 0 && (
        <div className="lp-faixa lp-faixa-resultados" aria-hidden="true">
          <div className="lp-faixa-trilho">
            {[...resultados, ...resultados, ...resultados, ...resultados].map((d, i) => <span key={i}>{d.resultado}<i>✦</i></span>)}
          </div>
        </div>
      )}
    </section>
  )
}

const ZAP_ADILSON = '558496226306'
function ParceiroAdilson() {
  const msg = 'Olá, Adilson! Vi no site da Assessoria J&C e quero saber da condição especial para fechar o seu curso de Matemática junto com a assessoria.'
  const link = `https://wa.me/${ZAP_ADILSON}?text=${encodeURIComponent(msg)}`
  return (
    <section className="lp-adilson" id="adilson">
      <div className="lp-adilson-topo">
        <span className="lp-adilson-selo">💙 Curso isolado · Parceiro da Assessoria J&C</span>
      </div>
      <div className="lp-adilson-grade">
        <div className="lp-adilson-foto">
          <img src="/parceiros/adilson.jpg" alt="Professor Adilson Júnior" loading="lazy" />
          <span>@adilsonjunior.prof</span>
        </div>
        <div className="lp-adilson-corpo">
          <img className="lp-adilson-logo" src="/parceiros/adilson-logo.png" alt="Adilson Júnior Matemática" loading="lazy" />
          <h2>J&C <b>+</b> Adilson Júnior <em>Matemática</em></h2>
          <p className="lp-adilson-lead">Ele ensina a Matemática. A gente organiza o resto do seu estudo.</p>
          <div className="lp-adilson-num">
            <strong>🩺</strong>
            <div><b>Aprovações em Medicina</b><span>em 2026, em universidades públicas, com o curso do Adilson</span></div>
          </div>
          <ul className="lp-adilson-lista">
            <li>📐 Curso on-line de Matemática, turma 2027</li>
            <li>🎯 Matemática do ENEM com quem já levou aluno para Medicina</li>
            <li>🤝 Junto com um assessor J&C, você tem aula e acompanhamento</li>
          </ul>
        </div>
      </div>
      <div className="lp-adilson-cta">
        <div>
          <h3>Quer fechar os dois?</h3>
          <p>Assessoria J&C + curso do Adilson têm <b>condição especial</b>. Fala direto com ele.</p>
        </div>
        <a className="lp-botao lp-adilson-botao" href={link} target="_blank" rel="noreferrer">💬 Falar com o Adilson no WhatsApp</a>
      </div>
    </section>
  )
}
