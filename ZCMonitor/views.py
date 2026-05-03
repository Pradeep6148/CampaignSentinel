import requests
from django.http import JsonResponse
from django.shortcuts import render
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET
from django.db.models import Q, Count, Max, Min
from datetime import datetime, timedelta, time
from .models import Events, User, EventComment, Followup, FollowupComment
from django.contrib.auth.hashers import make_password, check_password
from django.views.decorators.http import require_http_methods
from django.views.decorators.csrf import ensure_csrf_cookie
from functools import wraps
from django.conf import settings
import json
from django.utils import timezone
import time
import re

LAST_FETCHED_TIME_FILE = settings.BASE_DIR / "lastFetchedTime.txt"
DEFAULT_FROM_HOURS_AGO = 24


def require_login(view_func):
    """Decorator: return 401 if request.session has no user_id."""
    @wraps(view_func)
    def wrapper(request, *args, **kwargs):
        if not request.session.get("user_id"):
            return JsonResponse({"error": "Authentication required"}, status=401)
        return view_func(request, *args, **kwargs)
    return wrapper


@require_GET
@ensure_csrf_cookie
def monitor_ui(request):
    """Serve the Infra Monitoring Console UI (single-page app)."""
    need_mock = getattr(settings, "NEED_MOCK_DATA_DASHBOARD", True)
    return render(request, "ZCMonitor/index.html", {"need_mock_data_dashboard": need_mock})


# Chat IDs
chat_ids = {
    # "enterpriseQueriesInQueue": "CT_1201993332837717414_60002085329",
    # "defaultQueriesInQueue": "CT_1201993332843289191_60002085329",
    # "enterpriseProcessDown": "CT_1201993332806009814_60002085329",
    # "defaultProcessDown": "CT_1201993332834682013_60002085329",
    # "masterSlowQueries": "CT_1291572745974584859_60002085329",


    # "maxUserConnection": "CT_1201993330651150361_60002085329",
    # "slaveSlowQueries": "CT_1291643142972420649_60002085329"
    "allEvents": "CT_1201993377027744808_60002085329"
}


INCreds = {"refreshToken":"1000.2f32e7579948c013dba042b088d2dd69.f273170bffdc3584014463b9b41e0741",
            "clientId":"1000.MDQTTT00YY0NLT5OZW7KCJPR530NMV",
            "clientSecret":"450c27653745f2c8470dc727b8a70c5ccdbc39158e",
            "redirectUri":"https://www.google.com/",
            "accountsUrl":"https://accounts.zoho.in/oauth/v2/token",
            }

# Scopes required for posting messages to channels/bots via Cliq REST API
CLIQ_MESSAGE_SCOPES = "ZohoCliq.Webhooks.CREATE,ZohoCliq.Messages.READ"

CliqCreds = {"refreshToken":"1000.2f32e7579948c013dba042b088d2dd69.f273170bffdc3584014463b9b41e0741",
            "clientId":"1000.CKFG19BAYQ635ZLCT0QTCQPUI8JUWX",
            "clientSecret":"45ad211aa97dc83baaf9514850c5d9ead7dd57fc2a",
            "redirectUri":"https://www.google.com/",
            "accountsUrl":"https://accounts.zoho.in/oauth/v2/token",
            "scope": CLIQ_MESSAGE_SCOPES,
            }


EVENTS_RANK_DICT = {
    "MYSQL_QUERIES_IN_QUEUE": 1,
    "PROCESS_DOWN": 2,
    "MYSQL_SLAVE_SLOW_QUERIES": 9,
    "Campaign-US-MYSQL_HIGH_USER_CONNECTIONS": 3,
    "Campaign-IN-MYSQL_HIGH_USER_CONNECTIONS": 3,
    "Campaign-EU-MYSQL_HIGH_USER_CONNECTIONS": 3
}


def _norm_level(v):
    """Normalize Cliq Priority/Severity strings for matrix lookup."""
    if v is None:
        return ""
    s = str(v).strip()
    if not s:
        return ""
    return s.title()


# def _high_connections_exceed_fifteen(comment_lower: str) -> bool:
#     """Heuristic for 'High conn > 15': connection context and value above 15."""
#     if "conn" not in comment_lower:
#         return False
#     if re.search(r">\s*15\b|>=\s*16\b", comment_lower):
#         return True
#     m = re.search(r"conn(?:ections?|s)?\s*[:=]?\s*(\d+)", comment_lower)
#     if m and int(m.group(1)) > 15:
#         return True
#     return False


def get_rank_value(event_type):
    et = event_type or ""
    if not et:
        return None
    if "MYSQL_HIGH_USER_CONNECTIONS" in et:
        return 3
    elif "MYSQL_SLAVE_SLOW_QUERIES" in et:
        return 9
    elif "MYSQL_QUERIES_IN_QUEUE" in et:
        return 1
    elif "PROCESS_DOWN" in et:
        return 2
    return None


def compute_rank_value(priority, severity, subrole, comments_text, event_type):
    p = _norm_level(priority)
    s = _norm_level(severity)
    c = (comments_text or "").lower()
    sub = (subrole or "").lower()
    et = (event_type or "")

    if p == "High" and s == "High":
        if "prime" in sub or sub == "prime":
            return 1
        if "/tmp" in c:
            return 2
        if "OutOfMemory" in c:
            return 1
        if "hanging" in c:
            return 1
        if "MYSQL_HIGH_USER_CONNECTIONS" in et or "NO_MANAGED_CONNECTIONS" in et or "DB_CONNECTION_CALLS_FAILED" in et:
            return 1
        if "MYSQL_QUERIES_IN_QUEUE" in et:
            return 2







        # if _high_connections_exceed_fifteen(c):
        #     return 1

        # if "no managed conn" in c:
        #     return 2
        # if "master" in c and "slave" in c and "process down" in c:
        #     return 5

    matrix = {
        ("High", "High"): 5,
        ("High", "Medium"): 6,
        ("Medium", "High"): 7,
        ("High", "Low"): 7,
        ("Medium", "Medium"): 8,
        ("Medium", "Low"): 10,
        ("Low", "Medium"): 11,
        ("Low", "High"): 9,
        ("Low", "Low"): 12,
    }
    rk = matrix.get((p, s))
    if rk is not None:
        return rk
    return get_rank_value(et)


def get_rank_label(rank_value):
    if rank_value is None:
        return "Unknown"
    if 1 <= rank_value <= 3:
        return "Critical"
    if 4 <= rank_value <= 6:
        return "High"
    if 7 <= rank_value <= 9:
        return "Medium"
    if rank_value >= 10:
        return "Low"
    return "Unknown"

def extract_event_type(text):

    match = re.search(r"\*(.*?)\*", text or "")
    return match.group(1) if match else None

def get_role(event_type):
    et = event_type or ""
    if et == "MYSQL_QUERIES_IN_QUEUE" or "MYSQL" in et:
        return "MySQL"
    elif et == "PROCESS_DOWN":
        return "APPSERVER"
    return "UNKNOWN"


def read_last_fetched_time():
    """
    Read last fetch time from lastFetchedTime.txt.
    File format: one line "YYYY-MM-DD HH:MM:SS"
    Returns (date_str, time_str) or None if file missing/invalid.
    """
    try:
        if not LAST_FETCHED_TIME_FILE.exists():
            return None
        content = LAST_FETCHED_TIME_FILE.read_text().strip()
        if not content:
            return None
        parts = content.split()
        if len(parts) >= 2:
            return parts[0], parts[1]
        return None
    except Exception:
        return None


def write_last_fetched_time(date_str, time_str):
    """Write last fetch time to lastFetchedTime.txt as one line: YYYY-MM-DD HH:MM:SS"""
    try:
        LAST_FETCHED_TIME_FILE.write_text(f"{date_str} {time_str}\n")
    except Exception as e:
        print(f"Warning: could not write lastFetchedTime.txt: {e}", flush=True)


def do_fetch_cliq_messages():
    """
    Fetch Cliq messages, insert new events into DB, and update lastFetchedTime.txt.
    Can be called from the HTTP view or from the management command (e.g. cron).
    Returns the list of extracted events.
    """
    base_url = "https://cliq.zoho.in/api/v2/chats/{CHAT_ID}/messages"

    now = timezone.now()
    totime_date_str = now.strftime("%Y-%m-%d")
    totime_time_str = now.strftime("%H:%M:%S")
    totime_millis = int(now.timestamp() * 1000)

    last = read_last_fetched_time()
    if last:
        from_date_str, from_time_str = last
        fromtime_millis = datetime_to_millis(from_date_str, from_time_str)
    else:
        default_from = now - timedelta(hours=DEFAULT_FROM_HOURS_AGO)
        from_date_str = default_from.strftime("%Y-%m-%d")
        from_time_str = default_from.strftime("%H:%M:%S")
        fromtime_millis = int(default_from.timestamp() * 1000)

    ACCESS_TOKEN = getAccessToken(CliqCreds)
    # ACCESS_TOKEN = "1000.e433f0d48280595bfc6a1951b6765c65.1898123b852d38d457976b1201a74fa5"
    print(f"TOKENN: {ACCESS_TOKEN}", flush=True)

    headers = {
        "Authorization": f"Zoho-oauthtoken {ACCESS_TOKEN}",
        "Content-Type": "application/json"
    }

    # params = {
    #     "limit": 4,
    #     "fromtime": fromtime_millis,
    #     "totime": totime_millis
    # }
    params = {
        # "limit": 4,
        "fromtime": fromtime_millis,
        "totime": totime_millis
    }
    print(f"params: {params} \n headers: {headers}", flush=True)

    all_events = []
    for key, chat_id in chat_ids.items():
        url = base_url.replace("{CHAT_ID}", chat_id)
        try:
            response = requests.get(url, headers=headers, params=params)
            # print(f"response: {response.json()}", flush=True)
            events = extract_events(response.json())
            # print(f"events: {events}", flush=True)
            all_events.extend(events)
            print(f"Output Length: {len(all_events)}", flush=True)
        except Exception as e:
            print(f"fetch_cliq_messages error for {key}: {e}", flush=True)

    insertEvents(all_events,params.get("fromtime"),ACCESS_TOKEN)
    write_last_fetched_time(totime_date_str, totime_time_str)
    return all_events


@csrf_exempt
def fetch_cliq_messages(request):
    all_events = do_fetch_cliq_messages()
    return JsonResponse({"Events": all_events}, safe=False)


def extract_events(api_response):

    events = []

    messages = api_response.get("data", [])

    for msg in messages:
        if msg.get("content"):
            content = msg.get("content", {})
            text = content.get("text")
            text = extract_event_type(text)
            card = content.get("card", {})
            group=card.get("title", "")
            print(f"group: {group}", flush=True)
            slides = content.get("slides", [])
            details = {}

            if slides:
                slide_data = slides[0].get("data", [])

                for item in slide_data:
                    details.update(item)

            web_link = None
            buttons = content.get("buttons", [])

            for btn in buttons:
                action = btn.get("action", {})
                web = action.get("data", {}).get("web")

                if web and "mi.zohodcm" in web:
                    web_link = web
                    break

            event_obj = {
                "text": text,
                "Deployment": details.get("Deployment"),
                "Event Start Time (DC)": details.get("Event Start Time (DC)"),
                "Sub role":details.get("Sub Role"),
                "Role":details.get("Role"),
                "Comments":details.get("Comments"),
                "IP": details.get("IP"),
                "web": web_link,
                "priority": details.get("Priority"),
                "severity": details.get("Severity"),
                "assigned_to": details.get("Owner"),
                "group": group,
            }

            events.append(event_obj)

    return events


def get_sre_usernames():
    """Return list of usernames for users with SRE (or Member) role, for round-robin assignment."""
    users = User.objects.filter(role__in=["SRE", "Member"]).order_by("user_id")
    return [u.username for u in users]


def insertEvents(all_events,fromtime,access_token):
    # sre_usernames = get_sre_usernames()
    event_objects = []

    for index, event in enumerate(all_events):
        event_type = event.get("text")
        start_time_str = event.get("Event Start Time (DC)")
        sub_role = event.get("Sub role")
        comments = event.get("Comments")
        start_time = None

        if start_time_str:
            dt = datetime.strptime(
                start_time_str,
                "%Y-%m-%d %H:%M:%S"
            )
            start_time = timezone.make_aware(dt)

        rk = compute_rank_value(
            event.get("priority"),
            event.get("severity"),
            event.get("Sub role"),
            event.get("Comments"),
            event_type,
        )
        if rk is None:
            rk = get_rank_value(event_type)

        obj = Events(
            rank_value=rk,
            event_type=event_type,
            dc=event.get("Deployment"),
            role=event.get("Role"),
            start_time=start_time,
            ip=event.get("IP"),
            mi_link=event.get("web"),
            assigned_to=event.get("assigned_to"),
            priority=event.get("priority"),
            severity=event.get("severity"),
            subrole=sub_role,
            comments_text=comments,
            status="OPEN",
            group=event.get("group")
        )

        event_objects.append(obj)

    print(f"Inserting {len(event_objects)} events")

    if event_objects:
        Events.objects.bulk_create(event_objects)


    try:
        if fromtime:
            tz = timezone.get_current_timezone()
            from_dt = datetime.fromtimestamp(fromtime / 1000.0, tz=tz)
            new_events = (
                Events.objects.filter(
                    Q(start_time__gte=from_dt)
                    & (Q(rank_value__lte=6) | Q(rank_value__isnull=True))
                    & Q(cliq_card_sent_at__isnull=True)
                )
                .order_by("start_time")
            )
            for ev in new_events:
                if _post_event_card_to_cliq(ev, access_token):
                    Events.objects.filter(pk=ev.event_id).update(
                        cliq_card_sent_at=timezone.now()
                    )
    except Exception as e:
        # Do not break the main flow if notifications fail
        print(f"Error while sending Cliq cards for new events: {e}", flush=True)


def _post_event_card_to_cliq(event, access_token):
    """
    Build and send a Cliq card for a single Events row.
    Chooses the channel based on event.assigned_to using cliq_channel_names.

    Returns True if the HTTP post succeeded (so caller may record cliq_card_sent_at).
    Returns False if skipped (no token / no channel) or on request/HTTP failure.
    """
    # access_token = getAccessToken(CliqCreds)
    # access_token = "1000.e433f0d48280595bfc6a1951b6765c65.1898123b852d38d457976b1201a74fa5"
    print(f"access_token cliq msg sent: {access_token}", flush=True)
    if not access_token:
        print("Cliq access token missing; skipping card send.", flush=True)
        return False

    assigned = (event.assigned_to or "").strip()
    channel_unique = cliq_channel_names.get(assigned)
    if not channel_unique:
        # No channel mapping for this user; skip
        print(f"No Cliq channel mapping for assigned_to='{event.assigned_to}', skipping.", flush=True)
        return False

    api_url = (
        f"https://cliq.zoho.in/company/60002085329/api/v2/"
        f"channelsbyname/{channel_unique}/message"
        f"?bot_unique_name={CLIQ_BOT_UNIQUE_NAME}"
    )

    headers = {
        "Authorization": f"Zoho-oauthtoken {access_token}",
        "Content-Type": "application/json",
    }

    event_id = f"#{event.event_id}"
    event_type = event.event_type or ""
    mi_url = event.mi_link or ""
    ip = event.ip or ""
    dc = event.dc or ""
    sub_role = event.subrole or ""
    comment_text = event.comments_text or ""
    dc=event.dc or ""
    comments = f"Comment: {comment_text}" if comment_text else ""

    payload = {
        "text": f"{event_type}",
        "card": {
            "title": f"{dc} DC",
            "theme": "modern-inline",
        },
        "slides": [
            {
                "type": "label",
                "title": "Details",
                "buttons": [
                    {
                        "label": "MI link",
                        "hint": "MI link",
                        "type": "+",
                        "action": {
                            "type": "open.url",
                            "data": {"web": mi_url},
                        },
                    }
                ],
                "data": [
                    {"Sub Role": sub_role or ""},
                    {"IP": ip or ""},
                    {
                        "Events start time": (
                            event.start_time.strftime("%Y-%m-%d %H:%M:%S")
                            if event.start_time
                            else ""
                        )
                    },
                    {"Comments": comment_text or ""},
                    {"Assigned to": event.assigned_to or ""},
                ],
            }
        ],
    }

    try:
        response = requests.post(api_url, json=payload, headers=headers, timeout=30)
        if response.status_code not in (200, 201, 204):
            print(
                f"Cliq API error for event {event.event_id}: "
                f"{response.status_code} {response.text}",
                flush=True,
            )
            return False
        return True
    except requests.RequestException as e:
        print(f"Cliq request error for event {event.event_id}: {e}", flush=True)
        return False


def _to_server_type(role):
            if not role:
                return "AppServer"
            r = role.upper()
            if r == "APPSERVER" or r == "APP SERVER":
                return "AppServer"
            if r == "MYSQL" or r == "DB SERVER" or r == "DBSERVER":
                return "DB Server"
            return role


def _event_to_status(s):
            if not s:
                return "Open"
            u = s.upper().replace(" ", "")
            if u == "OPEN":
                return "Open"
            if u in ("INPROGRESS", "IN_PROGRESS"):
                return "In Progress"
            if u == "CLOSED":
                return "Closed"
            return s


@csrf_exempt
def fetch_latest_events(request):
    # start_str = "2026-02-10 00:00"
    # end_str = "2026-02-28 00:00"

    try:
        # start_dt = datetime.strptime(start_str, "%Y-%m-%d %H:%M")
        # end_dt = datetime.strptime(end_str, "%Y-%m-%d %H:%M")
        # if timezone.is_naive(start_dt):
        #     start_dt = timezone.make_aware(start_dt)
        # if timezone.is_naive(end_dt):
        #     end_dt = timezone.make_aware(end_dt)

        limit = min(int(request.GET.get("limit", 20)), 100)
        offset = max(0, int(request.GET.get("offset", 0)))
        severity = (request.GET.get("severity") or "").strip() or None
        status_filter = (request.GET.get("status") or "").strip() or None
        assigned_filter = (request.GET.get("assignedUserId") or "").strip() or None

        events_qs = Events.objects.filter()

        if severity and severity != "all":
            if severity == "Critical":
                events_qs = events_qs.filter(rank_value__gte=1, rank_value__lte=3)
            elif severity == "High":
                events_qs = events_qs.filter(rank_value__gte=4, rank_value__lte=6)
            elif severity == "Medium":
                events_qs = events_qs.filter(rank_value__gte=7, rank_value__lte=9)
            elif severity == "Low":
                events_qs = events_qs.filter(rank_value__gte=10)

        if status_filter and status_filter != "all":
            if status_filter == "open_and_inprogress":
                events_qs = events_qs.filter(
                    Q(status__iexact="open") | Q(status__icontains="progress")
                )
            elif status_filter == "Open":
                events_qs = events_qs.filter(status__iexact="open")
            elif status_filter == "In Progress":
                events_qs = events_qs.filter(status__icontains="progress")
            elif status_filter == "Closed":
                events_qs = events_qs.filter(status__iexact="closed")

        if assigned_filter and assigned_filter != "all":
            try:
                uid = int(assigned_filter)
                user = User.objects.filter(user_id=uid).first()
                if user:
                    events_qs = events_qs.filter(assigned_to=user.username)
                else:
                    events_qs = events_qs.filter(assigned_to=assigned_filter)
            except ValueError:
                events_qs = events_qs.filter(assigned_to=assigned_filter)

        total = events_qs.count()
        page = list(
            events_qs.annotate(comment_count=Count("comments", distinct=True))
            .order_by("-start_time")[offset : offset + limit]
        )

        events_list = [
            {
                "id": ev.event_id,
                "dc": ev.dc,
                "serverType": _to_server_type(ev.role),
                "ipAddress": ev.ip,
                "subRole": ev.subrole,
                "eventType": ev.event_type,
                "rank": get_rank_label(ev.rank_value),
                "rankValue": ev.rank_value,
                "assignedUserId": ev.assigned_to,
                "timestamp": ev.start_time.strftime("%Y-%m-%d %H:%M:%S"),
                "status": _event_to_status(ev.status),
                "MI": ev.mi_link or "",
                "group": ev.group or "",
                "commentCount": ev.comment_count or 0,
                "comments": [],
            }
            for ev in page
        ]

        return JsonResponse({"events": events_list, "total": total})

    except Exception as e:
        return JsonResponse({"error": str(e)}, status=500)


@require_GET
def critical_events(request):
    """
    Return grouped (aggregated) events for the Critical Events tab.

    Query params:
      - window_minutes: integer, default 60 (last N minutes)

    Grouping key (Option 2): event_type + role + dc.
    Count is the number of rows in each group within the time window.
    last_seen is the latest start_time in the group.
    """
    try:
        try:
            window_minutes = int(request.GET.get("window_minutes", 60))
            window_minutes = max(1, min(window_minutes, 24 * 60))
        except ValueError:
            window_minutes = 60

        now = timezone.now()
        start = now - timedelta(minutes=window_minutes)

        qs = Events.objects.filter(start_time__gte=start, start_time__lte=now)

        grouped = (
            qs.values("event_type", "role", "dc")
            .annotate(
                count=Count("event_id"),
                last_seen=Max("start_time"),
                min_rank=Min("rank_value"),
                mi_link=Max("mi_link"),
                assigned_to=Max("assigned_to"),
            )
            .order_by("-last_seen")
        )

        def _severity_bucket(min_rank_value):
            if min_rank_value is None:
                return "Medium"
            if 1 <= min_rank_value <= 3:
                return "Critical"
            if 4 <= min_rank_value <= 6:
                return "High"
            if 7 <= min_rank_value <= 9:
                return "Medium"
            if min_rank_value >= 10:
                return "Low"
            return "Medium"

        results = []
        for row in grouped:
            last_seen = row.get("last_seen")
            results.append(
                {
                    "key": f"{row.get('event_type')}|{row.get('role')}|{row.get('dc')}",
                    "eventType": row.get("event_type") or "",
                    "serverType": _to_server_type(row.get("role")),
                    "dc": row.get("dc") or "",
                    "count": row.get("count") or 0,
                    "lastSeen": last_seen.strftime("%Y-%m-%d %H:%M:%S") if last_seen else "",
                    "severity": _severity_bucket(row.get("min_rank")),
                    "miLink": row.get("mi_link") or "",
                    "assignedTo": row.get("assigned_to") or "",
                }
            )

        return JsonResponse({"events": results, "windowMinutes": window_minutes})
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=500)


DUMMY_DASHBOARD_KPI = {
    "campaignUsers": 13000,
    "maUsers": 8200,
    "campaignsSent": 452,
}

DUMMY_DASHBOARD_SERVICE_METRICS = {
    "campaigns": {
        "latency": "142ms",
        "latencyTrend": "up",
        "latPct": 71,
        "req": 1240,
        "reqTrend": "flat",
        "reqPct": 83,
    },
    "ma": {
        "latency": "89ms",
        "latencyTrend": "down",
        "latPct": 44,
        "req": 870,
        "reqTrend": "up",
        "reqPct": 58,
    },
}


def _dashboard_period_bounds(now, period):
    """Return (window_start, window_end) for system health / aggregates."""
    p = (period or "today").strip().lower()
    if p in ("day", "today"):
        d = timezone.localdate()
        start = timezone.make_aware(datetime.combine(d, time.min))
        return start, now
    if p == "week":
        return now - timedelta(days=7), now
    if p == "month":
        return now - timedelta(days=30), now
    d = timezone.localdate()
    start = timezone.make_aware(datetime.combine(d, time.min))
    return start, now


def _severity_band_counts(qs):
    crit = qs.filter(rank_value__gte=1, rank_value__lte=3).count()
    high = qs.filter(rank_value__gte=4, rank_value__lte=6).count()
    med = qs.filter(rank_value__gte=7, rank_value__lte=9).count()
    return crit, high, med


def _build_dashboard_chart_last_10_days():
    months = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
    rows = []
    today = timezone.localdate()
    now = timezone.now()
    for i in range(9, -1, -1):
        day = today - timedelta(days=i)
        start = timezone.make_aware(datetime.combine(day, time.min))
        end = timezone.make_aware(datetime.combine(day, time.max))
        if end > now:
            end = now
        qs = Events.objects.filter(start_time__gte=start, start_time__lte=end)
        c, h, m = _severity_band_counts(qs)
        rows.append(
            {
                "key": day.isoformat(),
                "label": f"{day.day} {months[day.month - 1]}",
                "critical": c,
                "high": h,
                "medium": m,
            }
        )
    return rows


def _open_or_inprogress_q():
    return Q(status__iexact="open") | Q(status__icontains="progress")


def _is_admin_user(user):
    if not user or not user.role:
        return False
    r = str(user.role).strip().lower()
    return "admin" in r


def _is_sre_user(user):
    if not user or not user.role:
        return False
    return "sre" in str(user.role).lower()


def _distinct_event_types_for_assignee(username, start, end, limit=5):
    return list(
        Events.objects.filter(
            start_time__gte=start,
            start_time__lte=end,
            assigned_to__iexact=username.strip(),
        )
        .filter(_open_or_inprogress_q())
        .values_list("event_type", flat=True)
        .distinct()[:limit]
    )


def _build_top_active_users(start, end):
    """
    Users with open/in-progress assigned events (count > 0), ordered by count.
    If none, include non-admin SRE users with count 0. Admins with 0 are never listed alone.
    """
    now = end
    base = Events.objects.filter(start_time__gte=start, start_time__lte=now)
    agg = (
        base.filter(_open_or_inprogress_q())
        .exclude(assigned_to__isnull=True)
        .exclude(assigned_to="")
        .values("assigned_to")
        .annotate(cnt=Count("event_id"))
        .filter(cnt__gt=0)
        .order_by("-cnt")
    )
    out = []
    seen_lower = set()
    for row in agg:
        uname = (row.get("assigned_to") or "").strip()
        if not uname:
            continue
        lk = uname.lower()
        if lk in seen_lower:
            continue
        seen_lower.add(lk)
        u = User.objects.filter(username__iexact=uname).first()
        etypes = [str(x) for x in _distinct_event_types_for_assignee(uname, start, now)]
        entry = {
            "username": u.username if u else uname,
            "count": int(row.get("cnt") or 0),
            "events": etypes,
            "user": _user_to_json(u) if u else None,
        }
        out.append(entry)

    if not out:
        for u in User.objects.all().order_by("username"):
            if not _is_sre_user(u) or _is_admin_user(u):
                continue
            lk = u.username.strip().lower()
            if lk in seen_lower:
                continue
            seen_lower.add(lk)
            out.append(
                {
                    "username": u.username,
                    "count": 0,
                    "events": [],
                    "user": _user_to_json(u),
                }
            )
    return out[:20]


def _serialize_recent_critical_event(ev):
    title = (ev.comments_text or ev.event_type or "").strip()
    if len(title) > 200:
        title = title[:197] + "..."
    return {
        "id": ev.event_id,
        "serverType": _to_server_type(ev.role),
        "eventType": ev.event_type or "",
        "dc": ev.dc or "",
        "title": title,
        "rank": get_rank_label(ev.rank_value),
        "status": _event_to_status(ev.status),
        "timestamp": ev.start_time.isoformat() if ev.start_time else "",
    }


@require_GET
@require_login
def dashboard_stats(request):
    """
    Dashboard bundle: chart (last 10 days), system health by period, top users,
    recent critical (last hour, rank < 6), followups due today, dummy KPI/service metrics.

    GET params:
      period = today | day | week | month  (default today; 'day' treated as today)
    """
    try:
        period = (request.GET.get("period") or request.GET.get("filter") or "today").strip().lower()
        now = timezone.now()
        start, end = _dashboard_period_bounds(now, period)

        base_qs = Events.objects.filter(start_time__gte=start, start_time__lte=end)

        app_server_q = Q(role__isnull=True) | Q(role="") | Q(role__iexact="APPSERVER") | Q(role__iexact="APP SERVER")
        db_server_q = Q(role__iexact="MYSQL") | Q(role__iexact="DB SERVER") | Q(role__iexact="DBSERVER")

        app_total = base_qs.filter(app_server_q).count()
        app_resolved = base_qs.filter(app_server_q, status__iexact="closed").count()
        db_total = base_qs.filter(db_server_q).count()
        db_resolved = base_qs.filter(db_server_q, status__iexact="closed").count()

        total_events = base_qs.count()
        critical_events = base_qs.filter(rank_value__gte=1, rank_value__lte=3).count()
        open_events = base_qs.filter(_open_or_inprogress_q()).count()
        resolved_events = base_qs.filter(status__iexact="closed").count()

        chart_rows = _build_dashboard_chart_last_10_days()
        top_active_users = _build_top_active_users(start, end)

        hour_ago = now - timedelta(hours=1)
        recent_qs = (
            Events.objects.filter(start_time__gte=hour_ago, start_time__lte=now)
            .filter(rank_value__isnull=False, rank_value__gte=1, rank_value__lt=6)
            .order_by("-start_time")[:50]
        )
        recent_critical_events = [_serialize_recent_critical_event(ev) for ev in recent_qs]

        today = timezone.localdate()
        fup_qs = (
            Followup.objects.filter(eta=today)
            .exclude(status__iexact="closed")
            .exclude(status__iexact="completed")
            .select_related("assigned_to")
            .order_by("eta", "id")[:50]
        )
        followups_due_today = [_followup_to_json(f) for f in fup_qs]

        return JsonResponse(
            {
                "period": period if period != "day" else "today",
                "chartRows": chart_rows,
                "systemHealth": {
                    "totalEvents": total_events,
                    "criticalEvents": critical_events,
                    "openEvents": open_events,
                    "resolvedEvents": resolved_events,
                },
                "topActiveUsers": top_active_users,
                "recentCriticalEvents": recent_critical_events,
                "followupsDueToday": followups_due_today,
                "kpi": DUMMY_DASHBOARD_KPI,
                "serviceMetrics": DUMMY_DASHBOARD_SERVICE_METRICS,
                "appServerTotal": app_total,
                "appServerResolved": app_resolved,
                "dbServerTotal": db_total,
                "dbServerResolved": db_resolved,
            }
        )
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=500)


def _user_to_json(user):
    """Serialize User model to frontend shape: id, username, email, role, avatar.
    Pradeep and Chelin always get local static images (override DB avatarurl)."""
    avatar = None
    if user.username:
        uname = user.username.strip().lower()
        if uname == "pradeep":
            avatar = "/static/monitor/img/pradeep.png"
        elif uname == "chelin":
            avatar = "/static/monitor/img/chelin.png"
    if avatar is None:
        avatar = user.avatarurl
    return {
        "id": user.user_id,
        "username": user.username,
        "email": user.email,
        "role": user.role,
        "avatar": avatar or None,
    }


@require_http_methods(["POST"])
def login_view(request):
    """POST body: email, password. Set session user_id and return user json."""
    try:
        body = json.loads(request.body)
        email = (body.get("email") or "").strip()
        password = body.get("password") or ""
        if not email or not password:
            return JsonResponse({"error": "email and password required"}, status=400)
        user = User.objects.filter(email=email).first()
        if not user or not check_password(password, user.password):
            return JsonResponse({"error": "Invalid email or password"}, status=401)
        request.session["user_id"] = user.user_id
        request.session.set_expiry(0)  # browser session (expires when browser closes)
        return JsonResponse({"ok": True, "user": _user_to_json(user)})
    except json.JSONDecodeError:
        return JsonResponse({"error": "Invalid JSON"}, status=400)


@require_http_methods(["POST"])
@require_login
def logout_view(request):
    """Clear session and return ok."""
    request.session.flush()
    return JsonResponse({"ok": True})


@require_GET
def me_view(request):
    """Return current user from session or 401."""
    user_id = request.session.get("user_id")
    if not user_id:
        return JsonResponse({"error": "Not authenticated"}, status=401)
    user = User.objects.filter(user_id=user_id).first()
    if not user:
        request.session.flush()
        return JsonResponse({"error": "User not found"}, status=401)
    return JsonResponse(_user_to_json(user))


def _followup_to_json(f):
    """Serialize Followup for API."""
    return {
        "id": f.id,
        "title": f.title,
        "description": f.description or "",
        "team": f.team or "",
        "priority": f.priority or "Medium",
        "assigned_to": f.assigned_to_id,
        "assignedUserId": f.assigned_to_id,
        "eta": f.eta.isoformat() if f.eta else None,
        "status": f.status or "Open",
        "created_at": f.created_at.isoformat() if f.created_at else None,
        "updated_at": f.updated_at.isoformat() if f.updated_at else None,
    }


def _followup_comment_to_json(c, include_parent_info=False):
    """Serialize FollowupComment; flat list with parentAuthor/parentContent when reply."""
    data = {
        "id": c.msg_id,
        "followupId": c.followup_id,
        "userId": c.user_id,
        "content": c.content,
        "parentId": c.parent_id,
        "created_at": c.created_at.isoformat(),
        "updated_at": c.updated_at.isoformat(),
        "user": _user_to_json(c.user),
    }
    if include_parent_info and c.parent_id and getattr(c, "parent", None):
        parent = c.parent
        data["parentAuthor"] = parent.user.username if parent.user else ""
        data["parentCreatedAt"] = parent.created_at.isoformat() if parent.created_at else None
        data["parentContent"] = parent.content or ""
    return data


def _comment_to_json(c, include_parent_info=False):
    """Serialize EventComment. Flat list: include parentAuthor, parentCreatedAt, parentContent when reply."""
    data = {
        "id": c.msg_id,
        "eventId": c.event_id,
        "userId": c.user_id,
        "content": c.content,
        "parentId": c.parent_id,
        "created_at": c.created_at.isoformat(),
        "updated_at": c.updated_at.isoformat(),
        "user": _user_to_json(c.user),
    }
    if include_parent_info and c.parent_id and getattr(c, "parent", None):
        parent = c.parent
        data["parentAuthor"] = parent.user.username if parent.user else ""
        data["parentCreatedAt"] = parent.created_at.isoformat() if parent.created_at else None
        data["parentContent"] = parent.content or ""
    return data


@csrf_exempt
@require_http_methods(["GET", "POST"])
def event_comments_api(request):
    """
    GET: ?event_id=X - return flat list of all comments for event (chronological). Replies appear as separate items with reply-bubble data.
    POST: body event_id, user_id, content, parent_id (optional for reply).
    """
    if request.method == "GET":
        event_id = request.GET.get("event_id")
        if not event_id:
            return JsonResponse({"error": "event_id required"}, status=400)
        try:
            event_id = int(event_id)
        except ValueError:
            return JsonResponse({"error": "event_id must be integer"}, status=400)
        comments_qs = EventComment.objects.filter(event_id=event_id).select_related("user", "parent", "parent__user").order_by("created_at")
        all_comments = list(comments_qs)
        flat_list = [_comment_to_json(c, include_parent_info=True) for c in all_comments]
        return JsonResponse({"comments": flat_list})

    # POST
    user_id = request.session.get("user_id")
    if not user_id:
        return JsonResponse({"error": "Authentication required"}, status=401)
    try:
        body = json.loads(request.body)
        event_id = body.get("event_id") or body.get("eventId")
        content = (body.get("content") or "").strip()
        parent_id = body.get("parent_id") or body.get("parentId")
        if not event_id or not content:
            return JsonResponse({"error": "event_id and content required"}, status=400)
        event_id = int(event_id)
        if not Events.objects.filter(event_id=event_id).exists():
            return JsonResponse({"error": "Event not found"}, status=404)
        if not User.objects.filter(user_id=user_id).exists():
            return JsonResponse({"error": "User not found"}, status=404)
        parent_obj = None
        if parent_id is not None:
            try:
                parent_id = int(parent_id)
                parent_obj = EventComment.objects.filter(msg_id=parent_id, event_id=event_id).first()
                if not parent_obj:
                    return JsonResponse({"error": "Parent comment not found"}, status=404)
            except (ValueError, TypeError):
                parent_id = None
        comment = EventComment.objects.create(
            event_id=event_id,
            user_id=user_id,
            content=content,
            parent=parent_obj,
        )
        comment = EventComment.objects.select_related("user", "parent", "parent__user").get(pk=comment.pk)
        return JsonResponse(_comment_to_json(comment, include_parent_info=True), status=201)
    except json.JSONDecodeError as e:
        return JsonResponse({"error": "Invalid JSON"}, status=400)
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=500)


@csrf_exempt
@require_http_methods(["PUT", "PATCH"])
def event_comment_edit(request, msg_id):
    """Update comment content; body: content. Session user must match comment owner."""
    try:
        msg_id = int(msg_id)
    except ValueError:
        return JsonResponse({"error": "Invalid msg_id"}, status=400)
    user_id = request.session.get("user_id")
    if not user_id:
        return JsonResponse({"error": "Authentication required"}, status=401)
    try:
        body = json.loads(request.body)
        content = (body.get("content") or "").strip()
        if not content:
            return JsonResponse({"error": "content required"}, status=400)
        comment = EventComment.objects.filter(msg_id=msg_id).first()
        if not comment:
            return JsonResponse({"error": "Comment not found"}, status=404)
        if comment.user_id != user_id:
            return JsonResponse({"error": "Only the author can edit this comment"}, status=403)
        comment.content = content
        comment.save(update_fields=["content", "updated_at"])
        return JsonResponse(_comment_to_json(comment))
    except json.JSONDecodeError as e:
        return JsonResponse({"error": "Invalid JSON"}, status=400)
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=500)


@csrf_exempt
@require_http_methods(["GET", "POST"])
def users_api(request):
    """
    GET: return list of all users from User table.
    POST: create a new user (body: username, email, password, role, avatar optional).
    """
    if request.method == "GET":
        users = User.objects.all().order_by("user_id")
        return JsonResponse([_user_to_json(u) for u in users], safe=False)

    # POST
    try:
        body = json.loads(request.body)
        username = (body.get("username") or "").strip()
        email = (body.get("email") or "").strip()
        password = body.get("password") or ""
        role = (body.get("role") or "").strip()
        avatar = (body.get("avatar") or "").strip() or None

        if not username or not email or not password or not role:
            return JsonResponse(
                {"error": "username, email, password and role are required"},
                status=400,
            )

        if User.objects.filter(email=email).exists():
            return JsonResponse({"error": "A user with this email already exists."}, status=400)

        user = User.objects.create(
            username=username,
            email=email,
            password=make_password(password),
            role=role,
            avatarurl=avatar,
        )
        return JsonResponse(_user_to_json(user), status=201)
    except json.JSONDecodeError as e:
        return JsonResponse({"error": "Invalid JSON"}, status=400)
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=500)


# ---------------------------------------------------------------------------
# Followups API
# ---------------------------------------------------------------------------

@csrf_exempt
@require_http_methods(["GET", "POST"])
def followups_api(request):
    """
    GET: ?limit=15&offset=0&assigned_to=all|user_id&status=all|Open|In Progress|Completed
    POST: create followup (body: title, description, team, assigned_to, eta); requires login.
    """
    if request.method == "GET":
        limit = min(int(request.GET.get("limit", 15)), 50)
        offset = max(0, int(request.GET.get("offset", 0)))
        assigned_to = request.GET.get("assigned_to", "all")
        status_filter = request.GET.get("status", "all")

        qs = Followup.objects.all().select_related("assigned_to").order_by("eta", "id")
        if assigned_to != "all" and assigned_to:
            try:
                uid = int(assigned_to)
                qs = qs.filter(assigned_to_id=uid)
            except ValueError:
                pass
        if status_filter != "all" and status_filter:
            qs = qs.filter(status=status_filter)

        total = qs.count()
        items = list(qs[offset : offset + limit])
        return JsonResponse({"followups": [_followup_to_json(f) for f in items], "total": total})

    # POST
    user_id = request.session.get("user_id")
    if not user_id:
        return JsonResponse({"error": "Authentication required"}, status=401)
    try:
        body = json.loads(request.body)
        title = (body.get("title") or "").strip()
        description = (body.get("description") or "").strip()
        team = (body.get("team") or "").strip()
        priority = (body.get("priority") or "").strip() or "Medium"
        assigned_to_id = body.get("assigned_to") or body.get("assigned_to_id") or body.get("followedBy")
        eta_str = body.get("eta") or ""
        if not title or not team or not eta_str:
            return JsonResponse({"error": "title, team and eta are required"}, status=400)
        try:
            eta = datetime.strptime(eta_str[:10], "%Y-%m-%d").date()
        except (ValueError, TypeError):
            return JsonResponse({"error": "eta must be YYYY-MM-DD"}, status=400)
        assigned_to_obj = None
        if assigned_to_id:
            try:
                assigned_to_obj = User.objects.get(user_id=int(assigned_to_id))
            except (ValueError, User.DoesNotExist):
                pass
        f = Followup.objects.create(
            title=title,
            description=description,
            team=team,
            priority=priority,
            assigned_to=assigned_to_obj,
            eta=eta,
            status="Open",
        )
        return JsonResponse(_followup_to_json(f), status=201)
    except json.JSONDecodeError:
        return JsonResponse({"error": "Invalid JSON"}, status=400)
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=500)


@csrf_exempt
@require_http_methods(["GET", "PUT", "PATCH", "DELETE"])
def followup_detail_api(request, followup_id):
    """GET one followup; PUT/PATCH update; DELETE remove followup (and its comments)."""
    try:
        followup_id = int(followup_id)
    except ValueError:
        return JsonResponse({"error": "Invalid followup_id"}, status=400)
    f = Followup.objects.filter(id=followup_id).select_related("assigned_to").first()
    if not f:
        return JsonResponse({"error": "Followup not found"}, status=404)

    if request.method == "GET":
        return JsonResponse(_followup_to_json(f))

    if request.method == "DELETE":
        user_id = request.session.get("user_id")
        if not user_id:
            return JsonResponse({"error": "Authentication required"}, status=401)
        f.delete()
        return JsonResponse({"ok": True}, status=200)

    # PUT/PATCH
    user_id = request.session.get("user_id")
    if not user_id:
        return JsonResponse({"error": "Authentication required"}, status=401)
    try:
        body = json.loads(request.body)
        if "title" in body and body["title"] is not None:
            f.title = (body["title"] or "").strip() or f.title
        if "description" in body:
            f.description = (body["description"] or "").strip()
        if "team" in body and body["team"] is not None:
            f.team = (body["team"] or "").strip() or f.team
        if "priority" in body and body["priority"] is not None:
            f.priority = (body["priority"] or "").strip() or f.priority
        if "eta" in body and body["eta"]:
            try:
                f.eta = datetime.strptime(str(body["eta"])[:10], "%Y-%m-%d").date()
            except (ValueError, TypeError):
                pass
        if "status" in body and body["status"]:
            f.status = (body["status"] or "").strip()
        assigned_to_id = body.get("assigned_to") or body.get("assigned_to_id") or body.get("followedBy")
        if assigned_to_id is not None:
            if not assigned_to_id:
                f.assigned_to = None
            else:
                try:
                    f.assigned_to = User.objects.get(user_id=int(assigned_to_id))
                except (ValueError, User.DoesNotExist):
                    pass
        f.save()
        return JsonResponse(_followup_to_json(Followup.objects.select_related("assigned_to").get(pk=f.pk)))
    except json.JSONDecodeError:
        return JsonResponse({"error": "Invalid JSON"}, status=400)
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=500)


@csrf_exempt
@require_http_methods(["GET", "POST"])
def followup_comments_api(request, followup_id):
    """GET: list comments for followup. POST: add comment (body: content, optional parent_id); session user as author."""
    try:
        followup_id = int(followup_id)
    except ValueError:
        return JsonResponse({"error": "Invalid followup_id"}, status=400)
    if not Followup.objects.filter(id=followup_id).exists():
        return JsonResponse({"error": "Followup not found"}, status=404)

    if request.method == "GET":
        comments_qs = FollowupComment.objects.filter(followup_id=followup_id).select_related(
            "user", "parent", "parent__user"
        ).order_by("created_at")
        flat_list = [_followup_comment_to_json(c, include_parent_info=True) for c in comments_qs]
        return JsonResponse({"comments": flat_list})

    # POST
    user_id = request.session.get("user_id")
    if not user_id:
        return JsonResponse({"error": "Authentication required"}, status=401)
    try:
        body = json.loads(request.body)
        content = (body.get("content") or "").strip()
        parent_id = body.get("parent_id") or body.get("parentId")
        if not content:
            return JsonResponse({"error": "content required"}, status=400)
        parent_obj = None
        if parent_id is not None:
            try:
                parent_id = int(parent_id)
                parent_obj = FollowupComment.objects.filter(msg_id=parent_id, followup_id=followup_id).first()
            except (ValueError, TypeError):
                parent_id = None
        c = FollowupComment.objects.create(
            followup_id=followup_id,
            user_id=user_id,
            content=content,
            parent=parent_obj,
        )
        c = FollowupComment.objects.select_related("user", "parent", "parent__user").get(pk=c.pk)
        return JsonResponse(_followup_comment_to_json(c, include_parent_info=True), status=201)
    except json.JSONDecodeError:
        return JsonResponse({"error": "Invalid JSON"}, status=400)
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=500)


@csrf_exempt
@require_http_methods(["PUT", "PATCH"])
def followup_comment_edit(request, msg_id):
    """Edit followup comment; body: content; session user must be author."""
    try:
        msg_id = int(msg_id)
    except ValueError:
        return JsonResponse({"error": "Invalid msg_id"}, status=400)
    user_id = request.session.get("user_id")
    if not user_id:
        return JsonResponse({"error": "Authentication required"}, status=401)
    try:
        body = json.loads(request.body)
        content = (body.get("content") or "").strip()
        if not content:
            return JsonResponse({"error": "content required"}, status=400)
        comment = FollowupComment.objects.filter(msg_id=msg_id).first()
        if not comment:
            return JsonResponse({"error": "Comment not found"}, status=404)
        if comment.user_id != user_id:
            return JsonResponse({"error": "Only the author can edit this comment"}, status=403)
        comment.content = content
        comment.save(update_fields=["content", "updated_at"])
        return JsonResponse(_followup_comment_to_json(comment))
    except json.JSONDecodeError:
        return JsonResponse({"error": "Invalid JSON"}, status=400)
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=500)


def getAccessToken(creds):
    """
    Exchange a refresh token for an access token.
    If 'scope' is present in creds, include it so the issued access token
    has the required permissions (e.g. to post messages in channels/bots).
    """
    url = creds.get('accountsUrl')
    params = {
        "refresh_token": creds.get('refreshToken'),
        "client_id": creds.get('clientId'),
        "client_secret": creds.get('clientSecret'),
        "redirect_uri": creds.get('redirectUri'),
        "grant_type": "refresh_token",
    }
    scope = creds.get('scope')
    if scope:
        params["scope"] = scope

    response = requests.post(url, data=params)
    print(f"response: {response.json()}", flush=True)
    if response.status_code == 200:
        data = response.json()
        return data.get('access_token')
    return None


# Channel: Request Code flow Campaigns 3.0
CLIQ_CAMPAIGNS_CHANNEL_NAME = " "
CLIQ_API_BASE = "https://cliq.zoho.in/api/v2"
# Bot unique name (from Bots → your bot → Integrations → API Endpoint URL)
CLIQ_BOT_UNIQUE_NAME = "zcmpmonitoralert"
cliq_channel_names = {"Pradeep A":"requestcodeflowcampaigns","Chelin M":"zcmpmonitoralertchelin"}


def _build_sample_card_payload():
    """Build the JSON payload for the message card sent to the Cliq channel."""
    return {
        "text": "New event in CampaignSentinel",
        "bot": {
            "name": "CampaignSentinel",
            "image": "https://www.zoho.com/favicon.ico"
        },
        "card": {
            "title": "Event #1234",
            "theme": "modern-inline",
            "thumbnail": "https://www.zoho.com/favicon.ico"
        },
        "slides": [
            {
                "type": "label",
                "title": "Details",
                "data": {
                    "Event Type": "PROCESS_DOWN",
                    "Server": "10.0.0.12",
                    "Status": "Open",
                    "Severity": "High"
                }
            }
        ],
        "buttons": [
            {
                "label": "Open in Monitor",
                "type": "+",
                "action": {
                    "type": "open.url",
                    "data": {
                        "url": "https://your-monitor.example.com/events/1234"
                    }
                }
            }
        ]
    }


@csrf_exempt
def send_cliq_card(request):
    """
    POST (or GET for testing): send a message card to the Cliq channel
    'Request Code flow Campaigns 3.0' (CT_1207130245867846319_60002085329).
    Hit from Postman to post the card to that channel.
    """
    # access_token = getAccessToken(CliqCreds)
    access_token = "1000.09ca9acd8d5cf91b1547cb5dcf384c9d.abc15d0159bcd07c40a3748ebddcd24e"

    if not access_token:
        return JsonResponse({"error": "Failed to fetch access token"}, status=500)

    url = f"https://cliq.zoho.in/company/60002085329/api/v2/channelsbyname/requestcodeflowcampaigns/message"
    headers = {
        "Authorization": f"Zoho-oauthtoken {access_token}",
        "Content-Type": "application/json"
    }

    # Optional: allow POST body to override the card; otherwise use sample card
    payload = _build_sample_card_payload()
    if request.method == "POST" and request.body:
        try:
            body = json.loads(request.body)
            if body:
                payload = body
        except json.JSONDecodeError:
            pass

    try:
        response = requests.post(url, json=payload, headers=headers, timeout=30)
        if response.status_code in (200, 201):
            data = response.json()
            return JsonResponse({"ok": True, "response": data})
        return JsonResponse(
            {"error": "Cliq API error", "status": response.status_code, "body": response.text},
            status=response.status_code
        )
    except requests.RequestException as e:
        return JsonResponse({"error": str(e)}, status=502)


@csrf_exempt
def send_cliq_card_to_channel_as_bot(request):
    """
    POST (or GET for testing): send a message card to the Cliq channel (requestcodeflowcampaigns)
    as the bot (zcmpmonitoralert). The bot must be a participant in the channel.
    POST JSON body to override the default card.
    """
    access_token = getAccessToken(CliqCreds)
    print(f"Access Token: {access_token}", flush=True)
    # access_token = "1000.09ca9acd8d5cf91b1547cb5dcf384c9d.abc15d0159bcd07c40a3748ebddcd24e"
    

    if not access_token:
        return JsonResponse({"error": "Failed to fetch access token"}, status=500)

    url = f"https://cliq.zoho.in/company/60002085329/api/v2/channelsbyname/requestcodeflowcampaigns/message?bot_unique_name={CLIQ_BOT_UNIQUE_NAME}"
    headers = {
        "Authorization": f"Zoho-oauthtoken {access_token}",
        "Content-Type": "application/json"
    }
    id="#134"
    type="PROCESS_DOWN"
    mi_url="https://us4-mi.zohodcm.com/serviceMap.do?serviceName=Campaign&time=1773343320000#%7B%22id%22%3A%22585350228%22%2C%22mip%22%3A%22172.30.238.79%22%2C%22ip%22%3A%22172.30.238.79%22%7D"
    ip="10.96.25.13"
    dc="CN2"
    sub_role="Master"
    comment_text="This is a test comment"
    comments=f"Comment: {comment_text}"
    payload = {
        "text": f"HI @chelin  Event id {id} assigned to you",
        "slides": [
            {
                "type": "text",
                "title": f"{type}",
                "buttons": [
                    {
                        "label": "MI link",
                        "hint": "MI link",
                        "type": "+",
                        "action": {
                            "type": "open.url",
                            "data": {"web": f"{mi_url}"}
                        }
                    }
                ],
                "data": f"IP:{ip}\nDC:{dc}\n{sub_role}\n{comments}"
            }
        ]
    }

    if request.method == "POST" and request.body:
        try:
            body = json.loads(request.body)
            if body:
                payload = body
        except json.JSONDecodeError:
            pass

    try:
        response = requests.post(url, json=payload, headers=headers, timeout=30)
        if response.status_code in (200, 201):
            data = response.json() if response.text else {}
            return JsonResponse({"ok": True, "response": data})
        if response.status_code == 204:
            return JsonResponse({"ok": True, "response": None})
        return JsonResponse(
            {"error": "Cliq API error", "status": response.status_code, "body": response.text},
            status=response.status_code
        )
    except requests.RequestException as e:
        return JsonResponse({"error": str(e)}, status=502)


@csrf_exempt
def send_cliq_card_to_bot(request):
    """
    POST (or GET for testing): send a message card to the Cliq bot (zcmpmonitoralert).
    Uses the same card structure as send_cliq_card. POST JSON body to override the card.
    """
    # access_token = getAccessToken(CliqCreds)
    access_token = "1000.09ca9acd8d5cf91b1547cb5dcf384c9d.abc15d0159bcd07c40a3748ebddcd24e"
    if not access_token:
        return JsonResponse({"error": "Failed to fetch access token"}, status=500)

    url = f"{CLIQ_API_BASE}/bots/{CLIQ_BOT_UNIQUE_NAME}/message"
    headers = {
        "Authorization": f"Zoho-oauthtoken {access_token}",
        "Content-Type": "application/json"
    }

    payload = _build_sample_card_payload()
    if request.method == "POST" and request.body:
        try:
            body = json.loads(request.body)
            if body:
                payload = body
        except json.JSONDecodeError:
            pass

    try:
        response = requests.post(url, json=payload, headers=headers, timeout=30)
        if response.status_code in (200, 201):
            data = response.json() if response.text else {}
            return JsonResponse({"ok": True, "response": data})
        if response.status_code == 204:
            return JsonResponse({"ok": True, "response": None})
        return JsonResponse(
            {"error": "Cliq API error", "status": response.status_code, "body": response.text},
            status=response.status_code
        )
    except requests.RequestException as e:
        return JsonResponse({"error": str(e)}, status=502)


@csrf_exempt
def send_cliq_bot_message(request):
    """
    POST (or GET for testing): send a message to a Cliq bot.
    API: https://www.zoho.com/cliq/help/restapi/v2/#Post_Message_Bot
    Default payload: {"text": "Hi"}. Send JSON body to override.
    """
    # access_token = getAccessToken(CliqCreds)
    access_token = "1000.09ca9acd8d5cf91b1547cb5dcf384c9d.abc15d0159bcd07c40a3748ebddcd24e"
    print(f"Access Token: {access_token}", flush=True)
    if not access_token:
        return JsonResponse({"error": "Failed to fetch access token"}, status=500)

    url = f"{CLIQ_API_BASE}/bots/{CLIQ_BOT_UNIQUE_NAME}/message"
    headers = {
        "Authorization": f"Zoho-oauthtoken {access_token}",
        "Content-Type": "application/json"
    }

    payload = {"text": "Hi https://us4-mi.zohodcm.com/serviceMap.do?serviceName=Campaign&time=1773343320000#%7B%22id%22%3A%22585350228%22%2C%22mip%22%3A%22172.30.238.79%22%2C%22ip%22%3A%22172.30.238.79%22%7D"}
    if request.method == "POST" and request.body:
        try:
            body = json.loads(request.body)
            if body:
                payload = body
        except json.JSONDecodeError:
            pass

    try:
        response = requests.post(url, json=payload, headers=headers, timeout=30)
        if response.status_code in (200, 201):
            data = response.json()
            return JsonResponse({"ok": True, "response": data})
        return JsonResponse(
            {"error": "Cliq API error", "status": response.status_code, "body": response.text},
            status=response.status_code
        )
    except requests.RequestException as e:
        return JsonResponse({"error": str(e)}, status=502)


from datetime import datetime

def datetime_to_millis(date_str, time_str, fmt="%Y-%m-%d %H:%M:%S"):
    """
    Convert date + time into milliseconds.

    Example:
        date_str = "2026-03-01"
        time_str = "10:30:00"
    """

    dt_string = f"{date_str} {time_str}"
    dt_obj = datetime.strptime(dt_string, fmt)

    millis = int(dt_obj.timestamp() * 1000)

    return millis


# In views.py - add something like:

@csrf_exempt
def update_event_status(request):
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    try:
        body = json.loads(request.body)
        event_id = body.get("eventId") or body.get("event_id")
        status = (body.get("status") or "").strip()
        if not event_id or not status:
            return JsonResponse({"error": "eventId and status required"}, status=400)
        event_id = int(event_id)
        # Optional: map UI labels to DB values, e.g. "Open" -> "OPEN"
        status_map = {"Open": "OPEN", "In Progress": "In Progress", "Closed": "CLOSED"}
        db_status = status_map.get(status, status)
        updated = Events.objects.filter(event_id=event_id).update(status=db_status)
        if not updated:
            return JsonResponse({"error": "Event not found"}, status=404)
        return JsonResponse({"ok": True})
    except (ValueError, json.JSONDecodeError) as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
def update_event_assignment(request):
    """POST JSON: { eventId, assigned_to } — sets Events.assigned_to (username string). Empty string clears."""
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    try:
        body = json.loads(request.body)
        event_id = body.get("eventId") or body.get("event_id")
        assigned_to = body.get("assigned_to")
        if assigned_to is not None:
            assigned_to = str(assigned_to).strip()
        if not event_id:
            return JsonResponse({"error": "eventId required"}, status=400)
        event_id = int(event_id)
        updated = Events.objects.filter(event_id=event_id).update(
            assigned_to=assigned_to if assigned_to else None
        )
        if not updated:
            return JsonResponse({"error": "Event not found"}, status=404)
        
        new_event = Events.objects.filter(event_id=event_id).first()
        access_token = getAccessToken(CliqCreds)
        if new_event and _post_event_card_to_cliq(new_event, access_token):
            Events.objects.filter(pk=event_id).update(cliq_card_sent_at=timezone.now())
        return JsonResponse({"ok": True, "assigned_to": assigned_to or ""})
    except (ValueError, json.JSONDecodeError) as e:
        return JsonResponse({"error": str(e)}, status=400)