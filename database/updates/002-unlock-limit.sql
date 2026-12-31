-- For databases made before passphrase tries were counted for each visitor. Run it once, after 001.
begin;

alter table unlock_attempts add column client text not null default '';

drop function allow_unlock();

-- Records a passphrase try and says whether it may go ahead: at most 20 an hour for each visitor.
-- shortcut: 1,000 an hour from everyone also blocks new devices, add a firewall if that happens.
create function allow_unlock(p_client text default '') returns boolean
language plpgsql
as $$
begin
  perform pg_advisory_xact_lock(2);
  delete from unlock_attempts where tried_at < now() - interval '1 hour';
  if (select count(*) from unlock_attempts where client = p_client) >= 20
    or (select count(*) from unlock_attempts) >= 1000 then
    return false;
  end if;
  insert into unlock_attempts (client) values (p_client);
  return true;
end;
$$;

commit;
