"""
Incident & Ops API: PRD, Incidents, Operations, Tickets + attachments.
"""
import json
from functools import wraps
from datetime import datetime

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from django.utils import timezone

from .models import OpsAttachment, OpsIncident, OpsOperation, OpsPRD, OpsTicket


def require_login(view_func):
    @wraps(view_func)
    def wrapper(request, *args, **kwargs):
        if not request.session.get("user_id"):
            return JsonResponse({"error": "Authentication required"}, status=401)
        return view_func(request, *args, **kwargs)

    return wrapper


def _parse_dt(value):
    if value is None:
        return None
    if isinstance(value, datetime):
        dt = value
    else:
        s = str(value).strip()
        if not s:
            return None
        s = s.replace("Z", "+00:00")
        try:
            dt = datetime.fromisoformat(s)
        except ValueError:
            dt = None
            for fmt in ("%Y-%m-%dT%H:%M:%S", "%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M", "%Y-%m-%d %H:%M", "%Y-%m-%d"):
                try:
                    raw = s[:19] if len(fmt) > 10 else s[:10]
                    dt = datetime.strptime(raw, fmt)
                    break
                except ValueError:
                    continue
            if dt is None:
                return None
    if timezone.is_naive(dt):
        dt = timezone.make_aware(dt, timezone.get_current_timezone())
    return dt


def _abs_file_url(request, f):
    if not f:
        return ""
    try:
        u = f.url
    except ValueError:
        return ""
    if u.startswith("http"):
        return u
    return request.build_absolute_uri(u)


def _serialize_attachment(request, att):
    return {
        "id": att.id,
        "filename": att.file.name.rsplit("/", 1)[-1] if att.file else "",
        "url": _abs_file_url(request, att.file),
    }


def _serialize_prd(request, obj):
    return {
        "id": obj.id,
        "kind": "prd",
        "display_label": f"#PRD - {obj.id}",
        "title": obj.title,
        "description": obj.description or "",
        "product": obj.product,
        "dc": obj.dc,
        "severity": obj.severity,
        "prd_owner": obj.prd_owner,
        "dri": obj.dri or "",
        "module": obj.module,
        "status": obj.status,
        "eta": obj.eta.isoformat() if obj.eta else None,
        "created_at": obj.created_at.isoformat() if obj.created_at else None,
        "updated_at": obj.updated_at.isoformat() if obj.updated_at else None,
        "attachments": [_serialize_attachment(request, a) for a in obj.attachments.all()],
    }


def _serialize_incident(request, obj):
    d = _serialize_prd(request, obj)
    d["kind"] = "incident"
    d["display_label"] = f"#INC - {obj.id}"
    d["impact_level"] = obj.impact_level
    return d


def _serialize_operation(request, obj):
    d = _serialize_prd(request, obj)
    d["kind"] = "operation"
    d["display_label"] = f"#OPS - {obj.id}"
    return d


def _ticket_status(obj):
    return "Closed" if obj.closed_at else "Open"


def _serialize_ticket(request, obj):
    return {
        "id": obj.id,
        "kind": "ticket",
        "display_label": obj.ticket_id or f"#{obj.id}",
        "ticket_id": obj.ticket_id,
        "title": obj.title,
        "description": obj.description or "",
        "assigned_to": obj.assigned_to,
        "dc": obj.dc,
        "assigned_at": obj.assigned_at.isoformat() if obj.assigned_at else None,
        "closed_at": obj.closed_at.isoformat() if obj.closed_at else None,
        "comments": obj.comments or "",
        "status": _ticket_status(obj),
        "created_at": obj.created_at.isoformat() if obj.created_at else None,
        "updated_at": obj.updated_at.isoformat() if obj.updated_at else None,
        "attachments": [_serialize_attachment(request, a) for a in obj.attachments.all()],
    }


def _filter_status(qs, status_param):
    st = (status_param or "all").strip()
    if st and st.lower() != "all":
        qs = qs.filter(status=st)
    return qs


def _save_attachments_from_request(request, **fk):
    files = request.FILES.getlist("attachments")
    for f in files:
        OpsAttachment.objects.create(file=f, **fk)


def _json_body(request):
    try:
        return json.loads(request.body.decode() or "{}")
    except json.JSONDecodeError:
        return None


# --- PRD ---


@csrf_exempt
@require_http_methods(["GET", "POST"])
@require_login
def ops_prd_collection(request):
    if request.method == "GET":
        qs = OpsPRD.objects.all()
        qs = _filter_status(qs, request.GET.get("status"))
        items = list(qs.order_by("-created_at"))
        return JsonResponse(
            {"items": [_serialize_prd(request, o) for o in items], "total": len(items)}
        )

    title = (request.POST.get("title") or "").strip()
    if not title:
        return JsonResponse({"error": "title is required"}, status=400)
    eta = _parse_dt(request.POST.get("eta"))
    if not eta:
        return JsonResponse({"error": "valid eta is required"}, status=400)

    obj = OpsPRD.objects.create(
        title=title,
        description=(request.POST.get("description") or "").strip(),
        product=(request.POST.get("product") or "Campaign").strip(),
        dc=(request.POST.get("dc") or "US").strip(),
        severity=(request.POST.get("severity") or "Medium").strip(),
        prd_owner=(request.POST.get("prd_owner") or "Pradeep").strip(),
        dri=(request.POST.get("dri") or "").strip(),
        module=(request.POST.get("module") or "Server").strip(),
        status=(request.POST.get("status") or "Open").strip(),
        eta=eta,
    )
    _save_attachments_from_request(request, prd=obj)
    obj.refresh_from_db()
    return JsonResponse(_serialize_prd(request, obj), status=201)


@csrf_exempt
@require_http_methods(["GET", "PATCH", "DELETE"])
@require_login
def ops_prd_detail(request, pk):
    obj = OpsPRD.objects.filter(pk=pk).first()
    if not obj:
        return JsonResponse({"error": "Not found"}, status=404)
    if request.method == "GET":
        return JsonResponse(_serialize_prd(request, obj))
    if request.method == "DELETE":
        obj.delete()
        return JsonResponse({"ok": True})
    body = _json_body(request)
    if body is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)
    if "status" in body:
        obj.status = str(body["status"]).strip() or obj.status
    if "title" in body:
        obj.title = str(body["title"]).strip() or obj.title
    if "description" in body:
        obj.description = str(body.get("description") or "")
    if "product" in body:
        obj.product = str(body["product"]).strip()
    if "dc" in body:
        obj.dc = str(body["dc"]).strip()
    if "severity" in body:
        obj.severity = str(body["severity"]).strip()
    if "prd_owner" in body:
        obj.prd_owner = str(body["prd_owner"]).strip()
    if "dri" in body:
        obj.dri = str(body.get("dri") or "")
    if "module" in body:
        obj.module = str(body["module"]).strip()
    if "eta" in body and body["eta"]:
        eta = _parse_dt(body["eta"])
        if eta:
            obj.eta = eta
    obj.save()
    return JsonResponse(_serialize_prd(request, obj))


# --- Incidents ---


@csrf_exempt
@require_http_methods(["GET", "POST"])
@require_login
def ops_incident_collection(request):
    if request.method == "GET":
        qs = OpsIncident.objects.all()
        qs = _filter_status(qs, request.GET.get("status"))
        items = list(qs.order_by("-created_at"))
        return JsonResponse(
            {"items": [_serialize_incident(request, o) for o in items], "total": len(items)}
        )

    title = (request.POST.get("title") or "").strip()
    if not title:
        return JsonResponse({"error": "title is required"}, status=400)
    eta = _parse_dt(request.POST.get("eta"))
    if not eta:
        return JsonResponse({"error": "valid eta is required"}, status=400)
    impact = (request.POST.get("impact_level") or "Product level").strip()

    obj = OpsIncident.objects.create(
        title=title,
        description=(request.POST.get("description") or "").strip(),
        product=(request.POST.get("product") or "Campaign").strip(),
        dc=(request.POST.get("dc") or "US").strip(),
        severity=(request.POST.get("severity") or "Medium").strip(),
        prd_owner=(request.POST.get("prd_owner") or "Pradeep").strip(),
        dri=(request.POST.get("dri") or "").strip(),
        module=(request.POST.get("module") or "Server").strip(),
        impact_level=impact,
        status=(request.POST.get("status") or "Open").strip(),
        eta=eta,
    )
    _save_attachments_from_request(request, incident=obj)
    obj.refresh_from_db()
    return JsonResponse(_serialize_incident(request, obj), status=201)


@csrf_exempt
@require_http_methods(["GET", "PATCH", "DELETE"])
@require_login
def ops_incident_detail(request, pk):
    obj = OpsIncident.objects.filter(pk=pk).first()
    if not obj:
        return JsonResponse({"error": "Not found"}, status=404)
    if request.method == "GET":
        return JsonResponse(_serialize_incident(request, obj))
    if request.method == "DELETE":
        obj.delete()
        return JsonResponse({"ok": True})
    body = _json_body(request)
    if body is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)
    if "status" in body:
        obj.status = str(body["status"]).strip() or obj.status
    if "title" in body:
        obj.title = str(body["title"]).strip() or obj.title
    if "description" in body:
        obj.description = str(body.get("description") or "")
    if "product" in body:
        obj.product = str(body["product"]).strip()
    if "dc" in body:
        obj.dc = str(body["dc"]).strip()
    if "severity" in body:
        obj.severity = str(body["severity"]).strip()
    if "prd_owner" in body:
        obj.prd_owner = str(body["prd_owner"]).strip()
    if "dri" in body:
        obj.dri = str(body.get("dri") or "")
    if "module" in body:
        obj.module = str(body["module"]).strip()
    if "impact_level" in body:
        obj.impact_level = str(body["impact_level"]).strip()
    if "eta" in body and body["eta"]:
        eta = _parse_dt(body["eta"])
        if eta:
            obj.eta = eta
    obj.save()
    return JsonResponse(_serialize_incident(request, obj))


# --- Operations ---


@csrf_exempt
@require_http_methods(["GET", "POST"])
@require_login
def ops_operation_collection(request):
    if request.method == "GET":
        qs = OpsOperation.objects.all()
        qs = _filter_status(qs, request.GET.get("status"))
        items = list(qs.order_by("-created_at"))
        return JsonResponse(
            {"items": [_serialize_operation(request, o) for o in items], "total": len(items)}
        )

    title = (request.POST.get("title") or "").strip()
    if not title:
        return JsonResponse({"error": "title is required"}, status=400)
    eta = _parse_dt(request.POST.get("eta"))
    if not eta:
        return JsonResponse({"error": "valid eta is required"}, status=400)

    obj = OpsOperation.objects.create(
        title=title,
        description=(request.POST.get("description") or "").strip(),
        product=(request.POST.get("product") or "Campaign").strip(),
        dc=(request.POST.get("dc") or "US").strip(),
        severity=(request.POST.get("severity") or "Medium").strip(),
        prd_owner=(request.POST.get("prd_owner") or "Pradeep").strip(),
        dri=(request.POST.get("dri") or "").strip(),
        module=(request.POST.get("module") or "Server").strip(),
        status=(request.POST.get("status") or "Open").strip(),
        eta=eta,
    )
    _save_attachments_from_request(request, operation=obj)
    obj.refresh_from_db()
    return JsonResponse(_serialize_operation(request, obj), status=201)


@csrf_exempt
@require_http_methods(["GET", "PATCH", "DELETE"])
@require_login
def ops_operation_detail(request, pk):
    obj = OpsOperation.objects.filter(pk=pk).first()
    if not obj:
        return JsonResponse({"error": "Not found"}, status=404)
    if request.method == "GET":
        return JsonResponse(_serialize_operation(request, obj))
    if request.method == "DELETE":
        obj.delete()
        return JsonResponse({"ok": True})
    body = _json_body(request)
    if body is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)
    for field in ("status", "title", "description", "product", "dc", "severity", "prd_owner", "dri", "module"):
        if field in body:
            val = body[field]
            setattr(obj, field, (str(val).strip() if val is not None else ""))
    if "eta" in body and body["eta"]:
        eta = _parse_dt(body["eta"])
        if eta:
            obj.eta = eta
    obj.save()
    return JsonResponse(_serialize_operation(request, obj))


# --- Tickets ---


@csrf_exempt
@require_http_methods(["GET", "POST"])
@require_login
def ops_ticket_collection(request):
    if request.method == "GET":
        qs = OpsTicket.objects.all().order_by("-created_at")
        st = (request.GET.get("status") or "all").strip().lower()
        if st == "open":
            qs = qs.filter(closed_at__isnull=True)
        elif st == "closed":
            qs = qs.filter(closed_at__isnull=False)
        items = list(qs)
        serialized = [_serialize_ticket(request, o) for o in items]
        return JsonResponse({"items": serialized, "total": len(serialized)})

    ticket_id = (request.POST.get("ticket_id") or "").strip()
    title = (request.POST.get("title") or "").strip()
    if not ticket_id or not title:
        return JsonResponse({"error": "ticket_id and title are required"}, status=400)

    obj = OpsTicket.objects.create(
        ticket_id=ticket_id,
        title=title,
        description=(request.POST.get("description") or "").strip(),
        assigned_to=(request.POST.get("assigned_to") or "Pradeep").strip(),
        dc=(request.POST.get("dc") or "US").strip(),
        assigned_at=_parse_dt(request.POST.get("assigned_at")),
        closed_at=_parse_dt(request.POST.get("closed_at")),
        comments=(request.POST.get("comments") or "").strip(),
    )
    _save_attachments_from_request(request, ticket=obj)
    obj.refresh_from_db()
    return JsonResponse(_serialize_ticket(request, obj), status=201)


@csrf_exempt
@require_http_methods(["GET", "PATCH", "DELETE"])
@require_login
def ops_ticket_detail(request, pk):
    obj = OpsTicket.objects.filter(pk=pk).first()
    if not obj:
        return JsonResponse({"error": "Not found"}, status=404)
    if request.method == "GET":
        return JsonResponse(_serialize_ticket(request, obj))
    if request.method == "DELETE":
        obj.delete()
        return JsonResponse({"ok": True})
    body = _json_body(request)
    if body is None:
        return JsonResponse({"error": "Invalid JSON"}, status=400)
    if "ticket_id" in body:
        obj.ticket_id = str(body["ticket_id"]).strip() or obj.ticket_id
    if "title" in body:
        obj.title = str(body["title"]).strip() or obj.title
    if "description" in body:
        obj.description = str(body.get("description") or "")
    if "assigned_to" in body:
        obj.assigned_to = str(body["assigned_to"]).strip()
    if "dc" in body:
        obj.dc = str(body["dc"]).strip()
    if "assigned_at" in body:
        obj.assigned_at = _parse_dt(body.get("assigned_at"))
    if "closed_at" in body:
        obj.closed_at = _parse_dt(body.get("closed_at"))
    if "comments" in body:
        obj.comments = str(body.get("comments") or "")
    if "status" in body:
        s = str(body["status"]).strip().lower()
        if s == "closed":
            obj.closed_at = obj.closed_at or timezone.now()
        elif s == "open":
            obj.closed_at = None
    obj.save()
    return JsonResponse(_serialize_ticket(request, obj))
