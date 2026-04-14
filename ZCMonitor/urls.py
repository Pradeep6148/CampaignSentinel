from . import views
from django.urls import path

urlpatterns = [
    path('', views.monitor_ui, name='monitor_ui'),
    path('login', views.login_view, name='login'),
    path('logout', views.logout_view, name='logout'),
    path('me', views.me_view, name='me'),
    path('fetchCliqMessages/', views.fetch_cliq_messages, name="fetchMsgg"),
    path('fetchEvents', views.fetch_latest_events, name="fetchLatestEvents"),
    path('criticalEvents', views.critical_events, name="critical_events"),
    path('dashboardStats', views.dashboard_stats, name='dashboard_stats'),
    path('events/updateStatus', views.update_event_status, name='update_event_status'),
    path('events/updateAssignment', views.update_event_assignment, name='update_event_assignment'),
    path('events/comments', views.event_comments_api, name='event_comments_api'),
    path('events/comments/<int:msg_id>', views.event_comment_edit, name='event_comment_edit'),
    path('users', views.users_api, name='users_api'),
    path('followups', views.followups_api, name='followups_api'),
    path('followups/<int:followup_id>', views.followup_detail_api, name='followup_detail_api'),
    path('followups/<int:followup_id>/comments', views.followup_comments_api, name='followup_comments_api'),
    path('followups/comments/<int:msg_id>', views.followup_comment_edit, name='followup_comment_edit'),
    path('sendCliqCard', views.send_cliq_card, name='send_cliq_card'),
    path('sendCliqBotMessage', views.send_cliq_bot_message, name='send_cliq_bot_message'),
    path('sendCliqCardToBot', views.send_cliq_card_to_bot, name='send_cliq_card_to_bot'),
    path('sendCliqCardToChannelAsBot', views.send_cliq_card_to_channel_as_bot, name='send_cliq_card_to_channel_as_bot'),
]