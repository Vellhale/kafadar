// Supabase CLI çıktısıyla aynı biçimde. Şema değişince yeniden üret:
//   npm run db:types        (bağlı bulut projesinden)
//   npm run db:types:local  (yerel `supabase start` veritabanından)

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "12"
  }
  public: {
    Tables: {
      chat_messages: {
        Row: {
          body: string
          club_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          kind: Database["public"]["Enums"]["message_kind"]
          sender_id: string | null
          session_id: string | null
        }
        Insert: {
          body: string
          club_id: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["message_kind"]
          sender_id?: string | null
          session_id?: string | null
        }
        Update: {
          body?: string
          club_id?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["message_kind"]
          sender_id?: string | null
          session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_session_same_club"
            columns: ["session_id", "club_id"]
            isOneToOne: false
            referencedRelation: "club_sessions"
            referencedColumns: ["id", "club_id"]
          },
        ]
      }
      club_members: {
        Row: {
          club_id: string
          joined_at: string
          left_at: string | null
          user_id: string
        }
        Insert: {
          club_id: string
          joined_at?: string
          left_at?: string | null
          user_id: string
        }
        Update: {
          club_id?: string
          joined_at?: string
          left_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "club_members_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "club_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      club_sessions: {
        Row: {
          club_id: string
          created_at: string
          duration_minutes: number
          ended_at: string | null
          id: string
          livekit_room: string | null
          starts_at: string
          status: Database["public"]["Enums"]["session_status"]
          title_id: number | null
        }
        Insert: {
          club_id: string
          created_at?: string
          duration_minutes?: number
          ended_at?: string | null
          id?: string
          livekit_room?: string | null
          starts_at: string
          status?: Database["public"]["Enums"]["session_status"]
          title_id?: number | null
        }
        Update: {
          club_id?: string
          created_at?: string
          duration_minutes?: number
          ended_at?: string | null
          id?: string
          livekit_room?: string | null
          starts_at?: string
          status?: Database["public"]["Enums"]["session_status"]
          title_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "club_sessions_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "club_sessions_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "titles"
            referencedColumns: ["id"]
          },
        ]
      }
      clubs: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          name: string
          similarity_score: number | null
          status: Database["public"]["Enums"]["club_status"]
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name: string
          similarity_score?: number | null
          status?: Database["public"]["Enums"]["club_status"]
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name?: string
          similarity_score?: number | null
          status?: Database["public"]["Enums"]["club_status"]
        }
        Relationships: []
      }
      profiles: {
        Row: {
          age_verification_method:
            | Database["public"]["Enums"]["age_verification_method"]
            | null
          age_verified_at: string | null
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string | null
          id: string
          onboarding_completed_at: string | null
          updated_at: string
          username: string | null
        }
        Insert: {
          age_verification_method?:
            | Database["public"]["Enums"]["age_verification_method"]
            | null
          age_verified_at?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          onboarding_completed_at?: string | null
          updated_at?: string
          username?: string | null
        }
        Update: {
          age_verification_method?:
            | Database["public"]["Enums"]["age_verification_method"]
            | null
          age_verified_at?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          onboarding_completed_at?: string | null
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      ratings: {
        Row: {
          created_at: string
          rating: number | null
          source: Database["public"]["Enums"]["rating_source"]
          title_id: number
          updated_at: string
          user_id: string
          watched_on: string | null
        }
        Insert: {
          created_at?: string
          rating?: number | null
          source?: Database["public"]["Enums"]["rating_source"]
          title_id: number
          updated_at?: string
          user_id: string
          watched_on?: string | null
        }
        Update: {
          created_at?: string
          rating?: number | null
          source?: Database["public"]["Enums"]["rating_source"]
          title_id?: number
          updated_at?: string
          user_id?: string
          watched_on?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ratings_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "titles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          club_id: string | null
          created_at: string
          details: string | null
          id: string
          message_id: string | null
          reason: Database["public"]["Enums"]["report_reason"]
          reported_user_id: string | null
          reporter_id: string
          status: Database["public"]["Enums"]["report_status"]
        }
        Insert: {
          club_id?: string | null
          created_at?: string
          details?: string | null
          id?: string
          message_id?: string | null
          reason: Database["public"]["Enums"]["report_reason"]
          reported_user_id?: string | null
          reporter_id?: string
          status?: Database["public"]["Enums"]["report_status"]
        }
        Update: {
          club_id?: string | null
          created_at?: string
          details?: string | null
          id?: string
          message_id?: string | null
          reason?: Database["public"]["Enums"]["report_reason"]
          reported_user_id?: string | null
          reporter_id?: string
          status?: Database["public"]["Enums"]["report_status"]
        }
        Relationships: [
          {
            foreignKeyName: "reports_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reported_user_id_fkey"
            columns: ["reported_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      taste_vectors: {
        Row: {
          computed_at: string
          embedding: string
          rated_count: number
          user_id: string
        }
        Insert: {
          computed_at?: string
          embedding: string
          rated_count: number
          user_id: string
        }
        Update: {
          computed_at?: string
          embedding?: string
          rated_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "taste_vectors_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      titles: {
        Row: {
          alt_titles: string[]
          created_at: string
          dedupe_key: string
          id: number
          kind: Database["public"]["Enums"]["title_kind"]
          onboarding_rank: number | null
          original_title: string | null
          poster_url: string | null
          release_year: number | null
          search_keys: string[]
          title: string
          tmdb_id: number | null
        }
        Insert: {
          alt_titles?: string[]
          created_at?: string
          dedupe_key?: never
          id?: never
          kind?: Database["public"]["Enums"]["title_kind"]
          onboarding_rank?: number | null
          original_title?: string | null
          poster_url?: string | null
          release_year?: number | null
          search_keys?: never
          title: string
          tmdb_id?: number | null
        }
        Update: {
          alt_titles?: string[]
          created_at?: string
          dedupe_key?: never
          id?: never
          kind?: Database["public"]["Enums"]["title_kind"]
          onboarding_rank?: number | null
          original_title?: string | null
          poster_url?: string | null
          release_year?: number | null
          search_keys?: never
          title?: string
          tmdb_id?: number | null
        }
        Relationships: []
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        Insert: {
          blocked_id: string
          blocker_id?: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      complete_onboarding: { Args: never; Returns: string }
      import_ratings: {
        Args: {
          p_items: Json
          p_source: Database["public"]["Enums"]["rating_source"]
        }
        Returns: Json
      }
      submit_age_verification: {
        Args: {
          p_assertion: string
          p_method: Database["public"]["Enums"]["age_verification_method"]
        }
        Returns: string
      }
    }
    Enums: {
      age_verification_method: "edevlet" | "edevlet_mock"
      club_status: "forming" | "active" | "archived"
      message_kind: "text" | "system"
      rating_source: "manual" | "letterboxd" | "netflix"
      report_reason:
        | "harassment"
        | "hate_speech"
        | "spam"
        | "spoiler"
        | "inappropriate"
        | "other"
      report_status: "open" | "reviewing" | "resolved" | "dismissed"
      session_status: "scheduled" | "live" | "ended" | "cancelled"
      title_kind: "movie" | "series"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<TableName extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][TableName]["Row"]

export type TablesInsert<TableName extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][TableName]["Insert"]

export type TablesUpdate<TableName extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][TableName]["Update"]

export type Enums<EnumName extends keyof DefaultSchema["Enums"]> =
  DefaultSchema["Enums"][EnumName]

export const Constants = {
  public: {
    Enums: {
      age_verification_method: ["edevlet", "edevlet_mock"],
      club_status: ["forming", "active", "archived"],
      message_kind: ["text", "system"],
      rating_source: ["manual", "letterboxd", "netflix"],
      report_reason: [
        "harassment",
        "hate_speech",
        "spam",
        "spoiler",
        "inappropriate",
        "other",
      ],
      report_status: ["open", "reviewing", "resolved", "dismissed"],
      session_status: ["scheduled", "live", "ended", "cancelled"],
      title_kind: ["movie", "series"],
    },
  },
} as const
