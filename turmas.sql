-- Assessoria J&C — TURMAS (ano do ENEM) e pausa da cobrança por turma. Já aplicado no banco. Pode rodar de novo.
alter table public.perfis add column if not exists turma smallint;
update public.perfis set turma = 2026 where papel = 'aluno' and turma is null;
alter table public.perfis alter column turma set default 2027;
do $$ begin
  alter table public.perfis add constraint perfis_turma_check check (turma is null or turma between 2020 and 2100);
exception when duplicate_object then null; end $$;
create index if not exists perfis_turma_idx on public.perfis (turma) where papel = 'aluno';
alter table public.contratos add column if not exists pausado_em_massa boolean not null default false;
-- proteger_perfil(): o mentor do aluno também pode mudar a turma (definição completa na migração "turmas_por_ano").
create or replace function public.cobranca_da_turma(p_turma integer, p_ativo boolean)
returns integer language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.eh_ceo() then raise exception 'Só o CEO pode fazer isso.'; end if;
  if p_ativo then
    update public.contratos c set ativo = true, pausado_em_massa = false
      from public.perfis p where p.id = c.aluno_id and p.papel = 'aluno' and p.turma = p_turma and c.pausado_em_massa;
  else
    update public.contratos c set ativo = false, pausado_em_massa = true
      from public.perfis p where p.id = c.aluno_id and p.papel = 'aluno' and p.turma = p_turma and c.ativo is distinct from false;
  end if;
  get diagnostics n = row_count;
  insert into public.auditoria (quem, acao, detalhe) values (auth.uid(), case when p_ativo then 'cobranca:reativou_turma' else 'cobranca:pausou_turma' end, jsonb_build_object('turma', p_turma, 'contratos', n));
  return n;
end $$;
revoke execute on function public.cobranca_da_turma(integer, boolean) from public, anon;
grant execute on function public.cobranca_da_turma(integer, boolean) to authenticated;
