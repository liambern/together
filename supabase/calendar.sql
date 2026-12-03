-- Together: calendar feeds (one-way, app -> Google Calendar / any calendar app).
-- Paste this whole file into Supabase -> SQL Editor -> "New query" -> Run.
-- Safe to run more than once. Requires schema.sql to have been run first.
--
-- Each couple gets private feed links:
--   .../rest/v1/rpc/calendar?token=<calendar token>&feed=work   (work shifts)
--   .../rest/v1/rpc/calendar?token=<calendar token>&feed=us     (days together + plans)
-- The calendar token is sha256("<couple code>:calendar"), so a feed link only
-- lets someone READ the calendar; it never reveals the couple code itself.

-- PostgREST "any media type" handler: lets a function return raw bytes with
-- its own Content-Type (here text/calendar) whatever Accept header Google sends.
do $$
begin
  if not exists (
    select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
    where t.typname = '*/*' and n.nspname = 'public'
  ) then
    create domain public."*/*" as bytea;
  end if;
end $$;

-- Escape text for iCalendar (RFC 5545 §3.3.11).
create or replace function public.ics_text(t text)
returns text language sql immutable as $$
  select replace(replace(replace(replace(replace(coalesce(t, ''),
    E'\\', E'\\\\'), ';', E'\\;'), ',', E'\\,'), E'\r', ''), E'\n', E'\\n')
$$;

-- 'YYYY-MM-DD' -> date, or null when malformed.
create or replace function public.ics_date(d text)
returns date language sql immutable as $$
  select case when d ~ '^\d{4}-\d{2}-\d{2}$' then d::date end
$$;

-- 'HH:MM' -> time, or null when malformed / empty.
create or replace function public.ics_time(t text)
returns time language sql immutable as $$
  select case when t ~ '^\d{1,2}:\d{2}$' then t::time end
$$;

create or replace function public.calendar(token text, feed text default 'us', apikey text default null)
returns public."*/*"
language plpgsql stable security definer
set search_path = public
as $$
declare
  c        text;
  s        jsonb;
  tz       text;
  who      text;
  cal_name text;
  lines    text[] := array[]::text[];
  r        record;
  d        date;
  t1       time;
  t2       time;
  stamp    text;
  title    text;
  fmt_dt   constant text := 'YYYYMMDD"T"HH24MI"00"';
  since    date := current_date - 60;
begin
  if token is null or token !~ '^[0-9a-f]{64}$' then
    raise sqlstate 'PT404' using message = 'Calendar not found';
  end if;

  select e.couple into c
  from entries e
  where encode(sha256(convert_to(e.couple || ':calendar', 'UTF8')), 'hex') = token
  limit 1;
  if c is null then
    raise sqlstate 'PT404' using message = 'Calendar not found';
  end if;

  select e.data into s from entries e
  where e.couple = c and e.kind = 'settings'
  order by e.created_at limit 1;

  tz  := coalesce(nullif(s ->> 'timeZone', ''), 'UTC');
  if not exists (select 1 from pg_timezone_names where name = tz) then tz := 'UTC'; end if;
  who := coalesce(nullif(s ->> 'workerName', ''), 'Diana');
  cal_name := case when feed = 'work' then who || '''s work' else 'Together ♥' end;

  lines := lines || array[
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Together//Couple app//EN',
    'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:' || ics_text(cal_name),
    'X-WR-TIMEZONE:' || tz,
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'
  ];

  if feed = 'work' then
    -- Work shifts: timed events (night shifts end the next morning); untimed types (Day off) are all-day.
    for r in
      select e.id, e.data, e.updated_at from entries e
      where e.couple = c and e.kind = 'shift' and ics_date(e.data ->> 'date') >= since
      order by e.data ->> 'date'
    loop
      d := ics_date(r.data ->> 'date');
      t1 := ics_time(r.data ->> 'start');
      t2 := ics_time(r.data ->> 'end');
      title := trim(coalesce(r.data ->> 'emoji', '') || ' ' || coalesce(nullif(r.data ->> 'label', ''), 'Shift'));
      stamp := to_char(r.updated_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS"Z"');
      lines := lines || array['BEGIN:VEVENT', 'UID:' || r.id || '@together', 'DTSTAMP:' || stamp,
                              'LAST-MODIFIED:' || stamp, 'SUMMARY:' || ics_text(title)];
      if t1 is not null and t2 is not null then
        lines := lines || array[
          'DTSTART;TZID=' || tz || ':' || to_char(d + t1, fmt_dt),
          'DTEND;TZID=' || tz || ':' || to_char(case when t2 > t1 then d + t2 else d + 1 + t2 end, fmt_dt)];
      else
        lines := lines || array[
          'DTSTART;VALUE=DATE:' || to_char(d, 'YYYYMMDD'),
          'DTEND;VALUE=DATE:' || to_char(d + 1, 'YYYYMMDD'),
          'TRANSP:TRANSPARENT'];
      end if;
      if coalesce(r.data ->> 'note', '') <> '' then
        lines := lines || ('DESCRIPTION:' || ics_text(r.data ->> 'note'));
      end if;
      lines := lines || 'END:VEVENT'::text;
    end loop;
  else
    -- Days together: all-day events.
    for r in
      select e.id, e.data, e.updated_at from entries e
      where e.couple = c and e.kind = 'together' and ics_date(e.data ->> 'date') >= since
      order by e.data ->> 'date'
    loop
      d := ics_date(r.data ->> 'date');
      stamp := to_char(r.updated_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS"Z"');
      title := case when r.data ->> 'status' = 'maybe' then '💭 Maybe together' else '💗 Together' end;
      lines := lines || array['BEGIN:VEVENT', 'UID:' || r.id || '@together', 'DTSTAMP:' || stamp,
        'LAST-MODIFIED:' || stamp, 'SUMMARY:' || title,
        'DTSTART;VALUE=DATE:' || to_char(d, 'YYYYMMDD'),
        'DTEND;VALUE=DATE:' || to_char(d + 1, 'YYYYMMDD'),
        'TRANSP:TRANSPARENT', 'END:VEVENT'];
    end loop;

    -- Plans with a date: timed (2 hours) when a time is set, otherwise all-day.
    for r in
      select e.id, e.data, e.updated_at from entries e
      where e.couple = c and e.kind = 'plan' and ics_date(e.data ->> 'date') >= since
      order by e.data ->> 'date'
    loop
      d := ics_date(r.data ->> 'date');
      t1 := ics_time(r.data ->> 'time');
      stamp := to_char(r.updated_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS"Z"');
      title := case r.data ->> 'type'
                 when 'date' then '💕 ' when 'trip' then '✈️ ' when 'event' then '🎉 '
                 when 'todo' then '✅ ' else '💡 ' end
               || coalesce(nullif(r.data ->> 'title', ''), 'Plan');
      lines := lines || array['BEGIN:VEVENT', 'UID:' || r.id || '@together', 'DTSTAMP:' || stamp,
                              'LAST-MODIFIED:' || stamp, 'SUMMARY:' || ics_text(title)];
      if t1 is not null then
        lines := lines || array[
          'DTSTART;TZID=' || tz || ':' || to_char(d + t1, fmt_dt),
          'DTEND;TZID=' || tz || ':' || to_char(d + t1 + interval '2 hours', fmt_dt)];
      else
        lines := lines || array[
          'DTSTART;VALUE=DATE:' || to_char(d, 'YYYYMMDD'),
          'DTEND;VALUE=DATE:' || to_char(d + 1, 'YYYYMMDD')];
      end if;
      if coalesce(r.data ->> 'place', '') <> '' then
        lines := lines || ('LOCATION:' || ics_text(r.data ->> 'place'));
      end if;
      if coalesce(r.data ->> 'notes', '') <> '' then
        lines := lines || ('DESCRIPTION:' || ics_text(r.data ->> 'notes'));
      end if;
      lines := lines || 'END:VEVENT'::text;
    end loop;
  end if;

  lines := lines || 'END:VCALENDAR'::text;

  perform set_config('response.headers',
    '[{"Content-Type": "text/calendar; charset=utf-8"},'
    '{"Content-Disposition": "inline; filename=\"together.ics\""},'
    '{"Cache-Control": "max-age=300"}]', true);

  return convert_to(array_to_string(lines, E'\r\n') || E'\r\n', 'UTF8');
end;
$$;

grant execute on function public.calendar(text, text, text) to anon, authenticated;
