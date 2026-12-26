# Project Ashley

Robot koji sluša glasovne komande: napred, nazad, levo, desno, stop.

Igra: https://project-ashley.vercel.app

- `web/` – igra u ritmu koja skuplja snimke glasa
- `server/` – prima snimke, seče ih na reči i proverava Whisperom
- `infra/` – Terraform za AWS
- `ml/` – naš model od nule
- `app/` – aplikacija za telefon
- `robot/` – kod robota
- `ugovor/` – ugovor o snimanju glasa za potpis (PDF i izvor)
- `models/` – mesto za srpski Whisper (`models/whisper-sr`); model nije u repou, a bez njega igra radi, ali reči ostaju na „čeka“

Snimci glasa ne idu u repo.

## Pokretanje

```bash
cp .env.example .env
cd server && uv run python server.py
```

Igra je na http://localhost:4194, a tabla sa snimcima na http://localhost:4194/snimci (lozinka je `LOZINKA` iz `.env`).
Snimci se preslušavaju i ocenjuju na http://localhost:4194/preslusaj. Dele se po osobi koja je snimala, u odnosu iz `SLUSAOCI` u `server/server.py`, a ocene stoje u `labele.json` te osobe.
Bez `BUCKET` u `.env` snimci se čuvaju u `server/podaci`.

## AWS

```bash
cd infra
cp backend.hcl.example backend.hcl
cp terraform.tfvars.example terraform.tfvars
terraform init -backend-config=backend.hcl
terraform apply
```

`BUCKET` u `.env` ostaje prazan na računaru, server na AWS-u dobija svoj.

Novi kod na sajt:

```bash
infra/digni.sh
```

Kod i model (`models/whisper-sr`):

```bash
infra/digni.sh model
```
