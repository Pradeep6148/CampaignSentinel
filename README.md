# CampaignSentinel (ZCMonitor) — Django monitoring UI

Web UI and REST API for monitoring events, critical incidents, follow-ups, and dashboard metrics.

## Requirements

- Python 3.12+ (tested with 3.12)
- MySQL 8+ (database name `ZCMonitor` by default — adjust in settings)
- System packages for `mysqlclient` (e.g. on Ubuntu: `default-libmysqlclient-dev`, `pkg-config`)

## Clone and install (new machine)

```bash
git clone https://github.com/Pradeep6148/CampaignSentinel.git
cd CampaignSentinel

python3 -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

## Database

1. Create a MySQL database and user matching `ZCMonitorServer/settings.py` (`DATABASES`), or override with environment-specific settings.
2. Apply migrations:

```bash
python manage.py migrate
```

## Run development server

Local only:

```bash
python manage.py runserver
```

Open `http://127.0.0.1:8000/monitor/` (UI is mounted under `/monitor/`).

### Access from other machines on your LAN (`campaignsentinal.local.com`)

1. **Bind to all interfaces** (not just localhost):

   ```bash
   python manage.py runserver 0.0.0.0:8000
   ```

2. **DNS / hosts**: On **each** PC or phone that should open the app by name, map the hostname to the **server’s LAN IP** (the machine where Django runs), e.g. `192.168.1.50`:

   - **Linux/macOS** — edit `/etc/hosts` (needs admin):

     `192.168.1.50   campaignsentinal.local.com`

   - **Windows** — edit `C:\Windows\System32\drivers\etc\hosts` as Administrator, same line.

   Replace `192.168.1.50` with the server’s IP (`ip a` / `hostname -I` on Linux).

3. **Browser**: `http://campaignsentinal.local.com:8000/monitor/`

With `DEBUG = True`, `ALLOWED_HOSTS` includes `*` so requests by IP (e.g. `http://192.168.1.50:8000/monitor/`) also work without the hosts entry.

4. **Firewall** (if others cannot connect): allow TCP port `8000` on the server, e.g. `sudo ufw allow 8000/tcp` (Ubuntu UFW) or the equivalent for your OS.

## Configuration notes

- **`NEED_MOCK_DATA_DASHBOARD`** in `settings.py`: `True` uses built-in dashboard mocks; `False` loads data from `/monitor/dashboardStats` (requires login).
- **CORS**: `CORS_ALLOWED_ORIGINS` in `settings.py` for any separate frontend origin.
- **Secrets**: Do not commit real DB passwords or `SECRET_KEY` for production; use environment variables or a separate `local_settings.py` (gitignored).

## API base URL

The SPA uses **`/monitor/`** as the API prefix (see `app.js` `API_BASE`).

## License

Proprietary / internal — adjust as needed.
