# Generated manually for Events.cliq_card_sent_at

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("ZCMonitor", "0008_followup_priority"),
    ]

    operations = [
        migrations.AddField(
            model_name="events",
            name="cliq_card_sent_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
