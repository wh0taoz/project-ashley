#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
set -a
source .env
set +a
export AWS_PAGER=""
izlaz() { terraform -chdir=infra output -raw "$1"; }
kod=$(izlaz kod)

if [ "${1:-}" = "model" ]; then
  aws s3 sync --delete --exclude config.json models/whisper-sr "s3://$kod/model"
  aws s3 cp models/whisper-sr/config.json "s3://$kod/model/config.json"
fi

paket=$(mktemp -d)/kod.tgz
COPYFILE_DISABLE=1 tar czf "$paket" --exclude __pycache__ --exclude .venv --exclude .pytest_cache --exclude podaci --exclude "test_*" --exclude proba.html --exclude "web/robot/index.html" server web
aws s3 cp --no-progress "$paket" "s3://$kod/kod.tgz"
aws ssm put-parameter --name /ashley/lozinka --type SecureString --overwrite --value "$LOZINKA" > /dev/null

server=$(izlaz server)
posao=$(aws ssm send-command --instance-ids "$server" --document-name AWS-RunShellScript --parameters 'commands=["cloud-init status --wait > /dev/null; ashley-osvezi"]' --query Command.CommandId --output text)
stanje() { aws ssm get-command-invocation --command-id "$posao" --instance-id "$server" --query "$1" --output text; }
sleep 5
while [[ "$(stanje Status)" =~ ^(Pending|InProgress|Delayed)$ ]]; do sleep 5; done
if [ "$(stanje Status)" != "Success" ]; then
  stanje StandardErrorContent | tail -30
  exit 1
fi
adresa=$(izlaz adresa)
until curl -sf -o /dev/null "$adresa"; do sleep 2; done
echo "$adresa"
