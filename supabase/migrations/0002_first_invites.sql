-- À exécuter UNE fois, après avoir remplacé les e-mails (minuscules, comptes Google réels).
insert into public.staff_invites (email, full_name, role_code) values
  ('remplace-par-ton-email-google@gmail.com', 'Kifwhite (admin technique)', 'DG'),
  ('remplace-par-email-google-de-martine@gmail.com', 'Martine (DG)', 'DG');
