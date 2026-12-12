import type { ClubRole } from "@/lib/constants/roles";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type MembershipStatus = "active" | "invited" | "inactive";
export type EventStatus = "planning" | "active" | "completed" | "cancelled";
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type TaskStatus = "pending" | "in_progress" | "blocked" | "completed";
export type BlockerUrgency = "low" | "medium" | "high" | "critical";
export type BlockerStatus = "open" | "under_review" | "in_progress" | "resolved";
export type AnnouncementPriority = "normal" | "important" | "urgent";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          avatar_url: string | null;
          phone: string | null;
          department: string | null;
          graduation_year: number | null;
          bio: string | null;
          notification_preferences: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string;
          email: string;
          avatar_url?: string | null;
          phone?: string | null;
          department?: string | null;
          graduation_year?: number | null;
          bio?: string | null;
          notification_preferences?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          avatar_url?: string | null;
          phone?: string | null;
          department?: string | null;
          graduation_year?: number | null;
          bio?: string | null;
          notification_preferences?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      clubs: {
        Row: {
          id: string;
          name: string;
          slug: string;
          tagline: string;
          description: string | null;
          institution_name: string | null;
          college_name: string | null;
          term_label: string;
          logo_url: string | null;
          settings: Json;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          tagline?: string;
          description?: string | null;
          institution_name?: string | null;
          college_name?: string | null;
          term_label?: string;
          logo_url?: string | null;
          settings?: Json;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          tagline?: string;
          description?: string | null;
          institution_name?: string | null;
          college_name?: string | null;
          term_label?: string;
          logo_url?: string | null;
          settings?: Json;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      club_members: {
        Row: {
          id: string;
          club_id: string;
          user_id: string;
          role: ClubRole;
          status: MembershipStatus;
          title: string | null;
          invited_by: string | null;
          joined_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          user_id: string;
          role?: ClubRole;
          status?: MembershipStatus;
          title?: string | null;
          invited_by?: string | null;
          joined_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          user_id?: string;
          role?: ClubRole;
          status?: MembershipStatus;
          title?: string | null;
          invited_by?: string | null;
          joined_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      teams: {
        Row: {
          id: string;
          club_id: string;
          name: string;
          description: string | null;
          lead_member_id: string | null;
          color: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          name: string;
          description?: string | null;
          lead_member_id?: string | null;
          color?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          name?: string;
          description?: string | null;
          lead_member_id?: string | null;
          color?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      team_members: {
        Row: {
          id: string;
          club_id: string;
          team_id: string;
          member_id: string;
          joined_at: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          team_id: string;
          member_id: string;
          joined_at?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          team_id?: string;
          member_id?: string;
          joined_at?: string;
        };
        Relationships: [];
      };
      events: {
        Row: {
          id: string;
          club_id: string;
          title: string;
          description: string | null;
          category: string;
          starts_at: string;
          ends_at: string | null;
          venue: string | null;
          organizer_id: string | null;
          status: EventStatus;
          checklist: Json;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          title: string;
          description?: string | null;
          category?: string;
          starts_at: string;
          ends_at?: string | null;
          venue?: string | null;
          organizer_id?: string | null;
          status?: EventStatus;
          checklist?: Json;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          title?: string;
          description?: string | null;
          category?: string;
          starts_at?: string;
          ends_at?: string | null;
          venue?: string | null;
          organizer_id?: string | null;
          status?: EventStatus;
          checklist?: Json;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      event_teams: {
        Row: {
          id: string;
          club_id: string;
          event_id: string;
          team_id: string;
          assigned_at: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          event_id: string;
          team_id: string;
          assigned_at?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          event_id?: string;
          team_id?: string;
          assigned_at?: string;
        };
        Relationships: [];
      };
      tasks: {
        Row: {
          id: string;
          club_id: string;
          event_id: string | null;
          team_id: string | null;
          assignee_id: string | null;
          created_by: string | null;
          title: string;
          description: string | null;
          priority: TaskPriority;
          status: TaskStatus;
          start_date: string | null;
          due_date: string | null;
          position: number;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          event_id?: string | null;
          team_id?: string | null;
          assignee_id?: string | null;
          created_by?: string | null;
          title: string;
          description?: string | null;
          priority?: TaskPriority;
          status?: TaskStatus;
          start_date?: string | null;
          due_date?: string | null;
          position?: number;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          event_id?: string | null;
          team_id?: string | null;
          assignee_id?: string | null;
          created_by?: string | null;
          title?: string;
          description?: string | null;
          priority?: TaskPriority;
          status?: TaskStatus;
          start_date?: string | null;
          due_date?: string | null;
          position?: number;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      task_comments: {
        Row: {
          id: string;
          club_id: string;
          task_id: string;
          author_id: string | null;
          body: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          task_id: string;
          author_id?: string | null;
          body: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          task_id?: string;
          author_id?: string | null;
          body?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      task_attachments: {
        Row: {
          id: string;
          club_id: string;
          task_id: string;
          uploaded_by: string | null;
          file_name: string;
          storage_path: string;
          mime_type: string;
          size_bytes: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          task_id: string;
          uploaded_by?: string | null;
          file_name: string;
          storage_path: string;
          mime_type: string;
          size_bytes: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          task_id?: string;
          uploaded_by?: string | null;
          file_name?: string;
          storage_path?: string;
          mime_type?: string;
          size_bytes?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      blockers: {
        Row: {
          id: string;
          club_id: string;
          event_id: string | null;
          task_id: string | null;
          reported_by: string | null;
          owner_id: string | null;
          title: string;
          description: string;
          urgency: BlockerUrgency;
          status: BlockerStatus;
          resolution_notes: string | null;
          resolved_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          event_id?: string | null;
          task_id?: string | null;
          reported_by?: string | null;
          owner_id?: string | null;
          title: string;
          description: string;
          urgency?: BlockerUrgency;
          status?: BlockerStatus;
          resolution_notes?: string | null;
          resolved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          event_id?: string | null;
          task_id?: string | null;
          reported_by?: string | null;
          owner_id?: string | null;
          title?: string;
          description?: string;
          urgency?: BlockerUrgency;
          status?: BlockerStatus;
          resolution_notes?: string | null;
          resolved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      announcements: {
        Row: {
          id: string;
          club_id: string;
          event_id: string | null;
          author_id: string | null;
          title: string;
          body: string;
          pinned: boolean;
          priority: AnnouncementPriority;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          event_id?: string | null;
          author_id?: string | null;
          title: string;
          body: string;
          pinned?: boolean;
          priority?: AnnouncementPriority;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          event_id?: string | null;
          author_id?: string | null;
          title?: string;
          body?: string;
          pinned?: boolean;
          priority?: AnnouncementPriority;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          club_id: string;
          user_id: string;
          type: string;
          title: string;
          message: string;
          entity_type: string | null;
          entity_id: string | null;
          dedupe_key: string | null;
          is_read: boolean;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          user_id: string;
          type: string;
          title: string;
          message: string;
          entity_type?: string | null;
          entity_id?: string | null;
          dedupe_key?: string | null;
          is_read?: boolean;
          read_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          user_id?: string;
          type?: string;
          title?: string;
          message?: string;
          entity_type?: string | null;
          entity_id?: string | null;
          dedupe_key?: string | null;
          is_read?: boolean;
          read_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      activity_logs: {
        Row: {
          id: string;
          club_id: string;
          actor_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          summary: string;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          actor_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          summary: string;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          actor_id?: string | null;
          action?: string;
          entity_type?: string;
          entity_id?: string | null;
          summary?: string;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      event_reports: {
        Row: {
          id: string;
          club_id: string;
          event_id: string;
          generated_by: string | null;
          health_status: string;
          metrics: Json;
          summary_markdown: string;
          is_ai_generated: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          event_id: string;
          generated_by?: string | null;
          health_status: string;
          metrics?: Json;
          summary_markdown: string;
          is_ai_generated?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          event_id?: string;
          generated_by?: string | null;
          health_status?: string;
          metrics?: Json;
          summary_markdown?: string;
          is_ai_generated?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      event_templates: {
        Row: {
          id: string;
          club_id: string | null;
          name: string;
          category: string;
          description: string | null;
          default_checklist: Json;
          default_tasks: Json;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          club_id?: string | null;
          name: string;
          category?: string;
          description?: string | null;
          default_checklist?: Json;
          default_tasks?: Json;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          club_id?: string | null;
          name?: string;
          category?: string;
          description?: string | null;
          default_checklist?: Json;
          default_tasks?: Json;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_club_workspace: {
        Args: {
          p_name: string;
          p_tagline?: string;
          p_institution_name?: string | null;
          p_term_label?: string;
        };
        Returns: string;
      };
      add_club_member_by_email: {
        Args: {
          p_club_id: string;
          p_email: string;
          p_role?: ClubRole;
          p_title?: string | null;
        };
        Returns: string;
      };
    };
    Enums: {
      club_role: ClubRole;
      membership_status: MembershipStatus;
      event_status: EventStatus;
      task_priority: TaskPriority;
      task_status: TaskStatus;
      blocker_urgency: BlockerUrgency;
      blocker_status: BlockerStatus;
      announcement_priority: AnnouncementPriority;
    };
    CompositeTypes: Record<string, never>;
  };
}
