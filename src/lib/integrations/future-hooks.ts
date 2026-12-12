/**
 * Future-ready extension contracts for planned Club Desk integrations.
 * None of these external providers are active in v1; adapters can be plugged in
 * cleanly without modifying core event, task, or notification domain logic.
 */

export interface ExternalCalendarSyncAdapter {
  readonly provider: "google_calendar" | "ics_feed";
  isConfigured(): boolean;
  syncClubEvent(eventId: string, clubId: string): Promise<{ externalId: string }>;
}

export interface EmailReminderTransport {
  readonly provider: "resend" | "smtp";
  isConfigured(): boolean;
  sendReminder(params: {
    to: string;
    subject: string;
    text: string;
  }): Promise<void>;
}

export interface WebPushNotificationAdapter {
  isSupported(): boolean;
  sendPush(userId: string, title: string, body: string): Promise<void>;
}
