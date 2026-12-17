#!/bin/bash
set -euo pipefail
python3 -m ensurepip
python3 -m pip install uv==0.11.33
useradd --system --create-home --home-dir /opt/ashley ashley

cat > /usr/local/bin/ashley-osvezi <<'KRAJ'
#!/bin/bash
set -euo pipefail
cd /opt/ashley
aws s3 sync --no-progress --delete s3://${kod}/model model
aws s3 cp --no-progress s3://${kod}/kod.tgz kod.tgz
rm -rf novo
mkdir novo
tar xzf kod.tgz -C novo
lozinka=$(aws ssm get-parameter --region eu-central-1 --name /ashley/lozinka --with-decryption --query Parameter.Value --output text)
umask 077
cat > novo/.env <<ENV
BUCKET=${snimci}
AWS_REGION=eu-central-1
MODEL_DIR=/opt/ashley/model
LOZINKA=$lozinka
HOST=0.0.0.0
PORT=8000
ENV
chown -R ashley:ashley /opt/ashley
runuser -u ashley -- env HOME=/opt/ashley UV_PROJECT_ENVIRONMENT=/opt/ashley/okruzenje /usr/local/bin/uv sync --directory novo/server --locked --no-dev --python 3.12
rm -rf staro
if [ -d sajt ]; then mv sajt staro; fi
mv novo sajt
systemctl restart ashley
KRAJ
chmod 755 /usr/local/bin/ashley-osvezi

cat > /etc/systemd/system/ashley.service <<'KRAJ'
[Unit]
Description=Ashley
After=network-online.target
Wants=network-online.target

[Service]
User=ashley
WorkingDirectory=/opt/ashley/sajt/server
ExecStart=/opt/ashley/okruzenje/bin/python server.py
Restart=always
RestartSec=5
NoNewPrivileges=true
ProtectSystem=full
PrivateTmp=true

[Install]
WantedBy=multi-user.target
KRAJ
systemctl daemon-reload
systemctl enable ashley
