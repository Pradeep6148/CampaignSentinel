# Manual migration for Incident & Ops models

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("ZCMonitor", "0009_events_cliq_card_sent_at"),
    ]

    operations = [
        migrations.CreateModel(
            name="OpsPRD",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("title", models.CharField(max_length=255)),
                ("description", models.TextField(blank=True)),
                ("product", models.CharField(choices=[("Campaign", "Campaign"), ("MA", "MA")], max_length=50)),
                (
                    "dc",
                    models.CharField(
                        choices=[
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
                        ],
                        max_length=20,
                    ),
                ),
                (
                    "severity",
                    models.CharField(
                        choices=[("High", "High"), ("Medium", "Medium"), ("Low", "Low")],
                        max_length=20,
                    ),
                ),
                (
                    "prd_owner",
                    models.CharField(
                        choices=[("Chelin", "Chelin"), ("Pradeep", "Pradeep")],
                        max_length=100,
                    ),
                ),
                ("dri", models.CharField(blank=True, max_length=255)),
                (
                    "module",
                    models.CharField(
                        choices=[
                            ("SMS", "SMS"),
                            ("Server", "Server"),
                            ("Client", "Client"),
                            ("Contacts", "Contacts"),
                            ("PageSense", "PageSense"),
                            ("Journey", "Journey"),
                            ("Sending", "Sending"),
                        ],
                        max_length=50,
                    ),
                ),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("Open", "Open"),
                            ("Inprogress", "Inprogress"),
                            ("Completed", "Completed"),
                        ],
                        default="Open",
                        max_length=30,
                    ),
                ),
                ("eta", models.DateTimeField()),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "db_table": "ops_prd",
                "ordering": ["-created_at"],
            },
        ),
        migrations.CreateModel(
            name="OpsIncident",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("title", models.CharField(max_length=255)),
                ("description", models.TextField(blank=True)),
                ("product", models.CharField(choices=[("Campaign", "Campaign"), ("MA", "MA")], max_length=50)),
                (
                    "dc",
                    models.CharField(
                        choices=[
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
                        ],
                        max_length=20,
                    ),
                ),
                (
                    "severity",
                    models.CharField(
                        choices=[("High", "High"), ("Medium", "Medium"), ("Low", "Low")],
                        max_length=20,
                    ),
                ),
                (
                    "prd_owner",
                    models.CharField(
                        choices=[("Chelin", "Chelin"), ("Pradeep", "Pradeep")],
                        max_length=100,
                    ),
                ),
                ("dri", models.CharField(blank=True, max_length=255)),
                (
                    "module",
                    models.CharField(
                        choices=[
                            ("SMS", "SMS"),
                            ("Server", "Server"),
                            ("Client", "Client"),
                            ("Contacts", "Contacts"),
                            ("PageSense", "PageSense"),
                            ("Journey", "Journey"),
                            ("Sending", "Sending"),
                        ],
                        max_length=50,
                    ),
                ),
                (
                    "impact_level",
                    models.CharField(
                        choices=[
                            ("Product level", "Product level"),
                            ("DC level", "DC level"),
                            ("Cluster level", "Cluster level"),
                        ],
                        max_length=50,
                    ),
                ),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("Open", "Open"),
                            ("Inprogress", "Inprogress"),
                            ("Completed", "Completed"),
                        ],
                        default="Open",
                        max_length=30,
                    ),
                ),
                ("eta", models.DateTimeField()),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "db_table": "ops_incident",
                "ordering": ["-created_at"],
            },
        ),
        migrations.CreateModel(
            name="OpsOperation",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("title", models.CharField(max_length=255)),
                ("description", models.TextField(blank=True)),
                ("product", models.CharField(choices=[("Campaign", "Campaign"), ("MA", "MA")], max_length=50)),
                (
                    "dc",
                    models.CharField(
                        choices=[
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
                        ],
                        max_length=20,
                    ),
                ),
                (
                    "severity",
                    models.CharField(
                        choices=[("High", "High"), ("Medium", "Medium"), ("Low", "Low")],
                        max_length=20,
                    ),
                ),
                (
                    "prd_owner",
                    models.CharField(
                        choices=[("Chelin", "Chelin"), ("Pradeep", "Pradeep")],
                        max_length=100,
                    ),
                ),
                ("dri", models.CharField(blank=True, max_length=255)),
                (
                    "module",
                    models.CharField(
                        choices=[
                            ("SMS", "SMS"),
                            ("Server", "Server"),
                            ("Client", "Client"),
                            ("Contacts", "Contacts"),
                            ("PageSense", "PageSense"),
                            ("Journey", "Journey"),
                            ("Sending", "Sending"),
                        ],
                        max_length=50,
                    ),
                ),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("Open", "Open"),
                            ("Inprogress", "Inprogress"),
                            ("Completed", "Completed"),
                        ],
                        default="Open",
                        max_length=30,
                    ),
                ),
                ("eta", models.DateTimeField()),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "db_table": "ops_operation",
                "ordering": ["-created_at"],
            },
        ),
        migrations.CreateModel(
            name="OpsTicket",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("ticket_id", models.CharField(max_length=120)),
                ("title", models.CharField(max_length=255)),
                ("description", models.TextField(blank=True)),
                (
                    "assigned_to",
                    models.CharField(
                        choices=[("Chelin", "Chelin"), ("Pradeep", "Pradeep")],
                        max_length=100,
                    ),
                ),
                (
                    "dc",
                    models.CharField(
                        choices=[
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
                        ],
                        max_length=20,
                    ),
                ),
                ("assigned_at", models.DateTimeField(blank=True, null=True)),
                ("closed_at", models.DateTimeField(blank=True, null=True)),
                ("comments", models.TextField(blank=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "db_table": "ops_ticket",
                "ordering": ["-created_at"],
            },
        ),
        migrations.CreateModel(
            name="OpsAttachment",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("file", models.FileField(upload_to="incident_ops/%Y/%m/")),
                ("uploaded_at", models.DateTimeField(auto_now_add=True)),
                (
                    "incident",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="attachments",
                        to="ZCMonitor.opsincident",
                    ),
                ),
                (
                    "operation",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="attachments",
                        to="ZCMonitor.opsoperation",
                    ),
                ),
                (
                    "prd",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="attachments",
                        to="ZCMonitor.opsprd",
                    ),
                ),
                (
                    "ticket",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="attachments",
                        to="ZCMonitor.opsticket",
                    ),
                ),
            ],
            options={
                "db_table": "ops_attachment",
                "ordering": ["uploaded_at"],
            },
        ),
    ]
