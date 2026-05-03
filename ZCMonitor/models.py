from django.db import models

class Events(models.Model):

    event_id = models.AutoField(primary_key=True)

    rank_value = models.IntegerField(null=True, blank=True)
    event_type = models.CharField(max_length=100)
    dc = models.CharField(max_length=20)
    role = models.CharField(max_length=50,null=True, blank=True)
    start_time = models.DateTimeField()
    ip = models.GenericIPAddressField()
    mi_link = models.TextField()
    group = models.CharField(max_length=255, null=True, blank=True)
    assigned_to = models.CharField(max_length=100, null=True, blank=True)
    status = models.CharField(max_length=50, default="OPEN")
    severity = models.CharField(max_length=20, default="Low")
    priority = models.CharField(max_length=20, default="Low")

    # Additional metadata for notifications
    subrole = models.CharField(max_length=100, null=True, blank=True)
    # Store extra comment text for the event; keep DB column name as "comments"
    comments_text = models.TextField(null=True, blank=True, db_column="comments")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    # Set when a Cliq follow-up card was posted successfully; prevents duplicate sends on reruns.
    cliq_card_sent_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "events"

    def __str__(self):
        return f"{self.event_id} - {self.event_type}"
    
class User(models.Model):
    user_id = models.AutoField(primary_key=True, db_column='user_id')
    username = models.CharField(max_length=150)
    email = models.EmailField(unique=True)
    password = models.CharField(max_length=128)  # store hashed; use make_password() when saving
    role = models.CharField(max_length=50)
    avatarurl = models.URLField(max_length=500, null=True, blank=True)

    class Meta:
        db_table = "User"

    def __str__(self):
        return self.username


class EventComment(models.Model):
    """Comments on events; supports replies (parent_id) and edit."""
    msg_id = models.AutoField(primary_key=True, db_column='msg_id')
    event = models.ForeignKey(Events, on_delete=models.CASCADE, db_column='event_id', related_name='comments')
    user = models.ForeignKey(User, on_delete=models.CASCADE, db_column='user_id', related_name='event_comments')
    content = models.TextField()
    parent = models.ForeignKey(
        'self', on_delete=models.CASCADE, null=True, blank=True, db_column='parent_id', related_name='replies'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "EventComments"
        ordering = ['created_at']
        indexes = [
            models.Index(fields=['event', 'created_at']),
        ]

    def __str__(self):
        return f"Comment {self.msg_id} on event {self.event_id}"


class Followup(models.Model):
    id = models.AutoField(primary_key=True)
    title = models.CharField(max_length=255)
    description = models.TextField()
    team = models.CharField(max_length=100)
    priority = models.CharField(max_length=20, default='Medium')
    assigned_to = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        db_column='assigned_to_id', related_name='followups'
    )
    eta = models.DateField()
    status = models.CharField(max_length=50, default='Open')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "followups"
        ordering = ["eta", "id"]

    def __str__(self):
        return self.title


class FollowupComment(models.Model):
    msg_id = models.AutoField(primary_key=True, db_column='msg_id')
    followup = models.ForeignKey(
        Followup, on_delete=models.CASCADE, db_column='followup_id', related_name='comments'
    )
    user = models.ForeignKey(User, on_delete=models.CASCADE, db_column='user_id', related_name='followup_comments')
    content = models.TextField()
    parent = models.ForeignKey(
        'self', on_delete=models.CASCADE, null=True, blank=True,
        db_column='parent_id', related_name='replies'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "FollowupComments"
        ordering = ['created_at']
        indexes = [models.Index(fields=['followup', 'created_at'])]

    def __str__(self):
        return f"Comment {self.msg_id} on followup {self.followup_id}"


# --- Incident & Ops (PRD / Incidents / Operations / Tickets) ---

OPS_PRODUCT_CHOICES = [("Campaign", "Campaign"), ("MA", "MA")]
OPS_DC_CHOICES = [
    ("US", "US"),
    ("IN", "IN"),
    ("EU", "EU"),
    ("JP", "JP"),
    ("CA", "CA"),
    ("SA", "SA"),
    ("CN", "CN"),
    ("INEC", "INEC"),
    ("AU", "AU"),
    ("UBI", "UBI"),
    ("CT", "CT"),
]
OPS_SEVERITY_CHOICES = [("High", "High"), ("Medium", "Medium"), ("Low", "Low")]
OPS_OWNER_CHOICES = [("Chelin", "Chelin"), ("Pradeep", "Pradeep")]
OPS_MODULE_CHOICES = [
    ("SMS", "SMS"),
    ("Server", "Server"),
    ("Client", "Client"),
    ("Contacts", "Contacts"),
    ("PageSense", "PageSense"),
    ("Journey", "Journey"),
    ("Sending", "Sending"),
]
OPS_STATUS_CHOICES = [
    ("Open", "Open"),
    ("Inprogress", "Inprogress"),
    ("Completed", "Completed"),
]
OPS_IMPACT_CHOICES = [
    ("Product level", "Product level"),
    ("DC level", "DC level"),
    ("Cluster level", "Cluster level"),
]


class OpsPRD(models.Model):
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    product = models.CharField(max_length=50, choices=OPS_PRODUCT_CHOICES)
    dc = models.CharField(max_length=20, choices=OPS_DC_CHOICES)
    severity = models.CharField(max_length=20, choices=OPS_SEVERITY_CHOICES)
    prd_owner = models.CharField(max_length=100, choices=OPS_OWNER_CHOICES)
    dri = models.CharField(max_length=255, blank=True)
    module = models.CharField(max_length=50, choices=OPS_MODULE_CHOICES)
    status = models.CharField(max_length=30, choices=OPS_STATUS_CHOICES, default="Open")
    eta = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ops_prd"
        ordering = ["-created_at"]

    def __str__(self):
        return self.title


class OpsIncident(models.Model):
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    product = models.CharField(max_length=50, choices=OPS_PRODUCT_CHOICES)
    dc = models.CharField(max_length=20, choices=OPS_DC_CHOICES)
    severity = models.CharField(max_length=20, choices=OPS_SEVERITY_CHOICES)
    prd_owner = models.CharField(max_length=100, choices=OPS_OWNER_CHOICES)
    dri = models.CharField(max_length=255, blank=True)
    module = models.CharField(max_length=50, choices=OPS_MODULE_CHOICES)
    impact_level = models.CharField(max_length=50, choices=OPS_IMPACT_CHOICES)
    status = models.CharField(max_length=30, choices=OPS_STATUS_CHOICES, default="Open")
    eta = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ops_incident"
        ordering = ["-created_at"]

    def __str__(self):
        return self.title


class OpsOperation(models.Model):
    """Same fields as PRD; separate table for future workflow differences."""

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    product = models.CharField(max_length=50, choices=OPS_PRODUCT_CHOICES)
    dc = models.CharField(max_length=20, choices=OPS_DC_CHOICES)
    severity = models.CharField(max_length=20, choices=OPS_SEVERITY_CHOICES)
    prd_owner = models.CharField(max_length=100, choices=OPS_OWNER_CHOICES)
    dri = models.CharField(max_length=255, blank=True)
    module = models.CharField(max_length=50, choices=OPS_MODULE_CHOICES)
    status = models.CharField(max_length=30, choices=OPS_STATUS_CHOICES, default="Open")
    eta = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ops_operation"
        ordering = ["-created_at"]

    def __str__(self):
        return self.title


class OpsTicket(models.Model):
    ticket_id = models.CharField(max_length=120)
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    assigned_to = models.CharField(max_length=100, choices=OPS_OWNER_CHOICES)
    dc = models.CharField(max_length=20, choices=OPS_DC_CHOICES)
    assigned_at = models.DateTimeField(null=True, blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)
    comments = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ops_ticket"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.ticket_id} — {self.title}"


class OpsAttachment(models.Model):
    prd = models.ForeignKey(
        OpsPRD,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="attachments",
    )
    incident = models.ForeignKey(
        OpsIncident,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="attachments",
    )
    operation = models.ForeignKey(
        OpsOperation,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="attachments",
    )
    ticket = models.ForeignKey(
        OpsTicket,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="attachments",
    )
    file = models.FileField(upload_to="incident_ops/%Y/%m/")
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "ops_attachment"
        ordering = ["uploaded_at"]

    def __str__(self):
        return self.file.name if self.file else str(self.pk)