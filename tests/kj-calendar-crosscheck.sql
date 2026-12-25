-- Run after the migration. No writes or network calls.
do $test$
declare
  cal jsonb;
  heading text; article text:=''; legacy text:=''; rows text; names text[];
  t int; stamp text;
begin
  select calendar into strict cal from private.kj_mobile_calendar where singleton;
  for i in 0..2 loop
    t:=(cal->'match'->>i)::int;
    stamp:=lpad((t/60)::text,2,'0')||':'||lpad((t%60)::text,2,'0');
    heading:=(t/60)::text||'시'||case when t%60=0 then '' else ' '||(t%60)::text||'분' end;
    names:=array(select jsonb_array_elements_text(cal->'groups'->i));
    rows:='';
    for j in reverse 6..0 loop
      rows:=rows||format('<tr><td>%s</td><td>%s</td><td>상</td></tr>',names[2*j+1],names[2*j+2]);
    end loop;
    article:=article||format('<p><strong>%s 시작 (14개 서버)</strong></p>
<table><thead><tr><th>서부</th><th>동부</th><th>단계</th></tr></thead><tbody>%s</tbody></table>',heading,rows);
    legacy:=legacy||format('<tr><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>',chr(65+i),stamp,stamp,array_to_string(names,', '));
  end loop;
  if not private.kj_secondary_matches(article,cal) or not private.kj_secondary_matches(legacy,cal)
    then raise exception 'valid schedule rejected'; end if;
  if private.kj_secondary_matches(article,jsonb_set(cal,'{match,0}','-1'))
    then raise exception 'time mismatch missed'; end if;
  if private.kj_secondary_matches(article,jsonb_set(jsonb_set(cal,'{groups,0,1}',cal#>'{groups,0,2}'),'{groups,0,2}',cal#>'{groups,0,1}'))
    then raise exception 'pair mismatch missed'; end if;
  begin
    perform private.kj_secondary_matches(split_part(article,'</table>',1),cal);
    raise exception 'partial schedule accepted';
  exception when raise_exception then
    if sqlerrm<>'secondary incomplete' then raise; end if;
  end;
end $test$;
