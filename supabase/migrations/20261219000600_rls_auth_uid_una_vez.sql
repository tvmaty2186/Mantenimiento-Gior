-- ADR 119: las reglas RLS calculan auth.uid() una sola vez por consulta.
-- `auth.uid()` suelto se evalúa por cada fila; envuelto en `(select auth.uid())` Postgres lo calcula una vez
-- (initplan). Se reescriben con ALTER POLICY todas las reglas de `public` que lo usan suelto: mismo texto,
-- mismos roles y comando, solo cambia cómo se evalúa. No cambia quién ve qué.
do $$
declare
  p record;
  v_qual text;
  v_check text;
  v_sql text;
begin
  for p in
    select tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (coalesce(qual, '') || coalesce(with_check, '')) ~ 'auth\.uid\(\)'
  loop
    v_qual := regexp_replace(p.qual, '(?<![Ss][Ee][Ll][Ee][Cc][Tt] )auth\.uid\(\)', '(select auth.uid())', 'g');
    v_check := regexp_replace(p.with_check, '(?<![Ss][Ee][Ll][Ee][Cc][Tt] )auth\.uid\(\)', '(select auth.uid())', 'g');
    if v_qual is not distinct from p.qual and v_check is not distinct from p.with_check then
      continue;
    end if;
    v_sql := format('alter policy %I on public.%I', p.policyname, p.tablename);
    if v_qual is not null then
      v_sql := v_sql || format(' using (%s)', v_qual);
    end if;
    if v_check is not null then
      v_sql := v_sql || format(' with check (%s)', v_check);
    end if;
    execute v_sql;
  end loop;
end
$$;
