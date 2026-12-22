-- DP Bridge (Last Mile) · servidor · fase L14
-- Proyecto Supabase compartido con Control de Horas (prefijo lm_).
-- Modelo de la casa: RLS encendido y sin políticas en todas las tablas; nadie lee ni escribe
-- directo: solo las funciones lm_* (SECURITY DEFINER) con un token de sesión, que filtran por perfil.
-- Espacios de datos (key): dp_bridge (producción), dp_bridge_demo (prototipo público), dp_bridge_test (pruebas).

create sequence if not exists public.lm_v;

create or replace function public.lm_key_ok(p_key text) returns text language plpgsql immutable set search_path='' as $$
begin
  if p_key is null or p_key not in ('dp_bridge','dp_bridge_demo','dp_bridge_test') then raise exception 'KEY'; end if;
  return p_key;
end $$;

create or replace function public.lm_oficina(p_rol text) returns boolean language sql immutable set search_path='' as $$
  select p_rol in ('admin','coord','bodega','ventas','opsff') $$;

create or replace function public.lm_ms() returns bigint language sql stable set search_path='' as $$
  select floor(extract(epoch from now())*1000)::bigint $$;

-- ===== Tablas =====
create table if not exists public.lm_usuarios(
  key text not null, u text not null, nombre text, rol text not null, carrier text, client text,
  pass_hash text, activo boolean not null default true, primary key(key,u));

create table if not exists public.lm_sesiones(
  token uuid primary key default gen_random_uuid(), key text not null, quien text not null, rol text not null,
  carrier text, client text, creado timestamptz not null default now(),
  expires_at timestamptz not null default now()+interval '30 days');

create table if not exists public.lm_bookings(
  key text not null, id text not null, data jsonb not null, client_id text, direct_to text,
  hist boolean not null default false, borrado boolean not null default false,
  v bigint not null default nextval('public.lm_v'), actualizado timestamptz not null default now(), por text,
  primary key(key,id));
create index if not exists lm_bookings_v on public.lm_bookings(key,v);

create table if not exists public.lm_contenedores(
  key text not null, id text not null, booking_id text not null, data jsonb not null,
  carrier_ids text[] not null default '{}', chofer_ids text[] not null default '{}',
  hist boolean not null default false, borrado boolean not null default false,
  v bigint not null default nextval('public.lm_v'), actualizado timestamptz not null default now(), por text,
  primary key(key,id));
create index if not exists lm_cont_v on public.lm_contenedores(key,v);
create index if not exists lm_cont_bk on public.lm_contenedores(key,booking_id);
create index if not exists lm_cont_chofer on public.lm_contenedores using gin(chofer_ids);
create index if not exists lm_cont_carrier on public.lm_contenedores using gin(carrier_ids);

-- Marcas de tiempo de los contenedores, con la hora del servidor (solo se agregan)
create table if not exists public.lm_marcas(
  id bigserial primary key, key text not null, contenedor_id text not null, booking_id text,
  marca text not null, ts timestamptz not null default now(), quien text, rol text);
create index if not exists lm_marcas_c on public.lm_marcas(key,contenedor_id);

-- Flota: la cédula va cifrada (pgcrypto con clave en Vault) y con huella para entrar
create table if not exists public.lm_choferes(
  key text not null, id text not null, carrier_id text, data jsonb not null default '{}',
  ced_cifrada bytea, ced_hash text, activo boolean not null default true, borrado boolean not null default false,
  v bigint not null default nextval('public.lm_v'), actualizado timestamptz not null default now(), primary key(key,id));
create unique index if not exists lm_choferes_ced on public.lm_choferes(key,ced_hash) where not borrado and ced_hash is not null;

create table if not exists public.lm_camiones(
  key text not null, id text not null, carrier_id text, data jsonb not null default '{}', borrado boolean not null default false,
  v bigint not null default nextval('public.lm_v'), actualizado timestamptz not null default now(), primary key(key,id));

create table if not exists public.lm_personal(
  key text not null, id text not null, bodega_id text, data jsonb not null default '{}',
  ced_cifrada bytea, ced_hash text, activo boolean not null default true, borrado boolean not null default false,
  v bigint not null default nextval('public.lm_v'), actualizado timestamptz not null default now(), primary key(key,id));
create unique index if not exists lm_personal_ced on public.lm_personal(key,ced_hash) where not borrado and ced_hash is not null;

-- Resto del estado por bloque (ajustes, transportistas, clientes, usuarios sin contraseña, cotizaciones…)
create table if not exists public.lm_bloques(
  key text not null, nombre text not null, data jsonb, v bigint not null default nextval('public.lm_v'),
  actualizado timestamptz not null default now(), por text, primary key(key,nombre));

-- Bitácora: sin UPDATE ni DELETE para nadie
create table if not exists public.lm_bitacora(
  id bigserial primary key, key text not null, at timestamptz not null default now(), quien text, rol text,
  texto text not null, refs text[] not null default '{}', v bigint not null default nextval('public.lm_v'));
create index if not exists lm_bitacora_v on public.lm_bitacora(key,v);

create table if not exists public.lm_avisos(
  id bigserial primary key, key text not null, para text not null, titulo text, texto text, bk text, de text,
  at timestamptz not null default now(), leido boolean not null default false, push_enviado boolean not null default false,
  v bigint not null default nextval('public.lm_v'));
create index if not exists lm_avisos_para on public.lm_avisos(key,para,v);

create table if not exists public.lm_push_subs(
  endpoint text primary key, key text not null, quien text not null, p256dh text not null, auth text not null,
  actualizado timestamptz not null default now());
create table if not exists public.lm_push_config(id int primary key, public_key text, private_key text);

do $$ declare t text; begin
  foreach t in array array['lm_usuarios','lm_sesiones','lm_bookings','lm_contenedores','lm_marcas','lm_choferes','lm_camiones',
    'lm_personal','lm_bloques','lm_bitacora','lm_avisos','lm_push_subs','lm_push_config'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

create or replace function public.lm_inmutable() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'INMUTABLE: % no admite %', tg_table_name, tg_op; end $$;
drop trigger if exists lm_bitacora_inmutable on public.lm_bitacora;
create trigger lm_bitacora_inmutable before update or delete on public.lm_bitacora for each row execute function public.lm_inmutable();
drop trigger if exists lm_bitacora_truncate on public.lm_bitacora;
create trigger lm_bitacora_truncate before truncate on public.lm_bitacora for each statement execute function public.lm_inmutable();
drop trigger if exists lm_marcas_inmutable on public.lm_marcas;
create trigger lm_marcas_inmutable before update or delete on public.lm_marcas for each row execute function public.lm_inmutable();
drop trigger if exists lm_marcas_truncate on public.lm_marcas;
create trigger lm_marcas_truncate before truncate on public.lm_marcas for each statement execute function public.lm_inmutable();

-- ===== Cédulas =====
do $$ begin
  if not exists (select 1 from vault.secrets where name='lm_cedula') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'lm_cedula','Clave de cifrado de cédulas · DP Bridge');
  end if;
end $$;
create or replace function public.lm_clave() returns text language sql stable security definer set search_path='' as $$
  select decrypted_secret from vault.decrypted_secrets where name='lm_cedula' limit 1 $$;
create or replace function public.lm_norm_ced(p text) returns text language sql immutable set search_path='' as $$
  select upper(regexp_replace(coalesce(p,''),'\s','','g')) $$;
create or replace function public.lm_ced_hash(p text) returns text language sql stable security definer set search_path='' as $$
  select encode(extensions.digest(public.lm_norm_ced(p)||'|'||public.lm_clave(),'sha256'),'hex') $$;
create or replace function public.lm_ced_cifrar(p text) returns bytea language sql stable security definer set search_path='' as $$
  select extensions.pgp_sym_encrypt(public.lm_norm_ced(p), public.lm_clave()) $$;
create or replace function public.lm_ced_leer(p bytea) returns text language sql stable security definer set search_path='' as $$
  select case when p is null then null else extensions.pgp_sym_decrypt(p, public.lm_clave()) end $$;

-- ===== Sesión y visibilidad =====
create or replace function public.lm_ses(p_token uuid, p_key text) returns public.lm_sesiones
language plpgsql stable security definer set search_path='' as $$
declare s public.lm_sesiones;
begin
  perform public.lm_key_ok(p_key);
  select * into s from public.lm_sesiones where token=p_token and key=p_key and expires_at>now();
  if s.token is null then raise exception 'SESION' using errcode='28000'; end if;
  if s.rol='chofer' then
    if not exists(select 1 from public.lm_choferes where key=p_key and id=s.quien and activo and not borrado) then raise exception 'SESION' using errcode='28000'; end if;
  elsif s.rol='bodegaop' then
    if not exists(select 1 from public.lm_personal where key=p_key and id=s.quien and activo and not borrado) then raise exception 'SESION' using errcode='28000'; end if;
  elsif s.quien<>'sistema' and not exists(select 1 from public.lm_usuarios where key=p_key and u=s.quien and activo) then
    raise exception 'SESION' using errcode='28000';
  end if;
  return s;
end $$;

-- Un contenedor: oficina todo; transportista lo suyo y lo ofertado a él; cliente lo de su cliente;
-- chofer solo los viajes donde es el chofer; bodega lo que pasa por bodega.
create or replace function public.lm_ve_cont(s public.lm_sesiones, c public.lm_contenedores, b public.lm_bookings) returns boolean
language sql stable set search_path='' as $$
  select case
    when public.lm_oficina(s.rol) then true
    when s.rol='transportista' then s.carrier = any(c.carrier_ids)
      or (cardinality(c.carrier_ids)=0 and not c.hist and (b.direct_to is null or b.direct_to=s.carrier))
    when s.rol='cliente' then b.client_id is null or b.client_id=s.client
    when s.rol='chofer' then s.quien = any(c.chofer_ids)
    when s.rol='bodegaop' then not c.hist and (c.data->>'status' in ('retiro','bodega','transito') or c.data ? 'bod')
    else false end $$;

create or replace function public.lm_ve_bk(s public.lm_sesiones, b public.lm_bookings) returns boolean
language sql stable set search_path='' as $$
  select case
    when public.lm_oficina(s.rol) then true
    when s.rol='cliente' then b.client_id is null or b.client_id=s.client
    when s.rol='transportista' and not b.hist and (b.direct_to is null or b.direct_to=s.carrier) then true
    else exists(select 1 from public.lm_contenedores c where c.key=b.key and c.booking_id=b.id and not c.borrado and public.lm_ve_cont(s,c,b)) end $$;

create or replace function public.lm_filtra(d jsonb, campo text, valor text) returns jsonb language sql immutable set search_path='' as $$
  select coalesce((select jsonb_agg(x) from jsonb_array_elements(case when jsonb_typeof(d)='array' then d else '[]' end) x where x->>campo=valor),'[]') $$;

create or replace function public.lm_bloque(s public.lm_sesiones, n text, d jsonb) returns jsonb language sql stable set search_path='' as $$
  select case
    when public.lm_oficina(s.rol) then d
    when n in ('settings','carriers','clients','users','bodegas','tramosV','choferV','docsV','ffSeeded','impoSeeded','alertInit') then d
    when n='confs' and s.rol='transportista' then public.lm_filtra(d,'carrierId',s.carrier)
    when n='incid' and s.rol in ('transportista','chofer') then public.lm_filtra(d,'carrierId',s.carrier)
    when n in ('quotes','ships') and s.rol='cliente' then public.lm_filtra(d,'clientId',s.client)
    else null end $$;

-- ===== Ayudas de escritura =====
create or replace function public.lm_solo(j jsonb, ks text[]) returns jsonb language sql immutable set search_path='' as $$
  select coalesce((select jsonb_object_agg(k,v) from jsonb_each(coalesce(j,'{}')) e(k,v) where k = any(ks)),'{}') $$;

create or replace function public.lm_ids(d jsonb, f text) returns text[] language sql immutable set search_path='' as $$
  select coalesce(array_agg(distinct x) filter (where x is not null and x<>''),'{}') from (
    select d->>f x union all
    select t->>f from jsonb_array_elements(case when jsonb_typeof(d->'tramos')='array' then d->'tramos' else '[]' end) t) q $$;

-- Hora del servidor: cada marca nueva del contenedor, de los tramos y de la bitácora de bodega
-- se guarda con la hora en que llega al servidor (no la del teléfono). Fuera de oficina, una marca ya puesta no cambia.
create or replace function public.lm_sellar(od jsonb, nd jsonb, ms bigint, ofi boolean) returns jsonb
language plpgsql immutable set search_path='' as $$
declare k text; i int; f text; ot jsonb; n int;
begin
  od := coalesce(od,'{}'); ot := case when jsonb_typeof(od->'t')='object' then od->'t' else '{}' end;
  if jsonb_typeof(nd->'t')='object' then
    for k in select jsonb_object_keys(nd->'t') loop
      if ot ? k then
        if not ofi then nd := jsonb_set(nd, array['t',k], ot->k); end if;
      else nd := jsonb_set(nd, array['t',k], to_jsonb(ms)); end if;
    end loop;
  end if;
  if jsonb_typeof(nd->'tramos')='array' and jsonb_array_length(nd->'tramos')>0 then
    for i in 0..jsonb_array_length(nd->'tramos')-1 loop
      continue when jsonb_typeof(nd->'tramos'->i) is distinct from 'object';
      foreach f in array array['ret','ent','asg'] loop
        if jsonb_typeof(nd->'tramos'->i->f)='number' and jsonb_typeof(od->'tramos'->i->f) is distinct from 'number' then
          nd := jsonb_set(nd, array['tramos',i::text,f], to_jsonb(ms));
        end if;
      end loop;
    end loop;
  end if;
  if jsonb_typeof(nd->'bod'->'hist')='array' then
    n := case when jsonb_typeof(od->'bod'->'hist')='array' then jsonb_array_length(od->'bod'->'hist') else 0 end;
    if jsonb_array_length(nd->'bod'->'hist')>n then
      for i in n..jsonb_array_length(nd->'bod'->'hist')-1 loop
        if jsonb_typeof(nd->'bod'->'hist'->i)='object' then nd := jsonb_set(nd, array['bod','hist',i::text,'at'], to_jsonb(ms)); end if;
      end loop;
    end if;
    if coalesce(od->'bod'->>'estado','')<>coalesce(nd->'bod'->>'estado','') and nd->'bod' ? 'desde' then
      nd := jsonb_set(nd,'{bod,desde}',to_jsonb(ms));
    end if;
  end if;
  return nd;
end $$;

-- Listas compartidas (confirmaciones, incidencias, cotizaciones): fuera de oficina solo se agregan
-- o cambian los elementos propios; nunca se borran los de otros.
create or replace function public.lm_unir(s public.lm_sesiones, od jsonb, nd jsonb) returns jsonb
language plpgsql stable set search_path='' as $$
declare r jsonb := case when jsonb_typeof(od)='array' then od else '[]' end; x jsonb; idx int; own boolean;
begin
  if jsonb_typeof(nd) is distinct from 'array' then return r; end if;
  for x in select * from jsonb_array_elements(nd) loop
    continue when r @> jsonb_build_array(x);
    own := (x->>'carrierId' is not null and x->>'carrierId'=s.carrier) or (x->>'clientId' is not null and x->>'clientId'=s.client)
        or x->>'by'=s.quien or x->>'u'=s.quien;
    idx := null;
    if x ? 'id' then select (o-1)::int into idx from jsonb_array_elements(r) with ordinality e(v,o) where e.v->>'id'=x->>'id' limit 1; end if;
    if idx is not null then
      if own then r := jsonb_set(r, array[idx::text], x); end if;
    elsif own then r := jsonb_build_array(x) || r;
    end if;
  end loop;
  return r;
end $$;

-- ===== Aplicar cambios (todas las escrituras pasan por aquí) =====
create or replace function public.lm_aplicar(s public.lm_sesiones, p_c jsonb, p_sello boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  it jsonb; nd jsonb; o public.lm_contenedores; ob public.lm_bookings; bk public.lm_bookings;
  oc public.lm_choferes; ocm public.lm_camiones; op public.lm_personal;
  ms bigint := public.lm_ms(); ign jsonb := '[]'; avs bigint[]; k text; nb text; ced text; ofi boolean := public.lm_oficina(s.rol);
  cids text[]; dids text[]; wl text[]; borrar boolean;
begin
  -- Bookings (sin contenedores)
  for it in select * from jsonb_array_elements(coalesce(p_c->'bookings','[]')) loop
    ob := null; select * into ob from public.lm_bookings where key=s.key and id=it->>'id';
    nd := coalesce(it->'data','{}') - 'containers'; borrar := coalesce((it->>'borrar')::boolean,false);
    if borrar then
      if ofi and ob.id is not null then
        update public.lm_bookings set borrado=true, v=nextval('public.lm_v'), actualizado=now(), por=s.quien where key=s.key and id=ob.id;
        update public.lm_contenedores set borrado=true, v=nextval('public.lm_v'), actualizado=now(), por=s.quien where key=s.key and booking_id=ob.id;
      else ign := ign || jsonb_build_object('booking',it->>'id'); end if;
      continue;
    end if;
    if ofi then null;
    elsif s.rol='cliente' and (ob.id is null or public.lm_ve_bk(s,ob)) and coalesce(nd->>'clientId',s.client) = s.client then null;
    elsif s.rol='transportista' and ob.id is not null and public.lm_ve_bk(s,ob) then
      wl := array['declines','hidden','dchk']; nd := (ob.data - wl) || public.lm_solo(nd, wl);
    else ign := ign || jsonb_build_object('booking',it->>'id'); continue; end if;
    insert into public.lm_bookings as b (key,id,data,client_id,direct_to,hist,borrado,v,actualizado,por)
      values (s.key, it->>'id', nd, nd->>'clientId', case when nd->>'mode'='directo' then nd->>'directTo' end,
              case when ofi then coalesce((it->>'hist')::boolean, ob.hist, false) else coalesce(ob.hist,false) end,
              false, nextval('public.lm_v'), now(), s.quien)
      on conflict (key,id) do update set data=excluded.data, client_id=excluded.client_id, direct_to=excluded.direct_to,
        hist=excluded.hist, borrado=false, v=excluded.v, actualizado=now(), por=excluded.por;
  end loop;

  -- Contenedores
  for it in select * from jsonb_array_elements(coalesce(p_c->'contenedores','[]')) loop
    o := null; bk := null;
    select * into o from public.lm_contenedores where key=s.key and id=it->>'id';
    nb := coalesce(it->>'booking_id', o.booking_id);
    select * into bk from public.lm_bookings where key=s.key and id=nb;
    nd := coalesce(it->'data','{}'); borrar := coalesce((it->>'borrar')::boolean,false);
    if borrar then
      if ofi and o.id is not null then
        update public.lm_contenedores set borrado=true, v=nextval('public.lm_v'), actualizado=now(), por=s.quien where key=s.key and id=o.id;
      else ign := ign || jsonb_build_object('contenedor',it->>'id'); end if;
      continue;
    end if;
    if nb is null then ign := ign || jsonb_build_object('contenedor',it->>'id'); continue; end if;
    if ofi then null;
    elsif s.rol='transportista' and ((o.id is null and bk.id is not null and public.lm_ve_bk(s,bk)) or (o.id is not null and public.lm_ve_cont(s,o,bk))) then null;
    elsif s.rol='cliente' and bk.id is not null and public.lm_ve_bk(s,bk) then
      wl := array['carrierId','driverId','truckId','driver','plate','tramos'];
      nd := (nd - wl) || public.lm_solo(o.data, wl);
    elsif s.rol='chofer' and o.id is not null and s.quien = any(o.chofer_ids) then null;
    elsif s.rol='bodegaop' and o.id is not null and public.lm_ve_cont(s,o,bk) then
      wl := array['bod','status','t','proofs','seal','loaded','recv','ramp','rampa','number','eirPend'];
      nd := (o.data - wl) || public.lm_solo(nd, wl);
    else ign := ign || jsonb_build_object('contenedor',it->>'id'); continue; end if;
    if p_sello then nd := public.lm_sellar(o.data, nd, ms, ofi); end if;
    cids := public.lm_ids(nd,'carrierId'); dids := public.lm_ids(nd,'driverId');
    -- Un transportista no pasa viajes a otro; un chofer no se quita de su viaje ni lo pasa a otro transportista
    if s.rol='transportista' and not (cids <@ (coalesce(o.carrier_ids,'{}') || array[s.carrier])) then ign := ign || jsonb_build_object('contenedor',it->>'id'); continue; end if;
    if s.rol='chofer' and (not (cids <@ o.carrier_ids) or not (s.quien = any(dids))) then ign := ign || jsonb_build_object('contenedor',it->>'id'); continue; end if;
    insert into public.lm_contenedores (key,id,booking_id,data,carrier_ids,chofer_ids,hist,borrado,v,actualizado,por)
      values (s.key, it->>'id', nb, nd, cids, dids,
              case when ofi then coalesce((it->>'hist')::boolean, o.hist, false) else coalesce(o.hist,false) end,
              false, nextval('public.lm_v'), now(), s.quien)
      on conflict (key,id) do update set booking_id=excluded.booking_id, data=excluded.data, carrier_ids=excluded.carrier_ids,
        chofer_ids=excluded.chofer_ids, hist=excluded.hist, borrado=false, v=excluded.v, actualizado=now(), por=excluded.por;
    if p_sello and jsonb_typeof(nd->'t')='object' then
      insert into public.lm_marcas(key,contenedor_id,booking_id,marca,quien,rol)
        select s.key, it->>'id', nb, m, s.quien, s.rol from jsonb_object_keys(nd->'t') m
        where coalesce(o.data->'t'->m,'null'::jsonb)='null'::jsonb;
    end if;
  end loop;

  -- Bloques
  for k, nd in select e.key, e.value from jsonb_each(coalesce(p_c->'bloques','{}')) e loop
    if k='users' then
      if s.rol<>'admin' or jsonb_typeof(nd) is distinct from 'array' then ign := ign || jsonb_build_object('bloque',k); continue; end if;
      for it in select * from jsonb_array_elements(nd) loop
        continue when coalesce(it->>'u','')='';
        insert into public.lm_usuarios as us (key,u,nombre,rol,carrier,client,pass_hash,activo)
          values (s.key, lower(it->>'u'), it->>'n', coalesce(it->>'role','cliente'), it->>'carrier', it->>'client',
                  case when coalesce(it->>'pass','')<>'' then extensions.crypt(it->>'pass', extensions.gen_salt('bf')) end,
                  coalesce((it->>'active')::boolean,true))
          on conflict (key,u) do update set nombre=excluded.nombre, rol=excluded.rol, carrier=excluded.carrier, client=excluded.client,
            activo=excluded.activo, pass_hash=coalesce(excluded.pass_hash, us.pass_hash);
      end loop;
      nd := (select coalesce(jsonb_agg(x - 'pass'),'[]') from jsonb_array_elements(nd) x);
    elsif ofi then
      if k='bodegas' and jsonb_typeof(nd)='array' then nd := (select coalesce(jsonb_agg(x - 'personal'),'[]') from jsonb_array_elements(nd) x); end if;
    elsif (k in ('confs','incid') and s.rol in ('transportista','chofer')) or (k in ('quotes','ships','incid') and s.rol='cliente') then
      nd := public.lm_unir(s, (select data from public.lm_bloques where key=s.key and nombre=k), nd);
    else ign := ign || jsonb_build_object('bloque',k); continue; end if;
    insert into public.lm_bloques(key,nombre,data,v,actualizado,por) values (s.key,k,nd,nextval('public.lm_v'),now(),s.quien)
      on conflict (key,nombre) do update set data=excluded.data, v=excluded.v, actualizado=now(), por=excluded.por;
  end loop;

  -- Flota: choferes (oficina, o el transportista dueño)
  for it in select * from jsonb_array_elements(coalesce(p_c->'choferes','[]')) loop
    oc := null; select * into oc from public.lm_choferes where key=s.key and id=it->>'id';
    nd := coalesce(it->'data','{}'); borrar := coalesce((it->>'borrar')::boolean,false);
    if not (ofi or (s.rol='transportista' and coalesce(oc.carrier_id, nd->>'carrierId')=s.carrier and (borrar or nd->>'carrierId'=s.carrier))) then
      ign := ign || jsonb_build_object('chofer',it->>'id'); continue; end if;
    if borrar then
      update public.lm_choferes set borrado=true, v=nextval('public.lm_v'), actualizado=now() where key=s.key and id=it->>'id'; continue; end if;
    ced := nullif(trim(coalesce(nd->>'ced','')),''); nd := nd - 'ced';
    begin
      insert into public.lm_choferes as ch (key,id,carrier_id,data,ced_cifrada,ced_hash,activo,borrado,v,actualizado)
        values (s.key, it->>'id', nd->>'carrierId', nd,
                case when ced is not null then public.lm_ced_cifrar(ced) end, case when ced is not null then public.lm_ced_hash(ced) end,
                coalesce((nd->>'activo')::boolean,true), false, nextval('public.lm_v'), now())
        on conflict (key,id) do update set carrier_id=excluded.carrier_id, data=excluded.data,
          ced_cifrada=coalesce(excluded.ced_cifrada, ch.ced_cifrada), ced_hash=coalesce(excluded.ced_hash, ch.ced_hash),
          activo=excluded.activo, borrado=false, v=excluded.v, actualizado=now();
    exception when unique_violation then ign := ign || jsonb_build_object('chofer',it->>'id','motivo','CEDULA_REPETIDA');
    end;
  end loop;

  for it in select * from jsonb_array_elements(coalesce(p_c->'camiones','[]')) loop
    ocm := null; select * into ocm from public.lm_camiones where key=s.key and id=it->>'id';
    nd := coalesce(it->'data','{}'); borrar := coalesce((it->>'borrar')::boolean,false);
    if not (ofi or (s.rol='transportista' and coalesce(ocm.carrier_id, nd->>'carrierId')=s.carrier and (borrar or nd->>'carrierId'=s.carrier))) then
      ign := ign || jsonb_build_object('camion',it->>'id'); continue; end if;
    if borrar then update public.lm_camiones set borrado=true, v=nextval('public.lm_v'), actualizado=now() where key=s.key and id=it->>'id'; continue; end if;
    insert into public.lm_camiones (key,id,carrier_id,data,borrado,v,actualizado) values (s.key,it->>'id',nd->>'carrierId',nd,false,nextval('public.lm_v'),now())
      on conflict (key,id) do update set carrier_id=excluded.carrier_id, data=excluded.data, borrado=false, v=excluded.v, actualizado=now();
  end loop;

  -- Personal de bodega (oficina)
  for it in select * from jsonb_array_elements(coalesce(p_c->'personal','[]')) loop
    nd := coalesce(it->'data','{}'); borrar := coalesce((it->>'borrar')::boolean,false);
    if not ofi then ign := ign || jsonb_build_object('personal',it->>'id'); continue; end if;
    if borrar then update public.lm_personal set borrado=true, v=nextval('public.lm_v'), actualizado=now() where key=s.key and id=it->>'id'; continue; end if;
    ced := nullif(trim(coalesce(nd->>'ced','')),''); nd := nd - 'ced';
    begin
      insert into public.lm_personal as pe (key,id,bodega_id,data,ced_cifrada,ced_hash,activo,borrado,v,actualizado)
        values (s.key, it->>'id', coalesce(it->>'bodega','clp'), nd,
                case when ced is not null then public.lm_ced_cifrar(ced) end, case when ced is not null then public.lm_ced_hash(ced) end,
                coalesce((nd->>'activo')::boolean,true), false, nextval('public.lm_v'), now())
        on conflict (key,id) do update set bodega_id=excluded.bodega_id, data=excluded.data,
          ced_cifrada=coalesce(excluded.ced_cifrada, pe.ced_cifrada), ced_hash=coalesce(excluded.ced_hash, pe.ced_hash),
          activo=excluded.activo, borrado=false, v=excluded.v, actualizado=now();
    exception when unique_violation then ign := ign || jsonb_build_object('personal',it->>'id','motivo','CEDULA_REPETIDA');
    end;
  end loop;

  -- Bitácora (la hora la pone el servidor; al sembrar se conserva la original)
  insert into public.lm_bitacora(key,at,quien,rol,texto,refs)
    select s.key, case when p_sello or x->>'at' is null then now() else to_timestamp((x->>'at')::bigint/1000.0) end,
           case when p_sello then s.quien else coalesce(x->>'u',s.quien) end, case when p_sello then s.rol else coalesce(x->>'r',s.rol) end,
           left(x->>'t',500),
           coalesce(array(select jsonb_array_elements_text(case when jsonb_typeof(x->'refs')='array' then x->'refs' else '[]' end)),'{}')
    from jsonb_array_elements(coalesce(p_c->'log','[]')) x where coalesce(x->>'t','')<>'';

  -- Avisos para otros perfiles (el push lo manda la función push-lastmile)
  with ins as (
    insert into public.lm_avisos(key,para,titulo,texto,bk,de)
      select s.key, x->>'para', left(x->>'t',120), left(x->>'x',300), x->>'bk', s.quien
      from (select * from jsonb_array_elements(coalesce(p_c->'avisos','[]')) limit 200) a(x)
      where coalesce(x->>'para','')<>'' and x->>'para'<>s.quien
    returning id)
  select array_agg(id) into avs from ins;

  return jsonb_build_object('ok',true,'ignorados',ign,'avisos',coalesce(to_jsonb(avs),'[]'::jsonb));
end $$;

-- ===== Funciones públicas =====
create or replace function public.lm_sesion_nueva(p_key text, p_quien text, p_rol text, p_carrier text, p_client text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare t uuid;
begin
  delete from public.lm_sesiones where expires_at<now();
  insert into public.lm_sesiones(key,quien,rol,carrier,client) values (p_key,p_quien,p_rol,p_carrier,p_client) returning token into t;
  return jsonb_build_object('token',t,'yo',jsonb_build_object('quien',p_quien,'rol',p_rol,'carrier',p_carrier,'client',p_client));
end $$;

create or replace function public.lm_login(p_key text, p_u text, p_pass text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare us public.lm_usuarios;
begin
  perform public.lm_key_ok(p_key);
  select * into us from public.lm_usuarios x where x.key=p_key and x.u=lower(trim(p_u)) and x.activo;
  if us.u is null or us.pass_hash is null or us.pass_hash <> extensions.crypt(coalesce(p_pass,''), us.pass_hash) then
    perform pg_sleep(0.5); raise exception 'CREDENCIALES' using errcode='28000';
  end if;
  return public.lm_sesion_nueva(p_key, us.u, us.rol, us.carrier, us.client);
end $$;

create or replace function public.lm_login_chofer(p_key text, p_ced text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.lm_choferes;
begin
  perform public.lm_key_ok(p_key);
  select * into c from public.lm_choferes where key=p_key and ced_hash=public.lm_ced_hash(p_ced) and not borrado;
  if c.id is null then perform pg_sleep(0.5); raise exception 'CEDULA' using errcode='28000'; end if;
  if not c.activo then raise exception 'INACTIVO' using errcode='28000'; end if;
  return public.lm_sesion_nueva(p_key, c.id, 'chofer', c.carrier_id, null);
end $$;

create or replace function public.lm_login_bodega(p_key text, p_persona text, p_ced text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare pe public.lm_personal;
begin
  perform public.lm_key_ok(p_key);
  select * into pe from public.lm_personal where key=p_key and id=p_persona and not borrado and activo;
  if pe.id is null or pe.ced_hash is distinct from public.lm_ced_hash(p_ced) then perform pg_sleep(0.5); raise exception 'CEDULA' using errcode='28000'; end if;
  return public.lm_sesion_nueva(p_key, pe.id, 'bodegaop', null, null);
end $$;

-- Lo mínimo para la pantalla de entrada de bodega: bodegas, nombres del personal activo y cuántos contenedores hay hoy
create or replace function public.lm_bodega_publica(p_key text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform public.lm_key_ok(p_key);
  return coalesce((select jsonb_agg(jsonb_build_object('id',b->>'id','n',b->>'n','lugar',b->>'lugar',
      'hoy',(select count(*) from public.lm_contenedores c where c.key=p_key and not c.borrado and not c.hist and c.data->>'status' in ('retiro','bodega')),
      'personal',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'n',p.data->>'n','activo',p.activo) order by p.data->>'n')
                  from public.lm_personal p where p.key=p_key and not p.borrado and p.activo and p.bodega_id=b->>'id'),'[]')))
    from public.lm_bloques bl, jsonb_array_elements(bl.data) b where bl.key=p_key and bl.nombre='bodegas'),'[]');
end $$;

create or replace function public.lm_salir(p_token uuid) returns void language sql security definer set search_path='' as $$
  delete from public.lm_sesiones where token=p_token $$;

create or replace function public.lm_guardar(p_token uuid, p_key text, p_cambios jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  return public.lm_aplicar(public.lm_ses(p_token,p_key), p_cambios, true);
end $$;

-- Cambios desde la versión p_desde (0 = todo lo que este perfil puede ver).
-- Repite lo tocado en los últimos 15 s para no perder escrituras que terminaron después de leer la versión.
create or replace function public.lm_cambios(p_token uuid, p_key text, p_desde bigint default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare s public.lm_sesiones; hasta bigint; ini boolean := coalesce(p_desde,0)<=0; ofi boolean; cedOk boolean; r jsonb;
  rec timestamptz := now()-interval '15 seconds';
begin
  s := public.lm_ses(p_token,p_key); ofi := public.lm_oficina(s.rol);
  select last_value into hasta from public.lm_v;
  r := jsonb_build_object('v',hasta,'ini',ini,'ms',public.lm_ms(),
    'yo',jsonb_build_object('quien',s.quien,'rol',s.rol,'carrier',s.carrier,'client',s.client));

  r := r || jsonb_build_object('contenedores', coalesce((
    select jsonb_agg(case when not c.borrado and public.lm_ve_cont(s,c,b)
             then jsonb_build_object('id',c.id,'b',c.booking_id,'h',c.hist,'d',c.data)
             else jsonb_build_object('id',c.id,'b',c.booking_id,'fuera',true) end)
    from public.lm_contenedores c left join public.lm_bookings b on b.key=c.key and b.id=c.booking_id
    where c.key=p_key and case when ini then not c.borrado and public.lm_ve_cont(s,c,b) else (c.v>p_desde or c.actualizado>rec) end),'[]'));

  r := r || jsonb_build_object('bookings', coalesce((
    select jsonb_agg(case when not b.borrado and public.lm_ve_bk(s,b)
             then jsonb_build_object('id',b.id,'h',b.hist,'d',b.data)
             else jsonb_build_object('id',b.id,'fuera',true) end)
    from public.lm_bookings b
    where b.key=p_key and case when ini then not b.borrado and public.lm_ve_bk(s,b)
      else (b.v>p_desde or b.actualizado>rec or exists(select 1 from public.lm_contenedores c where c.key=b.key and c.booking_id=b.id and (c.v>p_desde or c.actualizado>rec))) end),'[]'));

  r := r || jsonb_build_object('bloques', coalesce((
    select jsonb_object_agg(x.nombre, public.lm_bloque(s,x.nombre,x.data)) from public.lm_bloques x
    where x.key=p_key and (ini or x.v>p_desde or x.actualizado>rec) and public.lm_bloque(s,x.nombre,x.data) is not null),'{}'));

  cedOk := ofi or s.rol='transportista';
  r := r || jsonb_build_object('choferes', coalesce((
    select jsonb_agg(case when not c.borrado and (ofi or (s.rol='transportista' and c.carrier_id=s.carrier) or (s.rol='chofer' and c.id=s.quien))
             then jsonb_build_object('id',c.id,'d',c.data || jsonb_build_object('activo',c.activo)
                  || case when cedOk or c.id=s.quien then jsonb_build_object('ced',public.lm_ced_leer(c.ced_cifrada)) else '{}'::jsonb end)
             else jsonb_build_object('id',c.id,'fuera',true) end)
    from public.lm_choferes c where c.key=p_key
      and case when ini then not c.borrado and (ofi or (s.rol='transportista' and c.carrier_id=s.carrier) or (s.rol='chofer' and c.id=s.quien))
          else (c.v>p_desde or c.actualizado>rec) end),'[]'));

  r := r || jsonb_build_object('camiones', coalesce((
    select jsonb_agg(case when not c.borrado and (ofi or s.rol='bodegaop' or c.carrier_id=s.carrier)
             then jsonb_build_object('id',c.id,'d',c.data) else jsonb_build_object('id',c.id,'fuera',true) end)
    from public.lm_camiones c where c.key=p_key
      and case when ini then not c.borrado and (ofi or s.rol='bodegaop' or c.carrier_id=s.carrier) else (c.v>p_desde or c.actualizado>rec) end),'[]'));

  r := r || jsonb_build_object('personal', coalesce((
    select jsonb_agg(case when not p.borrado and (ofi or s.rol='bodegaop')
             then jsonb_build_object('id',p.id,'bod',p.bodega_id,'d',p.data || jsonb_build_object('activo',p.activo)
                  || case when s.rol in ('admin','coord','bodega') or p.id=s.quien then jsonb_build_object('ced',public.lm_ced_leer(p.ced_cifrada)) else '{}'::jsonb end)
             else jsonb_build_object('id',p.id,'fuera',true) end)
    from public.lm_personal p where p.key=p_key
      and case when ini then not p.borrado and (ofi or s.rol='bodegaop') else (p.v>p_desde or p.actualizado>rec) end),'[]'));

  r := r || jsonb_build_object('log', coalesce((
    select jsonb_agg(jsonb_build_object('id',l.id,'at',floor(extract(epoch from l.at)*1000)::bigint,'t',l.texto,'u',l.quien,'r',l.rol,'refs',to_jsonb(l.refs)) order by l.id desc)
    from (select * from public.lm_bitacora l where l.key=p_key and (ofi or l.quien=s.quien)
            and (ini or l.v>p_desde or l.at>rec) order by l.id desc limit 400) l),'[]'));

  r := r || jsonb_build_object('avisos', coalesce((
    select jsonb_agg(jsonb_build_object('id',a.id,'t',a.titulo,'x',a.texto,'bk',a.bk,'at',floor(extract(epoch from a.at)*1000)::bigint,'r',a.leido) order by a.id desc)
    from (select * from public.lm_avisos a where a.key=p_key and a.para=s.quien and (ini or a.v>p_desde or a.at>rec) order by a.id desc limit 40) a),'[]'));
  return r;
end $$;

create or replace function public.lm_avisos_leidos(p_token uuid, p_key text, p_ids bigint[]) returns void
language plpgsql security definer set search_path='' as $$
declare s public.lm_sesiones;
begin
  s := public.lm_ses(p_token,p_key);
  update public.lm_avisos set leido=true where key=p_key and para=s.quien and (p_ids is null or id = any(p_ids));
end $$;

create or replace function public.lm_push_alta(p_token uuid, p_key text, p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path='' as $$
declare s public.lm_sesiones;
begin
  s := public.lm_ses(p_token,p_key);
  insert into public.lm_push_subs(endpoint,key,quien,p256dh,auth) values (p_endpoint,p_key,s.quien,p_p256dh,p_auth)
    on conflict (endpoint) do update set key=excluded.key, quien=excluded.quien, p256dh=excluded.p256dh, auth=excluded.auth, actualizado=now();
end $$;

create or replace function public.lm_push_baja(p_token uuid, p_endpoint text) returns void
language plpgsql security definer set search_path='' as $$
begin
  delete from public.lm_push_subs where endpoint=p_endpoint and quien=(select quien from public.lm_sesiones where token=p_token);
end $$;

-- ¿Puede esta sesión subir o ver el archivo? (la usa la función push-lastmile antes de firmar la URL)
create or replace function public.lm_ruta_ok(p_token uuid, p_key text, p_ruta text) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare s public.lm_sesiones; seg text; b public.lm_bookings;
begin
  s := public.lm_ses(p_token,p_key);
  if p_ruta is null or p_ruta ~ '\.\.' or p_ruta ~ '^/' then return false; end if;
  seg := split_part(p_ruta,'/',1);
  if public.lm_oficina(s.rol) then return true; end if;
  if seg in ('arch','q') then return seg='q' and s.rol='cliente'; end if;
  select * into b from public.lm_bookings where key=p_key and id=seg and not borrado;
  return b.id is not null and public.lm_ve_bk(s,b);
end $$;

-- Sembrar un espacio vacío de prueba o demo con el estado inicial que manda la app
create or replace function public.lm_sembrar(p_key text, p_cambios jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.lm_sesiones;
begin
  perform public.lm_key_ok(p_key);
  if p_key not in ('dp_bridge_demo','dp_bridge_test') then raise exception 'PERMISO'; end if;
  perform pg_advisory_xact_lock(hashtext('lm_sembrar_'||p_key));
  if exists(select 1 from public.lm_usuarios where key=p_key) then return jsonb_build_object('ok',false,'motivo','YA_SEMBRADO'); end if;
  s := row(gen_random_uuid(), p_key, 'sistema', 'admin', null, null, now(), now())::public.lm_sesiones;
  return public.lm_aplicar(s, p_cambios, false);
end $$;

-- Reiniciar la demo (solo admin y solo en demo o pruebas). La bitácora no se borra.
create or replace function public.lm_reiniciar(p_token uuid, p_key text, p_cambios jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.lm_sesiones;
begin
  s := public.lm_ses(p_token,p_key);
  if s.rol<>'admin' or p_key not in ('dp_bridge_demo','dp_bridge_test') then raise exception 'PERMISO'; end if;
  update public.lm_contenedores set borrado=true, v=nextval('public.lm_v'), actualizado=now() where key=p_key and not borrado;
  update public.lm_bookings set borrado=true, v=nextval('public.lm_v'), actualizado=now() where key=p_key and not borrado;
  update public.lm_choferes set borrado=true, v=nextval('public.lm_v'), actualizado=now() where key=p_key and not borrado;
  update public.lm_camiones set borrado=true, v=nextval('public.lm_v'), actualizado=now() where key=p_key and not borrado;
  update public.lm_personal set borrado=true, v=nextval('public.lm_v'), actualizado=now() where key=p_key and not borrado;
  update public.lm_avisos set leido=true where key=p_key;
  insert into public.lm_bitacora(key,quien,rol,texto) values (p_key,s.quien,s.rol,'Demo reiniciada con datos de ejemplo');
  return public.lm_aplicar(s, p_cambios - 'log', false);
end $$;

-- Cada usuario con contraseña cambia la suya: pide la actual (choferes y personal de bodega entran con cédula)
create or replace function public.lm_cambiar_clave(p_token uuid, p_key text, p_actual text, p_nueva text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.lm_sesiones; us public.lm_usuarios;
begin
  s := public.lm_ses(p_token, p_key);
  select * into us from public.lm_usuarios where key=p_key and u=s.quien and activo;
  if us.u is null or s.rol in ('chofer','bodegaop') then raise exception 'SIN_CLAVE' using errcode='28000'; end if;
  if us.pass_hash is null or us.pass_hash <> extensions.crypt(coalesce(p_actual,''), us.pass_hash) then
    perform pg_sleep(0.5); raise exception 'CLAVE_ACTUAL' using errcode='28000';
  end if;
  if length(coalesce(p_nueva,''))<6 then raise exception 'CLAVE_CORTA' using errcode='22023'; end if;
  update public.lm_usuarios set pass_hash=extensions.crypt(p_nueva, extensions.gen_salt('bf')) where key=p_key and u=us.u;
  return jsonb_build_object('ok',true);
end $$;

-- Permisos: solo las funciones públicas se pueden llamar desde la app
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig, p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname like 'lm\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname in ('lm_login','lm_login_chofer','lm_login_bodega','lm_bodega_publica','lm_salir','lm_guardar','lm_cambios',
                     'lm_avisos_leidos','lm_push_alta','lm_push_baja','lm_sembrar','lm_reiniciar','lm_cambiar_clave') then
      execute format('grant execute on function %s to anon, authenticated', f.sig);
    end if;
  end loop;
end $$;

-- Archivos (documentos y pruebas): bucket privado; solo URLs firmadas por push-lastmile
insert into storage.buckets(id,name,public,file_size_limit) values ('lm-archivos','lm-archivos',false,10485760)
  on conflict (id) do nothing;


-- ===== Topes de demo y pruebas (migraciones lm_topes_demo_prueba y lm_archivos_lista) =====
-- Demo y pruebas no crecen: se recortan bitácora, marcas, avisos, sesiones y filas borradas.
-- Producción (dp_bridge) sigue sin UPDATE ni DELETE en bitácora y marcas.
create or replace function public.lm_inmutable() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='DELETE' and old.key in ('dp_bridge_demo','dp_bridge_test') then return old; end if;
  raise exception 'INMUTABLE: % no admite %', tg_table_name, tg_op;
end $$;

create or replace function public.lm_recortar(p_key text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if p_key not in ('dp_bridge_demo','dp_bridge_test') then return; end if;
  delete from public.lm_bitacora where key=p_key and id not in (select id from public.lm_bitacora where key=p_key order by id desc limit 300);
  delete from public.lm_marcas where key=p_key and id not in (select id from public.lm_marcas where key=p_key order by id desc limit 300);
  delete from public.lm_avisos where key=p_key and id not in (select id from public.lm_avisos where key=p_key order by id desc limit 100);
  delete from public.lm_sesiones where key=p_key and creado<now()-interval '2 days';
  delete from public.lm_contenedores where key=p_key and borrado and actualizado<now()-interval '10 minutes';
  delete from public.lm_bookings where key=p_key and borrado and actualizado<now()-interval '10 minutes';
  delete from public.lm_choferes where key=p_key and borrado and actualizado<now()-interval '10 minutes';
  delete from public.lm_camiones where key=p_key and borrado and actualizado<now()-interval '10 minutes';
  delete from public.lm_personal where key=p_key and borrado and actualizado<now()-interval '10 minutes';
end $$;

create or replace function public.lm_guardar(p_token uuid, p_key text, p_cambios jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r jsonb;
begin
  r := public.lm_aplicar(public.lm_ses(p_token,p_key), p_cambios, true);
  perform public.lm_recortar(p_key);
  return r;
end $$;

create or replace function public.lm_reiniciar(p_token uuid, p_key text, p_cambios jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.lm_sesiones; r jsonb;
begin
  s := public.lm_ses(p_token,p_key);
  if s.rol<>'admin' or p_key not in ('dp_bridge_demo','dp_bridge_test') then raise exception 'PERMISO'; end if;
  update public.lm_contenedores set borrado=true, v=nextval('public.lm_v'), actualizado=now() where key=p_key and not borrado;
  update public.lm_bookings set borrado=true, v=nextval('public.lm_v'), actualizado=now() where key=p_key and not borrado;
  update public.lm_choferes set borrado=true, v=nextval('public.lm_v'), actualizado=now() where key=p_key and not borrado;
  update public.lm_camiones set borrado=true, v=nextval('public.lm_v'), actualizado=now() where key=p_key and not borrado;
  update public.lm_personal set borrado=true, v=nextval('public.lm_v'), actualizado=now() where key=p_key and not borrado;
  delete from public.lm_avisos where key=p_key;
  delete from public.lm_marcas where key=p_key;
  insert into public.lm_bitacora(key,quien,rol,texto) values (p_key,s.quien,s.rol,'Demo reiniciada con datos de ejemplo');
  r := public.lm_aplicar(s, p_cambios - 'log', false);
  delete from public.lm_contenedores where key=p_key and borrado;
  delete from public.lm_bookings where key=p_key and borrado;
  delete from public.lm_choferes where key=p_key and borrado;
  delete from public.lm_camiones where key=p_key and borrado;
  delete from public.lm_personal where key=p_key and borrado;
  perform public.lm_recortar(p_key);
  return r;
end $$;

create or replace function public.lm_limpiar_prueba(p_token uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.lm_sesiones; k text := 'dp_bridge_test';
begin
  s := public.lm_ses(p_token,k);
  if s.rol<>'admin' then raise exception 'PERMISO'; end if;
  delete from public.lm_contenedores where key=k; delete from public.lm_bookings where key=k;
  delete from public.lm_choferes where key=k; delete from public.lm_camiones where key=k; delete from public.lm_personal where key=k;
  delete from public.lm_bloques where key=k; delete from public.lm_bitacora where key=k; delete from public.lm_marcas where key=k;
  delete from public.lm_avisos where key=k; delete from public.lm_push_subs where key=k; delete from public.lm_usuarios where key=k;
  delete from public.lm_sesiones where key=k;
  return jsonb_build_object('ok',true);
end $$;

create or replace function public.lm_archivos(p_key text) returns setof text
language sql stable security definer set search_path='' as $$
  select name from storage.objects where bucket_id='lm-archivos' and name like p_key||'/%' $$;

revoke all on function public.lm_recortar(text) from public, anon, authenticated;
revoke all on function public.lm_archivos(text) from public, anon, authenticated;
revoke all on function public.lm_guardar(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.lm_guardar(uuid,text,jsonb) to anon, authenticated;
revoke all on function public.lm_reiniciar(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.lm_reiniciar(uuid,text,jsonb) to anon, authenticated;
revoke all on function public.lm_limpiar_prueba(uuid) from public, anon, authenticated;
grant execute on function public.lm_limpiar_prueba(uuid) to anon, authenticated;
