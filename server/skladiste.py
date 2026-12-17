import os
import shutil
from pathlib import Path


class Folder:
    def __init__(self, koren):
        self.koren = Path(koren)
        self.koren.mkdir(parents=True, exist_ok=True)

    def upisi(self, ime, bajtovi):
        put = self.koren / ime
        put.parent.mkdir(parents=True, exist_ok=True)
        put.write_bytes(bajtovi)

    def citaj(self, ime):
        return (self.koren / ime).read_bytes()

    def spisak(self, kraj):
        return sorted(p.relative_to(self.koren).as_posix() for p in self.koren.rglob("*" + kraj))

    def obrisi(self, pocetak):
        shutil.rmtree(self.koren / pocetak)


class S3:
    def __init__(self, bucket, klijent=None):
        if klijent is None:
            import boto3

            klijent = boto3.client("s3")
        self.bucket, self.klijent = bucket, klijent

    def upisi(self, ime, bajtovi):
        self.klijent.put_object(Bucket=self.bucket, Key=ime, Body=bajtovi)

    def citaj(self, ime):
        return self.klijent.get_object(Bucket=self.bucket, Key=ime)["Body"].read()

    def kljucevi(self, pocetak):
        for strana in self.klijent.get_paginator("list_objects_v2").paginate(Bucket=self.bucket, Prefix=pocetak):
            yield from (o["Key"] for o in strana.get("Contents", []))

    def spisak(self, kraj):
        return sorted(k for k in self.kljucevi("") if k.endswith(kraj))

    def obrisi(self, pocetak):
        kljucevi = list(self.kljucevi(pocetak.rstrip("/") + "/"))
        for i in range(0, len(kljucevi), 1000):
            o = self.klijent.delete_objects(Bucket=self.bucket, Delete={"Objects": [{"Key": k} for k in kljucevi[i:i + 1000]]})
            if o.get("Errors"):
                raise RuntimeError(o["Errors"][0]["Message"])


def napravi():
    if os.environ.get("BUCKET"):
        return S3(os.environ["BUCKET"])
    return Folder(os.environ.get("PODACI", Path(__file__).parent / "podaci"))
