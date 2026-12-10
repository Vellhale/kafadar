export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      acquaintance_answers: {
        Row: {
          answered_at: string;
          club_id: string;
          members_asked: number;
          research_id: string;
        };
        ComputedFields: never;
        Insert: {
          answered_at?: string;
          club_id: string;
          members_asked: number;
          research_id: string;
        };
        Update: {
          answered_at?: string;
          club_id?: string;
          members_asked?: number;
          research_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "acquaintance_answers_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      acquaintance_known: {
        Row: {
          club_id: string;
          known_research_id: string;
          research_id: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          known_research_id: string;
          research_id: string;
        };
        Update: {
          club_id?: string;
          known_research_id?: string;
          research_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "acquaintance_known_club_id_research_id_fkey";
            columns: ["club_id", "research_id"];
            isOneToOne: false;
            referencedRelation: "acquaintance_answers";
            referencedColumns: ["club_id", "research_id"];
          },
        ];
      };
      ad_rewards: {
        Row: {
          created_at: string;
          source: Database["public"]["Enums"]["ad_reward_source"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          source: Database["public"]["Enums"]["ad_reward_source"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          source?: Database["public"]["Enums"]["ad_reward_source"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ad_rewards_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      chat_messages: {
        Row: {
          body: string;
          club_id: string;
          created_at: string;
          deleted_at: string | null;
          edited_at: string | null;
          id: string;
          kind: Database["public"]["Enums"]["message_kind"];
          sender_id: string | null;
          session_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          club_id: string;
          created_at?: string;
          deleted_at?: string | null;
          edited_at?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["message_kind"];
          sender_id?: string | null;
          session_id?: string | null;
        };
        Update: {
          body?: string;
          club_id?: string;
          created_at?: string;
          deleted_at?: string | null;
          edited_at?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["message_kind"];
          sender_id?: string | null;
          session_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "chat_messages_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_messages_session_same_club";
            columns: ["session_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "club_sessions";
            referencedColumns: ["id", "club_id"];
          },
        ];
      };
      club_join_requests: {
        Row: {
          club_id: string;
          created_at: string;
          decided_at: string | null;
          decided_by: string | null;
          id: string;
          note: string | null;
          status: Database["public"]["Enums"]["join_request_status"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          id?: string;
          note?: string | null;
          status?: Database["public"]["Enums"]["join_request_status"];
          user_id: string;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          id?: string;
          note?: string | null;
          status?: Database["public"]["Enums"]["join_request_status"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "club_join_requests_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "club_join_requests_decided_by_fkey";
            columns: ["decided_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "club_join_requests_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      club_members: {
        Row: {
          club_id: string;
          joined_at: string;
          left_at: string | null;
          role: Database["public"]["Enums"]["club_member_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          joined_at?: string;
          left_at?: string | null;
          role?: Database["public"]["Enums"]["club_member_role"];
          user_id: string;
        };
        Update: {
          club_id?: string;
          joined_at?: string;
          left_at?: string | null;
          role?: Database["public"]["Enums"]["club_member_role"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "club_members_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "club_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      club_sessions: {
        Row: {
          announced_at: string | null;
          club_id: string;
          created_at: string;
          created_by: string | null;
          duration_minutes: number;
          ended_at: string | null;
          id: string;
          livekit_room: string | null;
          reminded_at: string | null;
          starts_at: string;
          status: Database["public"]["Enums"]["session_status"];
          title_id: number | null;
          topic: string | null;
        };
        ComputedFields: never;
        Insert: {
          announced_at?: string | null;
          club_id: string;
          created_at?: string;
          created_by?: string | null;
          duration_minutes?: number;
          ended_at?: string | null;
          id?: string;
          livekit_room?: string | null;
          reminded_at?: string | null;
          starts_at: string;
          status?: Database["public"]["Enums"]["session_status"];
          title_id?: number | null;
          topic?: string | null;
        };
        Update: {
          announced_at?: string | null;
          club_id?: string;
          created_at?: string;
          created_by?: string | null;
          duration_minutes?: number;
          ended_at?: string | null;
          id?: string;
          livekit_room?: string | null;
          reminded_at?: string | null;
          starts_at?: string;
          status?: Database["public"]["Enums"]["session_status"];
          title_id?: number | null;
          topic?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "club_sessions_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "club_sessions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "club_sessions_title_id_fkey";
            columns: ["title_id"];
            isOneToOne: false;
            referencedRelation: "titles";
            referencedColumns: ["id"];
          },
        ];
      };
      clubs: {
        Row: {
          archived_at: string | null;
          created_at: string;
          created_by: string | null;
          description: string | null;
          id: string;
          join_policy: Database["public"]["Enums"]["club_join_policy"];
          name: string;
          similarity_score: number | null;
          status: Database["public"]["Enums"]["club_status"];
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          join_policy?: Database["public"]["Enums"]["club_join_policy"];
          name: string;
          similarity_score?: number | null;
          status?: Database["public"]["Enums"]["club_status"];
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          join_policy?: Database["public"]["Enums"]["club_join_policy"];
          name?: string;
          similarity_score?: number | null;
          status?: Database["public"]["Enums"]["club_status"];
        };
        Relationships: [
          {
            foreignKeyName: "clubs_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      compat_snapshot_members: {
        Row: {
          club_fit: number | null;
          defined_pairs: number;
          imported_count: number;
          rated_count: number;
          research_id: string;
          snapshot_id: number;
        };
        ComputedFields: never;
        Insert: {
          club_fit?: number | null;
          defined_pairs: number;
          imported_count: number;
          rated_count: number;
          research_id: string;
          snapshot_id: number;
        };
        Update: {
          club_fit?: number | null;
          defined_pairs?: number;
          imported_count?: number;
          rated_count?: number;
          research_id?: string;
          snapshot_id?: number;
        };
        Relationships: [
          {
            foreignKeyName: "compat_snapshot_members_snapshot_id_fkey";
            columns: ["snapshot_id"];
            isOneToOne: false;
            referencedRelation: "compat_snapshots";
            referencedColumns: ["id"];
          },
        ];
      };
      compat_snapshot_pairs: {
        Row: {
          research_a: string;
          research_b: string;
          score: number | null;
          shared_titles: number;
          snapshot_id: number;
        };
        ComputedFields: never;
        Insert: {
          research_a: string;
          research_b: string;
          score?: number | null;
          shared_titles: number;
          snapshot_id: number;
        };
        Update: {
          research_a?: string;
          research_b?: string;
          score?: number | null;
          shared_titles?: number;
          snapshot_id?: number;
        };
        Relationships: [
          {
            foreignKeyName: "compat_snapshot_pairs_snapshot_id_fkey";
            columns: ["snapshot_id"];
            isOneToOne: false;
            referencedRelation: "compat_snapshots";
            referencedColumns: ["id"];
          },
        ];
      };
      compat_snapshots: {
        Row: {
          club_id: string;
          id: number;
          member_count: number;
          membership_event_id: number | null;
          reason: Database["public"]["Enums"]["compat_snapshot_reason"];
          session_id: string | null;
          taken_at: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          id?: never;
          member_count: number;
          membership_event_id?: number | null;
          reason: Database["public"]["Enums"]["compat_snapshot_reason"];
          session_id?: string | null;
          taken_at?: string;
        };
        Update: {
          club_id?: string;
          id?: never;
          member_count?: number;
          membership_event_id?: number | null;
          reason?: Database["public"]["Enums"]["compat_snapshot_reason"];
          session_id?: string | null;
          taken_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "compat_snapshots_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "compat_snapshots_membership_event_id_fkey";
            columns: ["membership_event_id"];
            isOneToOne: false;
            referencedRelation: "membership_events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "compat_snapshots_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "club_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      feedback: {
        Row: {
          app_version: string | null;
          body: string;
          category: Database["public"]["Enums"]["feedback_category"];
          created_at: string;
          id: string;
          platform: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          app_version?: string | null;
          body: string;
          category: Database["public"]["Enums"]["feedback_category"];
          created_at?: string;
          id?: string;
          platform?: string | null;
          user_id: string;
        };
        Update: {
          app_version?: string | null;
          body?: string;
          category?: Database["public"]["Enums"]["feedback_category"];
          created_at?: string;
          id?: string;
          platform?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "feedback_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      membership_events: {
        Row: {
          backfilled: boolean;
          club_id: string;
          event: Database["public"]["Enums"]["membership_event_type"];
          id: number;
          members_after: number | null;
          occurred_at: string;
          research_id: string;
        };
        ComputedFields: never;
        Insert: {
          backfilled?: boolean;
          club_id: string;
          event: Database["public"]["Enums"]["membership_event_type"];
          id?: never;
          members_after?: number | null;
          occurred_at?: string;
          research_id: string;
        };
        Update: {
          backfilled?: boolean;
          club_id?: string;
          event?: Database["public"]["Enums"]["membership_event_type"];
          id?: never;
          members_after?: number | null;
          occurred_at?: string;
          research_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "membership_events_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      perceived_similarity: {
        Row: {
          answered_at: string;
          club_id: string;
          first_session_id: string | null;
          research_id: string;
          score: number;
        };
        ComputedFields: never;
        Insert: {
          answered_at?: string;
          club_id: string;
          first_session_id?: string | null;
          research_id: string;
          score: number;
        };
        Update: {
          answered_at?: string;
          club_id?: string;
          first_session_id?: string | null;
          research_id?: string;
          score?: number;
        };
        Relationships: [
          {
            foreignKeyName: "perceived_similarity_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "perceived_similarity_first_session_id_fkey";
            columns: ["first_session_id"];
            isOneToOne: false;
            referencedRelation: "club_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          age_verification_method: Database["public"]["Enums"]["age_verification_method"] | null;
          age_verified_at: string | null;
          avatar_path: string | null;
          bio: string | null;
          created_at: string;
          display_name: string | null;
          id: string;
          onboarding_completed_at: string | null;
          updated_at: string;
          username: string | null;
        };
        ComputedFields: never;
        Insert: {
          age_verification_method?: Database["public"]["Enums"]["age_verification_method"] | null;
          age_verified_at?: string | null;
          avatar_path?: string | null;
          bio?: string | null;
          created_at?: string;
          display_name?: string | null;
          id: string;
          onboarding_completed_at?: string | null;
          updated_at?: string;
          username?: string | null;
        };
        Update: {
          age_verification_method?: Database["public"]["Enums"]["age_verification_method"] | null;
          age_verified_at?: string | null;
          avatar_path?: string | null;
          bio?: string | null;
          created_at?: string;
          display_name?: string | null;
          id?: string;
          onboarding_completed_at?: string | null;
          updated_at?: string;
          username?: string | null;
        };
        Relationships: [];
      };
      push_tokens: {
        Row: {
          platform: string;
          token: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          platform: string;
          token: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          platform?: string;
          token?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "push_tokens_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      question_reminders: {
        Row: {
          club_id: string;
          sent_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          sent_at?: string;
          user_id: string;
        };
        Update: {
          club_id?: string;
          sent_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "question_reminders_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "question_reminders_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      ratings: {
        Row: {
          created_at: string;
          rating: number | null;
          source: Database["public"]["Enums"]["rating_source"];
          title_id: number;
          updated_at: string;
          user_id: string;
          watched_on: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          rating?: number | null;
          source?: Database["public"]["Enums"]["rating_source"];
          title_id: number;
          updated_at?: string;
          user_id: string;
          watched_on?: string | null;
        };
        Update: {
          created_at?: string;
          rating?: number | null;
          source?: Database["public"]["Enums"]["rating_source"];
          title_id?: number;
          updated_at?: string;
          user_id?: string;
          watched_on?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "ratings_title_id_fkey";
            columns: ["title_id"];
            isOneToOne: false;
            referencedRelation: "titles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ratings_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      reports: {
        Row: {
          club_id: string | null;
          created_at: string;
          details: string | null;
          id: string;
          message_id: string | null;
          reason: Database["public"]["Enums"]["report_reason"];
          reported_user_id: string | null;
          reporter_id: string;
          status: Database["public"]["Enums"]["report_status"];
        };
        ComputedFields: never;
        Insert: {
          club_id?: string | null;
          created_at?: string;
          details?: string | null;
          id?: string;
          message_id?: string | null;
          reason: Database["public"]["Enums"]["report_reason"];
          reported_user_id?: string | null;
          reporter_id?: string;
          status?: Database["public"]["Enums"]["report_status"];
        };
        Update: {
          club_id?: string | null;
          created_at?: string;
          details?: string | null;
          id?: string;
          message_id?: string | null;
          reason?: Database["public"]["Enums"]["report_reason"];
          reported_user_id?: string | null;
          reporter_id?: string;
          status?: Database["public"]["Enums"]["report_status"];
        };
        Relationships: [
          {
            foreignKeyName: "reports_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "chat_messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_reported_user_id_fkey";
            columns: ["reported_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      research_ids: {
        Row: {
          research_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          research_id?: string;
          user_id: string;
        };
        Update: {
          research_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "research_ids_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      room_stays: {
        Row: {
          id: number;
          joined_at: string;
          left_at: string | null;
          participant_sid: string;
          research_id: string;
          session_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: never;
          joined_at: string;
          left_at?: string | null;
          participant_sid: string;
          research_id: string;
          session_id: string;
        };
        Update: {
          id?: never;
          joined_at?: string;
          left_at?: string | null;
          participant_sid?: string;
          research_id?: string;
          session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "room_stays_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "club_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      session_attendance: {
        Row: {
          first_joined_at: string;
          join_count: number;
          last_joined_at: string;
          session_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          first_joined_at?: string;
          join_count?: number;
          last_joined_at?: string;
          session_id: string;
          user_id: string;
        };
        Update: {
          first_joined_at?: string;
          join_count?: number;
          last_joined_at?: string;
          session_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "session_attendance_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "club_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "session_attendance_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      taste_anchors: {
        Row: {
          added_at: string;
          dim: number;
          title_id: number;
        };
        ComputedFields: never;
        Insert: {
          added_at?: string;
          dim: number;
          title_id: number;
        };
        Update: {
          added_at?: string;
          dim?: number;
          title_id?: number;
        };
        Relationships: [
          {
            foreignKeyName: "taste_anchors_title_id_fkey";
            columns: ["title_id"];
            isOneToOne: true;
            referencedRelation: "titles";
            referencedColumns: ["id"];
          },
        ];
      };
      taste_vectors: {
        Row: {
          computed_at: string;
          embedding: string;
          rated_count: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          computed_at?: string;
          embedding: string;
          rated_count: number;
          user_id: string;
        };
        Update: {
          computed_at?: string;
          embedding?: string;
          rated_count?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "taste_vectors_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      titles: {
        Row: {
          alt_titles: string[];
          created_at: string;
          dedupe_key: string;
          id: number;
          kafadar_score: number | null;
          kafadar_votes: number;
          kind: Database["public"]["Enums"]["title_kind"];
          onboarding_rank: number | null;
          original_title: string | null;
          popularity: number | null;
          poster_url: string | null;
          rank_score: number;
          release_year: number | null;
          search_forms: string[];
          search_keys: string[];
          title: string;
          tmdb_id: number | null;
          tr_views: number | null;
          wikidata_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          alt_titles?: string[];
          created_at?: string;
          dedupe_key?: never;
          id?: never;
          kafadar_score?: number | null;
          kafadar_votes?: number;
          kind?: Database["public"]["Enums"]["title_kind"];
          onboarding_rank?: number | null;
          original_title?: string | null;
          popularity?: number | null;
          poster_url?: string | null;
          rank_score?: number;
          release_year?: number | null;
          search_forms?: never;
          search_keys?: never;
          title: string;
          tmdb_id?: number | null;
          tr_views?: number | null;
          wikidata_id?: string | null;
        };
        Update: {
          alt_titles?: string[];
          created_at?: string;
          dedupe_key?: never;
          id?: never;
          kafadar_score?: number | null;
          kafadar_votes?: number;
          kind?: Database["public"]["Enums"]["title_kind"];
          onboarding_rank?: number | null;
          original_title?: string | null;
          popularity?: number | null;
          poster_url?: string | null;
          rank_score?: number;
          release_year?: number | null;
          search_forms?: never;
          search_keys?: never;
          title?: string;
          tmdb_id?: number | null;
          tr_views?: number | null;
          wikidata_id?: string | null;
        };
        Relationships: [];
      };
      user_blocks: {
        Row: {
          blocked_id: string;
          blocker_id: string;
          created_at: string;
        };
        ComputedFields: never;
        Insert: {
          blocked_id: string;
          blocker_id?: string;
          created_at?: string;
        };
        Update: {
          blocked_id?: string;
          blocker_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey";
            columns: ["blocked_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey";
            columns: ["blocker_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      add_title: { Args: { p_release_year?: number; p_title: string }; Returns: number };
      answer_acquaintance: { Args: { p_club_id: string; p_known: string[] }; Returns: undefined };
      answer_similarity: { Args: { p_club_id: string; p_score: number }; Returns: undefined };
      cancel_join_request: { Args: { p_club_id: string }; Returns: undefined };
      cancel_session: { Args: { p_session_id: string }; Returns: undefined };
      claim_ad_reward: { Args: Record<PropertyKey, never>; Returns: number };
      complete_onboarding: { Args: Record<PropertyKey, never>; Returns: string };
      create_club: {
        Args: {
          p_description?: string;
          p_join_policy?: Database["public"]["Enums"]["club_join_policy"];
          p_name: string;
        };
        Returns: string;
      };
      delete_my_account: { Args: { p_password: string }; Returns: undefined };
      get_club: {
        Args: { p_club_id: string };
        Returns: Database["public"]["CompositeTypes"]["club_card"][];
        SetofOptions: {
          from: "*";
          to: "club_card";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      get_club_questions: { Args: { p_club_id: string }; Returns: Json };
      get_club_recommendations: {
        Args: { p_limit?: number };
        Returns: Database["public"]["CompositeTypes"]["club_card"][];
        SetofOptions: {
          from: "*";
          to: "club_card";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      get_join_requests: {
        Args: { p_club_id: string };
        Returns: {
          avatar_path: string;
          compatibility: number;
          created_at: string;
          display_name: string;
          note: string;
          request_id: string;
          user_id: string;
          username: string;
        }[];
      };
      get_my_clubs: {
        Args: Record<PropertyKey, never>;
        Returns: Database["public"]["CompositeTypes"]["club_card"][];
        SetofOptions: {
          from: "*";
          to: "club_card";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      get_session_watchers: {
        Args: { p_session_id: string };
        Returns: {
          user_id: string;
        }[];
      };
      get_shared_favorites: {
        Args: { p_limit?: number; p_user_id: string };
        Returns: {
          id: number;
          kind: Database["public"]["Enums"]["title_kind"];
          original_title: string;
          poster_url: string;
          release_year: number;
          title: string;
        }[];
      };
      get_similar_people: {
        Args: { p_limit?: number };
        Returns: {
          avatar_path: string;
          bio: string;
          compatibility: number;
          display_name: string;
          user_id: string;
          username: string;
        }[];
      };
      import_ratings: {
        Args: { p_items: Json; p_source: Database["public"]["Enums"]["rating_source"] };
        Returns: Json;
      };
      join_club: { Args: { p_club_id: string }; Returns: undefined };
      join_session: {
        Args: { p_session_id: string };
        Returns: {
          ends_at: string;
          room_name: string;
          server_url: string;
          token: string;
        }[];
      };
      leave_club: { Args: { p_club_id: string }; Returns: undefined };
      person_compatibility: { Args: { p_user_id: string }; Returns: number };
      rebuild_taste_space: { Args: Record<PropertyKey, never>; Returns: number };
      record_room_event: { Args: { p_authorization: string; p_body: string }; Returns: string };
      register_push_token: { Args: { p_platform: string; p_token: string }; Returns: undefined };
      request_to_join: { Args: { p_club_id: string; p_note?: string }; Returns: undefined };
      respond_join_request: {
        Args: { p_accept: boolean; p_request_id: string };
        Returns: undefined;
      };
      schedule_session: {
        Args: {
          p_club_id: string;
          p_duration_minutes?: number;
          p_starts_at: string;
          p_title_id?: number;
          p_topic?: string;
        };
        Returns: string;
      };
      search_titles: {
        Args: { p_limit?: number; p_query: string };
        Returns: {
          alt_titles: string[];
          created_at: string;
          dedupe_key: string;
          id: number;
          kafadar_score: number | null;
          kafadar_votes: number;
          kind: Database["public"]["Enums"]["title_kind"];
          onboarding_rank: number | null;
          original_title: string | null;
          popularity: number | null;
          poster_url: string | null;
          rank_score: number;
          release_year: number | null;
          search_forms: string[];
          search_keys: string[];
          title: string;
          tmdb_id: number | null;
          tr_views: number | null;
          wikidata_id: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "titles";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      send_feedback: {
        Args: {
          p_app_version?: string;
          p_body: string;
          p_category: Database["public"]["Enums"]["feedback_category"];
          p_platform?: string;
        };
        Returns: string;
      };
      send_question_reminders: { Args: Record<PropertyKey, never>; Returns: number };
      send_session_notifications: { Args: Record<PropertyKey, never>; Returns: number };
      set_avatar: { Args: { p_path?: string }; Returns: string };
      set_club_join_policy: {
        Args: { p_club_id: string; p_policy: Database["public"]["Enums"]["club_join_policy"] };
        Returns: undefined;
      };
      set_club_moderator: {
        Args: { p_club_id: string; p_moderator: boolean; p_user_id: string };
        Returns: undefined;
      };
      submit_age_verification: {
        Args: {
          p_assertion: string;
          p_method: Database["public"]["Enums"]["age_verification_method"];
        };
        Returns: string;
      };
      unregister_push_token: { Args: { p_token: string }; Returns: undefined };
    };
    Enums: {
      ad_reward_source: "admob" | "ad_mock";
      age_verification_method: "edevlet" | "edevlet_mock";
      club_join_policy: "open" | "approval";
      club_member_role: "member" | "moderator";
      club_status: "forming" | "active" | "archived";
      compat_snapshot_reason: "membership_event" | "session_start";
      feedback_category: "bug" | "idea" | "other";
      join_request_status: "pending" | "accepted" | "declined" | "cancelled";
      membership_event_type: "joined" | "left" | "rejoined" | "account_deleted";
      message_kind: "text" | "system";
      rating_source: "manual" | "letterboxd" | "netflix";
      report_reason: "harassment" | "hate_speech" | "spam" | "spoiler" | "inappropriate" | "other";
      report_status: "open" | "reviewing" | "resolved" | "dismissed";
      session_status: "scheduled" | "live" | "ended" | "cancelled";
      title_kind: "movie" | "series";
    };
    CompositeTypes: {
      club_card: {
        club_id: string | null;
        name: string | null;
        description: string | null;
        status: Database["public"]["Enums"]["club_status"] | null;
        created_by: string | null;
        created_at: string | null;
        member_count: number | null;
        is_member: boolean | null;
        compatibility: number | null;
        members: Json | null;
        join_policy: Database["public"]["Enums"]["club_join_policy"] | null;
        my_role: string | null;
        my_request: string | null;
        pending_requests: number | null;
      };
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      ad_reward_source: ["admob", "ad_mock"],
      age_verification_method: ["edevlet", "edevlet_mock"],
      club_join_policy: ["open", "approval"],
      club_member_role: ["member", "moderator"],
      club_status: ["forming", "active", "archived"],
      compat_snapshot_reason: ["membership_event", "session_start"],
      feedback_category: ["bug", "idea", "other"],
      join_request_status: ["pending", "accepted", "declined", "cancelled"],
      membership_event_type: ["joined", "left", "rejoined", "account_deleted"],
      message_kind: ["text", "system"],
      rating_source: ["manual", "letterboxd", "netflix"],
      report_reason: ["harassment", "hate_speech", "spam", "spoiler", "inappropriate", "other"],
      report_status: ["open", "reviewing", "resolved", "dismissed"],
      session_status: ["scheduled", "live", "ended", "cancelled"],
      title_kind: ["movie", "series"],
    },
  },
} as const;
