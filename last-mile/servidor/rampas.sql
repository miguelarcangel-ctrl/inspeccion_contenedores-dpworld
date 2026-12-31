-- ===== Conexión Ruter ↔ Control de Rampas (misma base de Supabase) =====
-- Ruter → Rampas: cuando el chofer marca «Entregado en bodega» (tramo 1 con hora de entrega), el contenedor
--   aparece en Rampas como «En espera de rampa» con número, cliente, transportista, chofer y placa.
-- Si bodega registró el contenedor en Rampas antes de que su número estuviera en Ruter, al escribir el número en Ruter
--   se trae lo que ya tiene Rampas (llegada con la hora de Rampas, rampa, inspección, carga y sello).
-- Rampas → Ruter: lo que bodega hace en Rampas vuelve al contenedor de Ruter:
--   en rampa / inspeccionado / 20 % / 50 % → «Cargando» (o «Descargando»); inspección no apta → «No se puede cargar»;
--   100 % (o cualquier paso posterior) → «Carga completa» y etapa «Cargado en bodega»; el sello de Rampas llena el de Ruter;
--   100 % y «Espera de docs» → «Cargado · esperando documentos» (sigue en su rampa); a puerto o buffer → «Carga completa».
-- Todas las escrituras en Ruter pasan por lm_aplicar (marcas con hora del servidor y bitácora).
-- La clave de Ruter es dp_bridge; las pruebas usan set_config('rt.key','dp_bridge_test',true) dentro de una transacción.

create or replace function public.rt_norm(t text) returns text language sql immutable set search_path='' as $$
  select upper(regexp_replace(coalesce(t,''),'[^A-Za-z0-9]','','g')) $$;

create or replace function public.rt_key() returns text language sql stable set search_path='' as $$
  select coalesce(nullif(current_setting('rt.key',true),''),'dp_bridge') $$;

-- Ruter → Rampas
create or replace function public.rt_ruter_a_rampas() returns trigger language plpgsql security definer set search_path='' as $$
declare n text := public.rt_norm(new.data->>'number'); b public.lm_bookings; imp boolean; ent text; oent text;
  cli text; cliid uuid; car text; bod text; tam text; oid text; ref text; o public.operaciones;
begin
  if new.key<>public.rt_key() or new.borrado then return new; end if;
  -- el número recién escrito (o cambiado) ya está en Rampas: se trae su estado a Ruter
  if length(n)=11 and coalesce(new.data->>'status','') in ('retiro','bodega')
     and (tg_op='INSERT' or public.rt_norm(old.data->>'number') is distinct from n) then
    select * into o from public.operaciones x where public.rt_norm(x.contenedor)=n
      and (x.estado not in ('EIR','EN_PUERTO','TRANSITO') or x.creado_en > now()-interval '2 days') order by x.creado_en desc limit 1;
    if o.id is not null then
      perform public.rt_op_a_ruter(o,false);
      -- y Rampas toma el booking y la mercancía del contenedor (si no los tenía)
      update public.operaciones set booking=booking where id=o.id and (booking is null or mercancia is null);
      return new;
    end if;
  end if;
  if coalesce(new.data->>'status','')<>'retiro' or length(n)<>11 then return new; end if;
  ent := new.data->'tramos'->0->>'ent';
  if ent is null or ent='null' then return new; end if;
  -- solo al llegar (o al escribir el número de uno que ya llegó): no se re-crea en cada guardado
  if tg_op='UPDATE' then
    oent := old.data->'tramos'->0->>'ent';
    if oent is not null and oent<>'null' and public.rt_norm(old.data->>'number')=n then return new; end if;
  end if;
  -- ya está en Rampas (registrado a mano o por Ruter) y no ha salido: no se duplica
  if exists(select 1 from public.operaciones o where public.rt_norm(o.contenedor)=n
            and (o.estado not in ('EIR','EN_PUERTO','TRANSITO') or o.creado_en > now()-interval '2 days')) then return new; end if;
  select * into b from public.lm_bookings where key=new.key and id=new.booking_id;
  imp := coalesce(b.data->>'tipo','')='impo'; ref := coalesce(b.data->>'ref','');
  select coalesce(e->>'short',e->>'name') into cli from public.lm_bloques x, jsonb_array_elements(x.data) e
    where x.key=new.key and x.nombre='clients' and e->>'id'=b.data->>'clientId' limit 1;
  select c.id into cliid from public.clientes c where upper(c.nombre)=upper(coalesce(cli,'')) limit 1;
  select coalesce(e->>'short',split_part(e->>'name',' – ',1)) into car from public.lm_bloques x, jsonb_array_elements(x.data) e
    where x.key=new.key and x.nombre='carriers' and e->>'id'=new.data->>'carrierId' limit 1;
  select upper(e->>'id') into bod from public.lm_bloques x, jsonb_array_elements(x.data) e
    where x.key=new.key and x.nombre='bodegas' limit 1;
  tam := nullif(substring(coalesce(b.data->>'size','') from '(\d{2})'),'');
  oid := (public.lm_ms()+floor(random()*1000))::bigint::text;
  insert into public.operaciones(id,bodega,rampa,tipo,contenedor,tipo_contenedor,cliente_id,cliente_nombre,transportista,estado,log_ops,matricula,conductor,flags)
  values (oid, coalesce(bod,'CLP'), null, case when imp then 'ENTRADA' else 'SALIDA' end, n, case when tam is not null then tam||'FT' end,
          cliid, cli, car, 'ESPERA_RAMPA',
          jsonb_build_array(jsonb_build_object('ev','Llegó desde Ruter · booking '||ref,'ts',to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))),
          nullif(coalesce(new.data->'tramos'->0->>'plate',new.data->>'plate'),''), nullif(coalesce(new.data->'tramos'->0->>'driver',new.data->>'driver'),''), '[]'::jsonb)
  on conflict (id) do nothing;
  insert into public.bitacora(op_id,contenedor,cliente_nombre,evento,usuario,rol,datos)
  values (oid,n,cli,'Llegada registrada desde Ruter','Ruter','sistema',jsonb_build_object('booking',ref));
  return new;
-- un error de la conexión nunca impide guardar en Ruter
exception when others then raise warning 'rt_ruter_a_rampas: %', sqlerrm; return new;
end $$;

drop trigger if exists rt_ruter_a_rampas on public.lm_contenedores;
create trigger rt_ruter_a_rampas after insert or update of data on public.lm_contenedores
  for each row execute function public.rt_ruter_a_rampas();

-- Rampas → Ruter: aplica una operación de Rampas al contenedor de Ruter con el mismo número.
-- nueva = la operación se acaba de crear (la que crea Ruter al llegar no vuelve a marcar la llegada).
create or replace function public.rt_op_a_ruter(op public.operaciones, nueva boolean) returns void language plpgsql security definer set search_path='' as $$
declare n text := public.rt_norm(op.contenedor); c public.lm_contenedores; b public.lm_bookings; d jsonb; imp boolean; carga boolean;
  ms bigint := public.lm_ms(); st text; est text; fin boolean; noapto boolean; be text; txt text[] := '{}'; s public.lm_sesiones;
  sello text := upper(trim(coalesce(op.sello,''))); hist jsonb; bf text;
  -- llegada: la hora en que bodega registró el contenedor en Rampas (si se trae tarde, no la hora de ahora)
  ll bigint := least(public.lm_ms(), coalesce((extract(epoch from op.creado_en)*1000)::bigint, public.lm_ms()));
begin
  if length(n)<>11 then return; end if;
  select * into c from public.lm_contenedores where key=public.rt_key() and not borrado and public.rt_norm(data->>'number')=n
    and data->>'status' in ('retiro','bodega') order by v desc limit 1;
  if c.id is null then return; end if;
  select * into b from public.lm_bookings where key=c.key and id=c.booking_id;
  imp := coalesce(b.data->>'tipo','')='impo'; d := c.data; st := d->>'status'; est := op.estado;
  -- una ENTRADA en una exportación es solo la llegada del vacío; la carga es la SALIDA (al revés en importación)
  carga := (not imp and op.tipo='SALIDA') or (imp and op.tipo='ENTRADA');
  -- en espera (documentos o transportista) solo cuenta como cargado si antes llegó al 100 %
  fin := est in ('P100','BUFFER_POST','TRANSITO','EN_PUERTO')
         or (est in ('EIR','ESPERA_DOCS','ESPERA_TRANS') and coalesce(op.log_ops::text,'') ~ '(P100|100%|100 %)');
  noapto := coalesce(op.inspeccion->>'result','')='no-apto';
  hist := case when jsonb_typeof(d->'bod'->'hist')='array' then d->'bod'->'hist' else '[]' end;

  -- llegada a bodega (si el chofer no la marcó en Ruter)
  if st='retiro' and coalesce(d->'tramos'->0->>'ent','null')='null'
     and not (nueva and coalesce(op.log_ops::text,'') like '%desde Ruter%') then
    d := jsonb_set(d,'{tramos}',coalesce(case when jsonb_typeof(d->'tramos')='array' and jsonb_array_length(d->'tramos')>0 then d->'tramos' end,
          jsonb_build_array(jsonb_build_object('carrierId',d->'carrierId','driver',coalesce(d->>'driver',''),'plate',coalesce(d->>'plate','')))));
    d := jsonb_set(d,'{tramos,0,ent}',to_jsonb(ll));
    hist := hist || jsonb_build_array(jsonb_build_object('e','llego','at',ll,'u','Rampas'));
    d := jsonb_set(d,'{bod}',coalesce(d->'bod','{}') || jsonb_build_object('estado','llego','desde',ll,'motivo','','hist',hist));
    txt := txt || ('llegó a bodega'||coalesce(' · '||op.bodega,''));
  end if;

  -- cargado al 100 % pero esperando documentos: sigue en su rampa y Ruter lo muestra «Cargado · esperando documentos»
  bf := case when fin and est='ESPERA_DOCS' and not imp then 'esp_docs' else 'completa' end;
  if carga and st='bodega' and fin and coalesce(d->'bod'->>'estado','') in ('completa','esp_docs') and d->'bod'->>'estado'<>bf then
    hist := hist || jsonb_build_array(jsonb_build_object('e',bf,'at',ms,'u','Rampas'));
    d := jsonb_set(d,'{bod}',coalesce(d->'bod','{}') || jsonb_build_object('estado',bf,'desde',ms,'motivo','','hist',hist));
    d := d || jsonb_build_object('ramp',case when bf='esp_docs' then est end,'rampa',case when bf='esp_docs' then op.rampa end);
    txt := txt || (case when bf='esp_docs' then 'cargado · esperando documentos' else 'documentos listos · sale de '||coalesce(op.rampa,'la rampa') end);
  end if;
  if carga and st='retiro' then
    if fin then
      d := jsonb_set(d,'{status}','"bodega"');
      d := jsonb_set(d,'{t}',coalesce(case when jsonb_typeof(d->'t')='object' then d->'t' end,'{}') || jsonb_build_object('bodega',ms));
      if coalesce(d->'tramos'->0->>'ent','null')='null' then d := jsonb_set(d,'{tramos,0,ent}',to_jsonb(ms)); end if;
      hist := hist || jsonb_build_array(jsonb_build_object('e',bf,'at',ms,'u','Rampas'));
      d := jsonb_set(d,'{bod}',coalesce(d->'bod','{}') || jsonb_build_object('estado',bf,'desde',ms,'motivo','','hist',hist));
      d := d || jsonb_build_object('ramp',case when bf='esp_docs' then est end,'rampa',case when bf='esp_docs' then op.rampa end);
      txt := txt || (case when imp then 'descarga completa' when bf='esp_docs' then 'carga completa · esperando documentos' else 'carga completa' end);
    elsif est in ('EN_RAMPA','PEND_INSP','INSPECCIONADO','PROXIMO','P20','P50') then
      be := case when noapto then (case when imp then 'no_desc' else 'no_carga' end) else (case when imp then 'descargando' else 'cargando' end) end;
      if coalesce(d->'bod'->>'estado','')<>be then
        hist := hist || jsonb_build_array(jsonb_build_object('e',be,'at',ms,'u','Rampas','m',case when noapto then 'Inspección no apta en rampa' end));
        d := jsonb_set(d,'{bod}',coalesce(d->'bod','{}') || jsonb_build_object('estado',be,'desde',ms,'motivo',case when noapto then 'Inspección no apta en rampa '||coalesce(op.rampa,'') else '' end,'hist',hist));
        txt := txt || (case when noapto then 'inspección no apta' else (case when imp then 'descargando' else 'cargando' end) end || coalesce(' en '||op.rampa,''));
      end if;
      d := d || jsonb_build_object('ramp',est,'rampa',op.rampa);
    end if;
  end if;

  if sello<>'' then
    if coalesce(d->>'seal','')='' then d := d || jsonb_build_object('seal',sello); txt := txt || ('sello '||sello);
    elsif upper(d->>'seal')<>sello then txt := txt || ('sello en rampa '||sello||' distinto al registrado '||(d->>'seal')); end if;
  end if;

  if d=c.data and cardinality(txt)=0 then return; end if;
  s := row(gen_random_uuid(),c.key,'Rampas','bodega',null,null,now(),now())::public.lm_sesiones;
  perform public.lm_aplicar(s, jsonb_build_object(
    'contenedores', case when d=c.data then '[]'::jsonb else jsonb_build_array(jsonb_build_object('id',c.id,'booking_id',c.booking_id,'data',d)) end,
    'log', case when cardinality(txt)>0 then jsonb_build_array(jsonb_build_object('at',ms,'t','Rampas: '||array_to_string(txt,', ')||' · '||coalesce(b.data->>'ref','')||' #'||coalesce(d->>'seq','')||' ('||n||')','u','Rampas','r','bodega','refs',jsonb_build_array(n))) else '[]'::jsonb end),
    -- en vivo el servidor pone la hora; si se trae tarde se guarda la hora real de llegada de Rampas
    ll >= ms - 300000);
end $$;

create or replace function public.rt_rampas_a_ruter() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and old.estado is not distinct from new.estado and old.sello is not distinct from new.sello
     and old.rampa is not distinct from new.rampa and old.inspeccion is not distinct from new.inspeccion
     and public.rt_norm(old.contenedor) is not distinct from public.rt_norm(new.contenedor) then return new; end if;
  perform public.rt_op_a_ruter(new, tg_op='INSERT');
  return new;
-- un error de la conexión nunca impide guardar en Rampas
exception when others then raise warning 'rt_rampas_a_ruter: %', sqlerrm; return new;
end $$;

drop trigger if exists rt_rampas_a_ruter on public.operaciones;
create trigger rt_rampas_a_ruter after insert or update on public.operaciones
  for each row execute function public.rt_rampas_a_ruter();

revoke all on function public.rt_ruter_a_rampas() from public, anon, authenticated;
revoke all on function public.rt_rampas_a_ruter() from public, anon, authenticated;
revoke all on function public.rt_op_a_ruter(public.operaciones, boolean) from public, anon, authenticated;

-- Booking y mercancía en Rampas: bodega puede escribir el booking; si el contenedor o el booking están en Ruter,
-- se llenan solos (booking del contenedor, mercancía = «Mercancía / carga» del booking). Lo escrito a mano no se pisa.
alter table public.operaciones add column if not exists booking text, add column if not exists mercancia text;

create or replace function public.rt_rampas_booking() returns trigger language plpgsql security definer set search_path='' as $$
declare n text := public.rt_norm(new.contenedor); c public.lm_contenedores; b public.lm_bookings; m text;
begin
  new.booking := nullif(upper(trim(coalesce(new.booking,''))),'');
  new.mercancia := nullif(trim(coalesce(new.mercancia,'')),'');
  if length(n)=11 then
    select * into c from public.lm_contenedores where key=public.rt_key() and not borrado and public.rt_norm(data->>'number')=n
      and data->>'status' in ('retiro','bodega') order by v desc limit 1;
    if c.id is not null then
      select * into b from public.lm_bookings where key=c.key and id=c.booking_id;
      if new.booking is null then new.booking := nullif(b.data->>'ref',''); end if;
    end if;
  end if;
  -- booking escrito a mano distinto al del contenedor: se busca ese booking en Ruter
  if new.booking is not null and (b.id is null or public.rt_norm(b.data->>'ref')<>public.rt_norm(new.booking)) then
    b := null;
    select * into b from public.lm_bookings where key=public.rt_key() and not borrado
      and public.rt_norm(data->>'ref')=public.rt_norm(new.booking) order by v desc limit 1;
  end if;
  m := nullif(trim(coalesce(b.data->'cargo'->>'desc','')),'');
  if m is not null and (new.mercancia is null
     or (tg_op='UPDATE' and new.mercancia is not distinct from old.mercancia and new.booking is distinct from old.booking)) then
    new.mercancia := m;
  end if;
  return new;
-- un error de la conexión nunca impide guardar en Rampas
exception when others then raise warning 'rt_rampas_booking: %', sqlerrm; return new;
end $$;

drop trigger if exists rt_rampas_booking on public.operaciones;
create trigger rt_rampas_booking before insert or update of contenedor, booking, mercancia on public.operaciones
  for each row execute function public.rt_rampas_booking();
revoke all on function public.rt_rampas_booking() from public, anon, authenticated;

-- Vista «Rampas» de Ruter: el muelle real de Control de Rampas (solo lectura), para admin, coordinación y bodega.
-- Solo en producción (dp_bridge); el demo y las pruebas siguen con su muelle simulado.
create or replace function public.lm_rampas(p_token uuid, p_key text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare s public.lm_sesiones := public.lm_ses(p_token,p_key);
begin
  if s.rol in ('chofer','transportista','cliente') then raise exception 'PERMISO'; end if;
  if p_key<>'dp_bridge' then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'bodega',o.bodega,'rampa',o.rampa,'tipo',o.tipo,'contenedor',o.contenedor,
      'tc',o.tipo_contenedor,'cliente',o.cliente_nombre,'transportista',o.transportista,'estado',o.estado,'sello',o.sello,'booking',o.booking,
      'mercancia',o.mercancia,'inicio',o.inicio_op,'creado',o.creado_en,'flags',o.flags,'insp',o.inspeccion->>'result',
      'lleno',coalesce(o.log_ops::text,'') ~ '(P100|100%|100 %)') order by o.creado_en)
    from public.operaciones o where o.estado<>'EIR'),'[]'::jsonb);
end $$;
revoke all on function public.lm_rampas(uuid, text) from public, anon, authenticated;
grant execute on function public.lm_rampas(uuid, text) to anon, authenticated;
