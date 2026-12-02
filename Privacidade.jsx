import { NOME_SITE, INSTAGRAM, EMAIL_PRIVACIDADE } from './constants'

export const VERSAO_POLITICA = '2026-12'

// Política de Privacidade (LGPD — Lei 13.709/2018). Página pública: /privacidade
export default function Privacidade() {
  const contato = EMAIL_PRIVACIDADE
    ? <>pelo e-mail <a href={`mailto:${EMAIL_PRIVACIDADE}`}>{EMAIL_PRIVACIDADE}</a></>
    : <>pelo botão <b>Meus dados</b> em “Meu perfil”, dentro da plataforma, ou pelo Instagram <a href={`https://instagram.com/${INSTAGRAM}`} target="_blank" rel="noreferrer">@{INSTAGRAM}</a></>
  return (
    <div className="pv-tela">
      <article className="pv-folha">
        <a href="/" className="pv-voltar">← {NOME_SITE}</a>
        <span className="fb-kicker">Versão {VERSAO_POLITICA}</span>
        <h1>Política de <em>Privacidade</em></h1>
        <p className="suave">Como a {NOME_SITE} cuida dos dados dos alunos, de acordo com a Lei Geral de Proteção de Dados (LGPD — Lei nº 13.709/2018).</p>

        <h2>1. Quem cuida dos seus dados</h2>
        <p>A {NOME_SITE} é a controladora dos dados pessoais tratados nesta plataforma. Para qualquer assunto sobre privacidade, fale com a gente {contato}.</p>

        <h2>2. Quais dados coletamos</h2>
        <ul>
          <li><b>Cadastro:</b> nome, e-mail, WhatsApp, cidade, idade, curso desejado e, quando houver, nome e e-mail do responsável.</li>
          <li><b>Uso da plataforma:</b> horário de estudos, check-ins, questões respondidas, simulados, redações enviadas, caderno de erros, metas, tempo com o site aberto e o cronômetro de estudo.</li>
          <li><b>Pagamento:</b> feito no site do Mercado Pago. Não guardamos dados de cartão; só o status e o valor do pagamento.</li>
          <li><b>Feedback:</b> as respostas do formulário de feedback podem ser anônimas. Quando a pessoa escolhe ficar anônima, não guardamos nome, e-mail nem conta.</li>
        </ul>

        <h2>3. Para que usamos</h2>
        <ul>
          <li>Prestar a mentoria contratada: montar o horário, acompanhar o desempenho, corrigir redações e simulados (execução de contrato — art. 7º, V).</li>
          <li>Enviar relatórios de desempenho aos responsáveis cadastrados e avisos sobre a mentoria (execução de contrato e legítimo interesse — art. 7º, V e IX).</li>
          <li>Cobrança e emissão de comprovantes (obrigação legal e contrato — art. 7º, II e V).</li>
          <li>Ranking e conquistas entre alunos: mostramos só o primeiro nome, ou “anônimo”, se o aluno preferir.</li>
        </ul>
        <p><b>Não vendemos nem compartilhamos</b> dados pessoais com terceiros para publicidade.</p>

        <h2>4. Alunos menores de 18 anos</h2>
        <p>Quando o aluno é menor de idade, o tratamento dos dados é feito no seu melhor interesse e com o consentimento de pelo menos um dos pais ou responsável (art. 14). Na inscrição, quem preenche confirma que é o responsável ou que tem a autorização dele. O responsável pode, a qualquer momento, pedir acesso, correção ou exclusão dos dados.</p>

        <h2>5. Com quem os dados ficam</h2>
        <p>Só a equipe da assessoria (o mentor do aluno e a coordenação) tem acesso aos dados de cada aluno. Para funcionar, usamos fornecedores que seguem padrões de segurança:</p>
        <ul>
          <li>Supabase, para o banco de dados e o login;</li>
          <li>Vercel, para a hospedagem do site;</li>
          <li>Google (Gmail), para os e-mails;</li>
          <li>Mercado Pago, para os pagamentos;</li>
          <li>WhatsApp, para os avisos.</li>
        </ul>
        <p>Alguns desses serviços podem guardar dados fora do Brasil, com as garantias previstas na LGPD (art. 33).</p>

        <h2>6. Como protegemos</h2>
        <ul>
          <li>Conexão sempre criptografada (HTTPS) e senhas guardadas de forma cifrada pelo sistema de login. Ninguém da equipe vê a sua senha.</li>
          <li>Regras de acesso no banco: cada aluno só vê os próprios dados, e cada mentor só vê os seus alunos.</li>
          <li>Senha forte e troca obrigatória no primeiro acesso; registro das ações sensíveis feitas pela equipe.</li>
        </ul>

        <h2>7. Por quanto tempo guardamos</h2>
        <ul>
          <li>Enquanto o aluno estiver na assessoria e depois pelo tempo exigido por lei (por exemplo, registros de pagamento).</li>
          <li>Inscrições que não viraram matrícula são anonimizadas automaticamente depois de 18 meses.</li>
          <li>O histórico de envio de relatórios é apagado depois de 2 anos.</li>
        </ul>

        <h2>8. Seus direitos (art. 18)</h2>
        <p>Você (ou o seu responsável) pode, de graça e a qualquer momento:</p>
        <ul>
          <li>confirmar se tratamos seus dados e ter acesso a eles;</li>
          <li>corrigir dados incompletos ou errados;</li>
          <li>pedir a exclusão ou a anonimização;</li>
          <li>receber uma cópia dos seus dados (portabilidade);</li>
          <li>saber com quem os dados são compartilhados;</li>
          <li>revogar o consentimento.</li>
        </ul>
        <p>Dentro da plataforma, em <b>Meu perfil → Meus dados</b>, você baixa uma cópia de tudo na hora e faz pedidos de correção ou exclusão. Respondemos em até 15 dias. Você também pode reclamar na Autoridade Nacional de Proteção de Dados (<a href="https://www.gov.br/anpd" target="_blank" rel="noreferrer">ANPD</a>).</p>

        <h2>9. Mudanças nesta política</h2>
        <p>Se esta política mudar, avisamos pela plataforma e atualizamos a versão no topo desta página.</p>
      </article>
    </div>
  )
}
