-- =====================================================================
-- Assessoria J&C — PRIVACIDADE E LGPD (já aplicado no banco em 02/12/2026; pode rodar de novo)
-- Auditoria, pedidos do titular, exportação dos dados, aceite da política e retenção mínima.
-- =====================================================================
create table if not exists public.auditoria (
  id bigint generated always as identity primary key, quando timestamptz not null default now(),
  quem uuid, acao text not null, alvo uuid, detalhe jsonb not null default '{}'::jsonb);
create index if not exists auditoria_quando_idx on public.auditoria (quando desc);
alter table public.auditoria enable row level security;
drop policy if exists "auditoria: ceo le" on public.auditoria;
create policy "auditoria: ceo le" on public.auditoria for select to authenticated using (public.eh_ceo());
revoke insert, update, delete on public.auditoria from anon, authenticated;

create or replace function public._auditar(p_acao text, p_alvo uuid default null, p_detalhe jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.auditoria (quem, acao, alvo, detalhe) values (auth.uid(), left(p_acao, 60), p_alvo, coalesce(p_detalhe, '{}'::jsonb));
$$;
revoke execute on function public._auditar(text, uuid, jsonb) from public, anon, authenticated;

create table if not exists public.solicitacoes_privacidade (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references public.perfis (id) on delete cascade,
  tipo text not null check (tipo in ('exclusao', 'correcao', 'informacao')),
  mensagem text not null default '' check (char_length(mensagem) <= 1000),
  status text not null default 'aberta' check (status in ('aberta', 'concluida', 'recusada')),
  resposta text not null default '' check (char_length(resposta) <= 1000),
  criado_em timestamptz not null default now(), concluida_em timestamptz);
create index if not exists solicitacoes_privacidade_idx on public.solicitacoes_privacidade (status, criado_em desc);
alter table public.solicitacoes_privacidade enable row level security;
drop policy if exists "privacidade: ver" on public.solicitacoes_privacidade;
create policy "privacidade: ver" on public.solicitacoes_privacidade for select to authenticated using (aluno_id = (select auth.uid()) or public.eh_ceo());
drop policy if exists "privacidade: ceo responde" on public.solicitacoes_privacidade;
create policy "privacidade: ceo responde" on public.solicitacoes_privacidade for update to authenticated using (public.eh_ceo()) with check (public.eh_ceo());

create or replace function public.solicitar_privacidade(p_tipo text, p_mensagem text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare eu uuid := auth.uid(); novo uuid;
begin
  if eu is null then raise exception 'Faça login.'; end if;
  if p_tipo not in ('exclusao', 'correcao', 'informacao') then raise exception 'Pedido inválido.'; end if;
  if (select count(*) from public.solicitacoes_privacidade where aluno_id = eu and criado_em > now() - interval '1 day') >= 5 then
    raise exception 'Você já fez vários pedidos hoje. A equipe vai responder em breve.';
  end if;
  insert into public.solicitacoes_privacidade (aluno_id, tipo, mensagem) values (eu, p_tipo, left(trim(coalesce(p_mensagem, '')), 1000)) returning id into novo;
  perform public._auditar('privacidade:pedido_' || p_tipo, eu, jsonb_build_object('pedido', novo));
  return novo;
end $$;
revoke execute on function public.solicitar_privacidade(text, text) from public, anon;
grant execute on function public.solicitar_privacidade(text, text) to authenticated;

-- meus_dados(): cópia de todos os dados do aluno logado (perfil, conta, responsável, horários, check-ins, respostas,
-- simulados, cartões-resposta, caderno de erros, redações, metas, trilha, tempo, estudo, foco, XP, conquistas, aulas,
-- relatórios e pedidos). A definição completa está no banco (migração "lgpd_privacidade").

alter table public.interessados add column if not exists aceite_em timestamptz;
alter table public.interessados add column if not exists aceite_versao text;

-- limpeza_privacidade(): roda todo dia pelo servidor. Anonimiza inscrições que não viraram aluno após 18 meses,
-- apaga histórico de envios de relatório após 2 anos e auditoria após 5 anos, fecha cronômetros esquecidos.
-- _auditar_mudanca(): gatilho que registra mudanças em responsaveis e contratos.
-- (definições completas na migração "lgpd_privacidade" do Supabase: Dashboard → Database → Migrations)

-- Função temporária de importação de questões (criada para a trilha) estava aberta para qualquer pessoa: fechada.
revoke execute on function public.importar_questoes_tmp(text, jsonb) from public, anon, authenticated;
