import { describe, expect, it } from "vitest";
import { computeEventHealth } from "@/lib/services/event-health";
import {
  evaluateTaskReminders,
  parseNotificationPreferences,
} from "@/lib/services/reminders";
import {
  announcementSchema,
  DEFAULT_NOTIFICATION_PREFERENCES,
} from "@/lib/validation/productivity";

describe("Phase 5 Deduplicated Reminders & Preferences", () => {
  const now = new Date("2026-12-12T12:00:00Z");

  it("identifies overdue and approaching tasks within 24h with stable dedupe keys", () => {
    const reminders = evaluateTaskReminders(
      [
        {
          id: "t1",
          title: "Book Hall",
          status: "pending",
          due_date: "2026-12-12T10:00:00Z", // overdue by 2h
        },
        {
          id: "t2",
          title: "Print Posters",
          status: "in_progress",
          due_date: "2026-12-13T08:00:00Z", // within 20h
        },
        {
          id: "t3",
          title: "Future Task",
          status: "pending",
          due_date: "2026-12-16T12:00:00Z", // > 24h away
        },
        {
          id: "t4",
          title: "Done Task",
          status: "completed",
          due_date: "2026-12-10T10:00:00Z",
        },
      ],
      now,
      24
    );

    expect(reminders).toHaveLength(2);
    expect(reminders[0]).toMatchObject({
      kind: "task_overdue",
      taskId: "t1",
      dedupeKey: "task-overdue:t1:2026-12-12",
    });
    expect(reminders[1]).toMatchObject({
      kind: "deadline_soon",
      taskId: "t2",
      dedupeKey: "deadline-soon:t2:2026-12-12",
    });
  });

  it("parses notification preferences safely with defaults", () => {
    expect(parseNotificationPreferences(null)).toEqual(
      DEFAULT_NOTIFICATION_PREFERENCES
    );
    expect(
      parseNotificationPreferences({
        task_assigned: false,
        deadline_reminder: true,
        blocker_updates: true,
        announcements: false,
      })
    ).toEqual({
      task_assigned: false,
      deadline_reminder: true,
      blocker_updates: true,
      announcements: false,
    });
  });

  it("validates announcement payloads", () => {
    expect(
      announcementSchema.safeParse({
        title: "A",
        body: "Short",
      }).success
    ).toBe(false);

    expect(
      announcementSchema.safeParse({
        title: "Venue Shift Notice",
        body: "All teams please meet at Block B seminar hall at 5 PM.",
        priority: "urgent",
        pinned: true,
      }).success
    ).toBe(true);
  });

  it("computes sorted nextDeadlines on event health summaries", () => {
    const health = computeEventHealth(
      [
        {
          id: "t-later",
          title: "Later Task",
          status: "pending",
          due_date: "2026-12-18T10:00:00Z",
        },
        {
          id: "t-overdue",
          title: "Overdue Task",
          status: "in_progress",
          due_date: "2026-12-11T10:00:00Z",
        },
      ],
      [],
      now
    );

    expect(health.nextDeadlines).toHaveLength(2);
    expect(health.nextDeadlines[0]?.id).toBe("t-overdue");
    expect(health.nextDeadlines[0]?.overdue).toBe(true);
    expect(health.nextDeadlines[1]?.overdue).toBe(false);
  });
});
