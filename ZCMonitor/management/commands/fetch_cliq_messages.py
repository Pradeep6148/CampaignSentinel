from django.core.management.base import BaseCommand
from ZCMonitor.views import do_fetch_cliq_messages


class Command(BaseCommand):
    help = "Fetch Cliq messages, insert events into DB, update lastFetchedTime. Run via cron every minute."

    def handle(self, *args, **options):
        try:
            events = do_fetch_cliq_messages()
            self.stdout.write(self.style.SUCCESS(f"Fetched {len(events)} event(s)."))
        except Exception as e:
            self.stderr.write(self.style.ERROR(f"fetch_cliq_messages failed: {e}"))
            raise
