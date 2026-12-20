# Barcelona

Privatna aplikacija za dvojicu: utakmice uživo, vijesti na bosanskom, duel i chat.

## Objava
1. Vercel: Add New, Project, izaberi ovaj repo, Deploy.
2. U projektu: Storage, Supabase, Create (besplatni plan, regija Frankfurt), pa Connect na ovaj projekat.
3. Deployments, zadnji deploy, Redeploy.
4. Otvori aplikaciju. Prvi koji uđe je domaćin i dobije pozivni link za drugog.

Tabele, ključevi za notifikacije i budilnik (pg_cron) prave se sami pri prvom otvaranju. U kodu nema tajni.

## Izvori
Utakmice: ESPN (neslužbeno). Vijesti: fcbarcelona.com, YouTube kanal kluba, ESPN, BBC, Guardian, Sky, Mundo Deportivo, Marca, AS. Prevod: MyMemory.

## Testovi
`node test/unit.mjs`, `test/run.sh` (traži lokalni Postgres na 5544 i `test/data/sum.json` iz ESPN-a), `python3 test/ui.py`.
