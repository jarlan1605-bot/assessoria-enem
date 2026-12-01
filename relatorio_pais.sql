-- =====================================================================
-- Assessoria J&C — RELATÓRIO PARA OS PAIS (aba Relatório + e-mail automático)
-- Rodar depois de xp.sql, gamificacao.sql e hora_do_foco.sql. Pode rodar de novo sem erro.
-- =====================================================================

-- Responsável de cada aluno e quando o relatório vai por e-mail
create table if not exists public.responsaveis (
  aluno_id      uuid primary key references public.perfis (id) on delete cascade,
  nome          text not null default '' check (char_length(nome) <= 100),
  email         text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 160),
  email2        text check (email2 is null or (email2 ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email2) <= 160)),
  frequencia    text not null default 'mensal' check (frequencia in ('mensal', 'quinzenal', 'semanal')),
  dia           smallint not null default 1, -- mensal/quinzenal: dia do mês (1 a 28); semanal: 0 = segunda ... 6 = domingo
  ativo         boolean not null default true,
  atualizado_em timestamptz not null default now(),
  check ((frequencia = 'semanal' and dia between 0 and 6) or (frequencia <> 'semanal' and dia between 1 and 28))
);
alter table public.responsaveis enable row level security;
drop policy if exists "responsaveis: equipe" on public.responsaveis;
create policy "responsaveis: equipe" on public.responsaveis for all
  using (public.pode_gerir_aluno(aluno_id)) with check (public.pode_gerir_aluno(aluno_id));

-- Histórico dos envios (gravado só pelo servidor)
create table if not exists public.relatorios_enviados (
  id          uuid primary key default gen_random_uuid(),
  aluno_id    uuid not null references public.perfis (id) on delete cascade,
  enviado_em  timestamptz not null default now(),
  para        text not null default '',
  referencia  text not null default '',
  automatico  boolean not null default true,
  ok          boolean not null default true,
  erro        text
);
create index if not exists relatorios_enviados_aluno_idx on public.relatorios_enviados (aluno_id, enviado_em desc);
alter table public.relatorios_enviados enable row level security;
drop policy if exists "relatorios_enviados: ver" on public.relatorios_enviados;
create policy "relatorios_enviados: ver" on public.relatorios_enviados for select using (public.pode_gerir_aluno(aluno_id));

-- Tudo o que um pai quer ver, num período (mês) e no ano. Usada pela aba e pelo e-mail.
-- p_ini/p_fim: período de referência (normalmente o mês). p_dias: "últimos N dias" (envio semanal/quinzenal).
create or replace function public.relatorio_pais(p_aluno uuid, p_ini date, p_fim date, p_dias integer default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  tz constant text := 'America/Sao_Paulo';
  hoje date := (now() at time zone tz)::date;
  ano_ini date := date_trunc('year', p_ini)::date;
  ant_ini date := (date_trunc('month', p_ini) - interval '1 month')::date;
  ant_fim date := (date_trunc('month', p_ini) - interval '1 day')::date;
  dias_ini date := case when p_dias is null then null else hoje - (p_dias - 1) end;
  p public.perfis; r jsonb; dias date[]; recorde int; atual int;
begin
  if p_aluno is null or not (public.pode_ver_aluno(p_aluno) or coalesce(auth.role(), '') = 'service_role') then return null; end if;
  select * into p from public.perfis where id = p_aluno and papel = 'aluno';
  if p.id is null then return null; end if;

  -- questões feitas: banco/listas (1 por resposta), simulados on-line e cartões-resposta
  create temp table if not exists _lotes (dia date, n int, a int, na int) on commit drop;
  delete from _lotes;
  insert into _lotes
    select (r.criado_em at time zone tz)::date, 1, case when r.correta then 1 else 0 end, 1 from public.respostas r where r.aluno_id = p_aluno and r.criado_em >= (ano_ini - 40)::timestamp at time zone tz
    union all
    select (t.enviado_em at time zone tz)::date, (select count(*) from jsonb_object_keys(coalesce(t.respostas, '{}'::jsonb)))::int, coalesce(sr.acertos, 0),
           case when sr.tentativa_id is null then 0 else (select count(*) from jsonb_object_keys(coalesce(t.respostas, '{}'::jsonb)))::int end
    from public.simulado_tentativas t left join public.simulado_resultados sr on sr.tentativa_id = t.id
    where t.aluno_id = p_aluno and t.enviado_em is not null
    union all
    select (g.enviado_em at time zone tz)::date, g.respondidas, g.acertos, g.respondidas from public.gabarito_respostas g where g.aluno_id = p_aluno;

  select coalesce(array_agg(distinct x.dia), '{}') into dias from public._dias_estudo(p_aluno) x where x.dia <= hoje;
  with g as (select u.d, u.d - (row_number() over (order by u.d))::int as grupo from unnest(dias) as u(d)),
       s as (select grupo, count(*)::int n, max(g.d) fim from g group by grupo)
  select coalesce(max(n), 0), coalesce(max(n) filter (where fim >= hoje - 1), 0) into recorde, atual from s;

  r := jsonb_build_object(
    'aluno', jsonb_build_object('nome', p.nome, 'foto_url', p.foto_url, 'desde', p.criado_em),
    'mentor', (select m.nome from public.perfis m where m.id = p.mentor_id),
    'periodo', jsonb_build_object('ini', p_ini, 'fim', p_fim, 'ano', extract(year from p_ini)::int, 'dias', p_dias, 'gerado_em', now()),
    'questoes', jsonb_build_object(
      'mes', (select coalesce(sum(n), 0) from _lotes where dia between p_ini and p_fim),
      'mes_acertos', (select coalesce(sum(a), 0) from _lotes where dia between p_ini and p_fim),
      'mes_corrigidas', (select coalesce(sum(na), 0) from _lotes where dia between p_ini and p_fim),
      'mes_anterior', (select coalesce(sum(n), 0) from _lotes where dia between ant_ini and ant_fim),
      'ano', (select coalesce(sum(n), 0) from _lotes where dia between ano_ini and least(p_fim, hoje)),
      'ano_acertos', (select coalesce(sum(a), 0) from _lotes where dia between ano_ini and least(p_fim, hoje)),
      'ano_corrigidas', (select coalesce(sum(na), 0) from _lotes where dia between ano_ini and least(p_fim, hoje)),
      'ultimos_dias', case when dias_ini is null then null else (select coalesce(sum(n), 0) from _lotes where dia >= dias_ini) end,
      'por_semana', (select coalesce(jsonb_agg(jsonb_build_object('semana', s.ini, 'n', s.n) order by s.ini), '[]'::jsonb) from (
          select date_trunc('week', dia)::date ini, sum(n)::int n from _lotes where dia between p_ini and p_fim group by 1) s)),
    'tempo', jsonb_build_object(
      'plataforma_mes_min', (select coalesce(sum(segundos), 0) / 60 from public.tempo_plataforma where aluno_id = p_aluno and dia between p_ini and p_fim),
      'plataforma_ano_min', (select coalesce(sum(segundos), 0) / 60 from public.tempo_plataforma where aluno_id = p_aluno and dia between ano_ini and p_fim),
      'plataforma_anterior_min', (select coalesce(sum(segundos), 0) / 60 from public.tempo_plataforma where aluno_id = p_aluno and dia between ant_ini and ant_fim),
      'estudo_mes_min', (select coalesce(sum(extract(epoch from (coalesce(e.fim, e.ultimo_sinal) - e.inicio)) / 60), 0)::int from public.estudo_sessoes e where e.aluno_id = p_aluno and (e.inicio at time zone tz)::date between p_ini and p_fim)
                      + (select coalesce(sum(minutos), 0) from public.sessoes_foco where aluno_id = p_aluno and (criado_em at time zone tz)::date between p_ini and p_fim),
      'estudo_ano_min', (select coalesce(sum(extract(epoch from (coalesce(e.fim, e.ultimo_sinal) - e.inicio)) / 60), 0)::int from public.estudo_sessoes e where e.aluno_id = p_aluno and (e.inicio at time zone tz)::date between ano_ini and p_fim)
                      + (select coalesce(sum(minutos), 0) from public.sessoes_foco where aluno_id = p_aluno and (criado_em at time zone tz)::date between ano_ini and p_fim),
      'ultimos_dias_min', case when dias_ini is null then null else (select coalesce(sum(segundos), 0) / 60 from public.tempo_plataforma where aluno_id = p_aluno and dia >= dias_ini) end),
    'constancia', jsonb_build_object(
      'dias_estudo_mes', (select count(*) from unnest(dias) d where d between p_ini and p_fim),
      'dias_no_periodo', greatest(1, least(p_fim, hoje) - p_ini + 1),
      'dias_acesso_mes', (select count(*) from public.tempo_plataforma where aluno_id = p_aluno and dia between p_ini and p_fim and segundos >= 300),
      'ofensiva_atual', atual, 'ofensiva_recorde', recorde,
      'calendario', (select coalesce(jsonb_agg(d order by d), '[]'::jsonb) from unnest(dias) d where d between p_ini and p_fim)),
    'horario', (
      with dd as (select g::date d from generate_series(p_ini, least(p_fim, hoje), interval '1 day') g),
           previstos as (select count(*) n from dd join public.horarios h on h.aluno_id = p_aluno and h.mes = date_trunc('month', dd.d)::date
                          and h.dia = extract(isodow from dd.d)::int - 1 and coalesce(h.conta_estudo, true)),
           feitos as (select count(*) filter (where c.status = 'feito') f, count(*) filter (where c.status = 'parcial') pa
                      from public.checkins c where c.aluno_id = p_aluno and c.dia between p_ini and p_fim)
      select jsonb_build_object('previstos', previstos.n, 'feitos', feitos.f, 'parciais', feitos.pa) from previstos, feitos),
    'areas', (select coalesce(jsonb_agg(jsonb_build_object('area', x.area, 'n', x.n, 'a', x.a) order by x.area), '[]'::jsonb) from (
        select q.area, count(*)::int n, count(*) filter (where r.correta)::int a
        from public.respostas r join public.questoes q on q.id = r.questao_id
        where r.aluno_id = p_aluno and (r.criado_em at time zone tz)::date between p_ini and p_fim group by q.area) x),
    'simulados', (select coalesce(jsonb_agg(s order by s->>'data'), '[]'::jsonb) from (
        select jsonb_build_object('data', (t.enviado_em at time zone tz)::date, 'nome', coalesce(nullif(t.titulo, ''), 'Simulado on-line'), 'acertos', sr.acertos, 'total', sr.total) s
        from public.simulado_tentativas t left join public.simulado_resultados sr on sr.tentativa_id = t.id
        where t.aluno_id = p_aluno and t.enviado_em is not null and (t.enviado_em at time zone tz)::date between p_ini and p_fim
        union all
        select jsonb_build_object('data', (g.enviado_em at time zone tz)::date, 'nome', g.titulo, 'acertos', g.acertos, 'total', g.total)
        from public.gabarito_respostas g where g.aluno_id = p_aluno and (g.enviado_em at time zone tz)::date between p_ini and p_fim
        union all
        select jsonb_build_object('data', sm.data, 'nome', sm.nome, 'acertos',
               case when sm.linguagens is null or sm.humanas is null or sm.natureza is null or sm.matematica is null then null
                    else sm.linguagens + sm.humanas + sm.natureza + sm.matematica end, 'total', 180, 'redacao', sm.redacao)
        from public.simulados sm where sm.aluno_id = p_aluno and sm.data between p_ini and p_fim) z),
    'redacoes', jsonb_build_object(
      'enviadas', (select count(*) from public.redacoes where aluno_id = p_aluno and (enviada_em at time zone tz)::date between p_ini and p_fim),
      'corrigidas', (select count(*) from public.redacoes where aluno_id = p_aluno and status = 'corrigida' and (corrigida_em at time zone tz)::date between p_ini and p_fim),
      'media', (select round(avg(c1 + c2 + c3 + c4 + c5)) from public.redacoes where aluno_id = p_aluno and status = 'corrigida'
                and c1 is not null and (corrigida_em at time zone tz)::date between p_ini and p_fim),
      'ano', (select count(*) from public.redacoes where aluno_id = p_aluno and (enviada_em at time zone tz)::date between ano_ini and p_fim)),
    'erros', jsonb_build_object(
      'novos', (select count(*) from public.erros where aluno_id = p_aluno and (criado_em at time zone tz)::date between p_ini and p_fim),
      'revisoes', (select count(*) from public.xp_eventos where aluno_id = p_aluno and tipo = 'revisao' and (criado_em at time zone tz)::date between p_ini and p_fim),
      'dominados', (select count(*) from public.erros where aluno_id = p_aluno and coalesce(dominado, false))),
    'mentoria', jsonb_build_object(
      'aulas', (select count(*) from public.atendimentos where aluno_id = p_aluno and (inicio at time zone tz)::date between p_ini and p_fim),
      'comentario', (select comentario from public.relatorios where aluno_id = p_aluno and mes = date_trunc('month', p_ini)::date)),
    'trilha', jsonb_build_object(
      'concluidos', (select count(*) from public.trilha_conteudos where aluno_id = p_aluno and progresso >= 100),
      'concluidos_mes', (select count(*) from public.trilha_conteudos where aluno_id = p_aluno and progresso >= 100 and (atualizado_em at time zone tz)::date between p_ini and p_fim)),
    'xp', jsonb_build_object(
      'mes', (select coalesce(sum(xp), 0) from public.xp_eventos where aluno_id = p_aluno and (criado_em at time zone tz)::date between p_ini and p_fim),
      'total', (select coalesce(sum(xp), 0) from public.xp_eventos where aluno_id = p_aluno),
      'posicao_mes', (select pos from (select e.aluno_id, rank() over (order by sum(e.xp) desc) pos from public.xp_eventos e
                       join public.perfis pp on pp.id = e.aluno_id and pp.papel = 'aluno' and not coalesce(pp.suspenso, false)
                       where (e.criado_em at time zone tz)::date between p_ini and p_fim group by e.aluno_id) k where k.aluno_id = p_aluno),
      'alunos', (select count(*) from public.perfis where papel = 'aluno' and not coalesce(suspenso, false)),
      'conquistas_mes', (select coalesce(jsonb_agg(codigo), '[]'::jsonb) from public.conquistas_aluno where aluno_id = p_aluno and (ganho_em at time zone tz)::date between p_ini and p_fim))
  );
  return r;
end $$;
revoke execute on function public.relatorio_pais(uuid, date, date, integer) from public, anon;
grant execute on function public.relatorio_pais(uuid, date, date, integer) to authenticated, service_role;
