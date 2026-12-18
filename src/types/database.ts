export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      analytics_events: {
        Row: {
          created_at: string
          id: number
          name: string
          props: Json
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: never
          name: string
          props?: Json
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: never
          name?: string
          props?: Json
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "analytics_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_events: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: Json
          id: number
          reason: string | null
          target_id: string
          target_type: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: Json
          id?: never
          reason?: string | null
          target_id: string
          target_type: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: Json
          id?: never
          reason?: string | null
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          event_id: string
          id: string
          show_id: string
          spoiler_edition_id: string | null
          spoiler_episode: number
          spoiler_seconds: number | null
          status: Database["public"]["Enums"]["content_status"]
        }
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          event_id: string
          id?: string
          show_id: string
          spoiler_edition_id?: string | null
          spoiler_episode: number
          spoiler_seconds?: number | null
          status?: Database["public"]["Enums"]["content_status"]
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          event_id?: string
          id?: string
          show_id?: string
          spoiler_edition_id?: string | null
          spoiler_episode?: number
          spoiler_seconds?: number | null
          status?: Database["public"]["Enums"]["content_status"]
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "following_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "social_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "watch_with_me"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_spoiler_edition_id_fkey"
            columns: ["spoiler_edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          author_id: string | null
          body: string | null
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          episode_id: string
          id: string
          parent_id: string | null
          scene_seconds: number | null
          show_id: string
          spoiler_edition_id: string | null
          spoiler_episode: number
          spoiler_seconds: number | null
          status: Database["public"]["Enums"]["content_status"]
        }
        Insert: {
          author_id?: string | null
          body?: string | null
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          episode_id: string
          id?: string
          parent_id?: string | null
          scene_seconds?: number | null
          show_id: string
          spoiler_edition_id?: string | null
          spoiler_episode: number
          spoiler_seconds?: number | null
          status?: Database["public"]["Enums"]["content_status"]
        }
        Update: {
          author_id?: string | null
          body?: string | null
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          episode_id?: string
          id?: string
          parent_id?: string | null
          scene_seconds?: number | null
          show_id?: string
          spoiler_edition_id?: string | null
          spoiler_episode?: number
          spoiler_seconds?: number | null
          status?: Database["public"]["Enums"]["content_status"]
        }
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_spoiler_edition_id_fkey"
            columns: ["spoiler_edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_pages: {
        Row: {
          accent_color: string
          bio: string
          id: string | null
          show_id: string
          spoiler_edition_id: string | null
          spoiler_episode: number
          spoiler_seconds: number | null
          status: Database["public"]["Enums"]["content_status"]
          tagline: string
          updated_at: string
          user_id: string
        }
        Insert: {
          accent_color: string
          bio: string
          id?: string | null
          show_id: string
          spoiler_edition_id?: string | null
          spoiler_episode?: number
          spoiler_seconds?: number | null
          status?: Database["public"]["Enums"]["content_status"]
          tagline: string
          updated_at?: string
          user_id: string
        }
        Update: {
          accent_color?: string
          bio?: string
          id?: string | null
          show_id?: string
          spoiler_edition_id?: string | null
          spoiler_episode?: number
          spoiler_seconds?: number | null
          status?: Database["public"]["Enums"]["content_status"]
          tagline?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_pages_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_pages_spoiler_edition_id_fkey"
            columns: ["spoiler_edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_pages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      editions: {
        Row: {
          id: string
          is_default: boolean
          name: string
          show_id: string
          source: string
        }
        Insert: {
          id?: string
          is_default?: boolean
          name: string
          show_id: string
          source: string
        }
        Update: {
          id?: string
          is_default?: boolean
          name?: string
          show_id?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "editions_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "shows"
            referencedColumns: ["id"]
          },
        ]
      }
      episodes: {
        Row: {
          air_date: string | null
          display_code: string
          episode_order: number
          id: string
          runtime_seconds: number | null
          season_id: string | null
          show_id: string
          source: string
          title: string | null
        }
        Insert: {
          air_date?: string | null
          display_code: string
          episode_order: number
          id?: string
          runtime_seconds?: number | null
          season_id?: string | null
          show_id: string
          source: string
          title?: string | null
        }
        Update: {
          air_date?: string | null
          display_code?: string
          episode_order?: number
          id?: string
          runtime_seconds?: number | null
          season_id?: string | null
          show_id?: string
          source?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "episodes_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "episodes_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "shows"
            referencedColumns: ["id"]
          },
        ]
      }
      event_reminders: {
        Row: {
          event_id: string
          minutes_before: number
          sent_at: string | null
          sent_for_starts_at: string | null
          user_id: string
        }
        Insert: {
          event_id: string
          minutes_before?: number
          sent_at?: string | null
          sent_for_starts_at?: string | null
          user_id?: string
        }
        Update: {
          event_id?: string
          minutes_before?: number
          sent_at?: string | null
          sent_for_starts_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_reminders_event_id_user_id_fkey"
            columns: ["event_id", "user_id"]
            isOneToOne: false
            referencedRelation: "rsvps"
            referencedColumns: ["event_id", "user_id"]
          },
        ]
      }
      events: {
        Row: {
          author_id: string | null
          capacity: number | null
          chat_paused: boolean
          created_at: string
          description: string
          episode_id: string
          event_status: string
          host_id: string | null
          host_time_zone: string
          id: string
          invite_token: string
          room_edition_id: string | null
          room_episode: number
          room_seconds: number
          show_id: string
          spoiler_edition_id: string | null
          spoiler_episode: number
          spoiler_mode: string
          spoiler_seconds: number | null
          starts_at: string
          status: Database["public"]["Enums"]["content_status"]
          title: string
          visibility: string
        }
        Insert: {
          author_id?: string | null
          capacity?: number | null
          chat_paused?: boolean
          created_at?: string
          description?: string
          episode_id: string
          event_status?: string
          host_id?: string | null
          host_time_zone: string
          id?: string
          invite_token?: string
          room_edition_id?: string | null
          room_episode: number
          room_seconds?: number
          show_id: string
          spoiler_edition_id?: string | null
          spoiler_episode: number
          spoiler_mode?: string
          spoiler_seconds?: number | null
          starts_at: string
          status?: Database["public"]["Enums"]["content_status"]
          title: string
          visibility: string
        }
        Update: {
          author_id?: string | null
          capacity?: number | null
          chat_paused?: boolean
          created_at?: string
          description?: string
          episode_id?: string
          event_status?: string
          host_id?: string | null
          host_time_zone?: string
          id?: string
          invite_token?: string
          room_edition_id?: string | null
          room_episode?: number
          room_seconds?: number
          show_id?: string
          spoiler_edition_id?: string | null
          spoiler_episode?: number
          spoiler_mode?: string
          spoiler_seconds?: number | null
          starts_at?: string
          status?: Database["public"]["Enums"]["content_status"]
          title?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_room_edition_id_fkey"
            columns: ["room_edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_spoiler_edition_id_fkey"
            columns: ["spoiler_edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
        ]
      }
      favourite_shows: {
        Row: {
          created_at: string
          show_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          show_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          show_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favourite_shows_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favourite_shows_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          followee_id: string
          follower_id: string
          status: string
        }
        Insert: {
          created_at?: string
          followee_id: string
          follower_id: string
          status: string
        }
        Update: {
          created_at?: string
          followee_id?: string
          follower_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_followee_id_fkey"
            columns: ["followee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_appeals: {
        Row: {
          author_id: string
          created_at: string
          id: string
          note: string
          resolution_note: string | null
          status: string
          target_id: string
          target_type: string
        }
        Insert: {
          author_id?: string
          created_at?: string
          id?: string
          note: string
          resolution_note?: string | null
          status?: string
          target_id: string
          target_type: string
        }
        Update: {
          author_id?: string
          created_at?: string
          id?: string
          note?: string
          resolution_note?: string | null
          status?: string
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "moderation_appeals_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_appeals_target_type_fkey"
            columns: ["target_type"]
            isOneToOne: false
            referencedRelation: "moderation_targets"
            referencedColumns: ["target_type"]
          },
        ]
      }
      moderation_targets: {
        Row: {
          author_column: unknown
          has_boundary: boolean
          table_name: unknown
          target_type: string
        }
        Insert: {
          author_column?: unknown
          has_boundary?: boolean
          table_name: unknown
          target_type: string
        }
        Update: {
          author_column?: unknown
          has_boundary?: boolean
          table_name?: unknown
          target_type?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          actor_id: string | null
          created_at: string
          id: string
          kind: string
          read_at: string | null
          show_id: string
          spoiler_edition_id: string | null
          spoiler_episode: number
          spoiler_seconds: number | null
          status: Database["public"]["Enums"]["content_status"]
          target_id: string
          user_id: string
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: string
          kind: string
          read_at?: string | null
          show_id: string
          spoiler_edition_id?: string | null
          spoiler_episode: number
          spoiler_seconds?: number | null
          status?: Database["public"]["Enums"]["content_status"]
          target_id: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          read_at?: string | null
          show_id?: string
          spoiler_edition_id?: string | null
          spoiler_episode?: number
          spoiler_seconds?: number | null
          status?: Database["public"]["Enums"]["content_status"]
          target_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_spoiler_edition_id_fkey"
            columns: ["spoiler_edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      poll_options: {
        Row: {
          author_id: string | null
          id: string
          label: string
          poll_id: string
          position: number
          show_id: string
          spoiler_edition_id: string | null
          spoiler_episode: number
          spoiler_seconds: number | null
          status: Database["public"]["Enums"]["content_status"]
        }
        Insert: {
          author_id?: string | null
          id?: string
          label: string
          poll_id: string
          position: number
          show_id: string
          spoiler_edition_id?: string | null
          spoiler_episode: number
          spoiler_seconds?: number | null
          status?: Database["public"]["Enums"]["content_status"]
        }
        Update: {
          author_id?: string | null
          id?: string
          label?: string
          poll_id?: string
          position?: number
          show_id?: string
          spoiler_edition_id?: string | null
          spoiler_episode?: number
          spoiler_seconds?: number | null
          status?: Database["public"]["Enums"]["content_status"]
        }
        Relationships: [
          {
            foreignKeyName: "poll_options_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "poll_options_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "poll_options_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "poll_options_spoiler_edition_id_fkey"
            columns: ["spoiler_edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
        ]
      }
      poll_votes: {
        Row: {
          created_at: string
          option_id: string
          poll_id: string
          show_id: string
          user_id: string
          voter_edition_id: string | null
          voter_episode: number
          voter_seconds: number | null
        }
        Insert: {
          created_at?: string
          option_id: string
          poll_id: string
          show_id: string
          user_id: string
          voter_edition_id?: string | null
          voter_episode: number
          voter_seconds?: number | null
        }
        Update: {
          created_at?: string
          option_id?: string
          poll_id?: string
          show_id?: string
          user_id?: string
          voter_edition_id?: string | null
          voter_episode?: number
          voter_seconds?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "poll_votes_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "poll_votes_poll_id_option_id_fkey"
            columns: ["poll_id", "option_id"]
            isOneToOne: false
            referencedRelation: "poll_options"
            referencedColumns: ["poll_id", "id"]
          },
          {
            foreignKeyName: "poll_votes_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "poll_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "poll_votes_voter_edition_id_fkey"
            columns: ["voter_edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
        ]
      }
      polls: {
        Row: {
          author_id: string | null
          closed_at: string | null
          created_at: string
          episode_id: string | null
          event_id: string | null
          id: string
          show_id: string
          spoiler_edition_id: string | null
          spoiler_episode: number
          spoiler_seconds: number | null
          status: Database["public"]["Enums"]["content_status"]
          title: string
        }
        Insert: {
          author_id?: string | null
          closed_at?: string | null
          created_at?: string
          episode_id?: string | null
          event_id?: string | null
          id?: string
          show_id: string
          spoiler_edition_id?: string | null
          spoiler_episode: number
          spoiler_seconds?: number | null
          status?: Database["public"]["Enums"]["content_status"]
          title: string
        }
        Update: {
          author_id?: string | null
          closed_at?: string | null
          created_at?: string
          episode_id?: string | null
          event_id?: string | null
          id?: string
          show_id?: string
          spoiler_edition_id?: string | null
          spoiler_episode?: number
          spoiler_seconds?: number | null
          status?: Database["public"]["Enums"]["content_status"]
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "polls_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polls_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polls_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polls_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "following_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polls_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "social_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polls_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "watch_with_me"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polls_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polls_spoiler_edition_id_fkey"
            columns: ["spoiler_edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          age_confirmed_at: string | null
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string | null
          id: string
          is_private: boolean
          minor_until: string | null
          onboarded_at: string | null
          role: Database["public"]["Enums"]["app_role"]
          suspended_until: string | null
          updated_at: string
          username: string
        }
        Insert: {
          age_confirmed_at?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          is_private?: boolean
          minor_until?: string | null
          onboarded_at?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          suspended_until?: string | null
          updated_at?: string
          username: string
        }
        Update: {
          age_confirmed_at?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          is_private?: boolean
          minor_until?: string | null
          onboarded_at?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          suspended_until?: string | null
          updated_at?: string
          username?: string
        }
        Relationships: []
      }
      report_hides: {
        Row: {
          target_id: string
          target_type: string
          viewer_id: string
        }
        Insert: {
          target_id: string
          target_type: string
          viewer_id: string
        }
        Update: {
          target_id?: string
          target_type?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_hides_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          id: string
          kind: string
          note: string | null
          reporter_id: string
          resolution_note: string | null
          status: string
          target_id: string
          target_type: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind: string
          note?: string | null
          reporter_id?: string
          resolution_note?: string | null
          status?: string
          target_id: string
          target_type: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          note?: string | null
          reporter_id?: string
          resolution_note?: string | null
          status?: string
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_target_type_fkey"
            columns: ["target_type"]
            isOneToOne: false
            referencedRelation: "moderation_targets"
            referencedColumns: ["target_type"]
          },
        ]
      }
      room_participants: {
        Row: {
          accepted_edition_id: string | null
          accepted_episode: number
          accepted_seconds: number
          banned: boolean
          event_id: string
          joined_at: string
          left_at: string | null
          muted_until: string | null
          position_accepted: boolean
          removed: boolean
          role: string
          user_id: string
        }
        Insert: {
          accepted_edition_id?: string | null
          accepted_episode: number
          accepted_seconds: number
          banned?: boolean
          event_id: string
          joined_at?: string
          left_at?: string | null
          muted_until?: string | null
          position_accepted?: boolean
          removed?: boolean
          role?: string
          user_id: string
        }
        Update: {
          accepted_edition_id?: string | null
          accepted_episode?: number
          accepted_seconds?: number
          banned?: boolean
          event_id?: string
          joined_at?: string
          left_at?: string | null
          muted_until?: string | null
          position_accepted?: boolean
          removed?: boolean
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_participants_accepted_edition_id_fkey"
            columns: ["accepted_edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_participants_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_participants_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "following_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_participants_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "social_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_participants_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "watch_with_me"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rsvps: {
        Row: {
          created_at: string
          event_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          event_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rsvps_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rsvps_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "following_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rsvps_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "social_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rsvps_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "watch_with_me"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rsvps_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      seasons: {
        Row: {
          id: string
          season_number: number
          show_id: string
          source: string
          title: string | null
        }
        Insert: {
          id?: string
          season_number: number
          show_id: string
          source: string
          title?: string | null
        }
        Update: {
          id?: string
          season_number?: number
          show_id?: string
          source?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "seasons_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "shows"
            referencedColumns: ["id"]
          },
        ]
      }
      shows: {
        Row: {
          created_at: string
          description: string | null
          id: string
          kind: Database["public"]["Enums"]["title_kind"]
          slug: string
          source: string
          title: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["title_kind"]
          slug: string
          source: string
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["title_kind"]
          slug?: string
          source?: string
          title?: string
        }
        Relationships: []
      }
      spoiler_terms: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          safe_from_order: number
          show_id: string
          term: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          safe_from_order: number
          show_id: string
          term: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          safe_from_order?: number
          show_id?: string
          term?: string
        }
        Relationships: [
          {
            foreignKeyName: "spoiler_terms_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spoiler_terms_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "shows"
            referencedColumns: ["id"]
          },
        ]
      }
      viewer_progress: {
        Row: {
          edition_id: string | null
          episode_completed: boolean
          episode_order: number
          position_seconds: number
          show_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          edition_id?: string | null
          episode_completed?: boolean
          episode_order?: number
          position_seconds?: number
          show_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          edition_id?: string | null
          episode_completed?: boolean
          episode_order?: number
          position_seconds?: number
          show_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "viewer_progress_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viewer_progress_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viewer_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      following_events: {
        Row: {
          host_id: string | null
          id: string | null
          starts_at: string | null
          title: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      social_events: {
        Row: {
          host_id: string | null
          id: string | null
          starts_at: string | null
          title: string | null
        }
        Insert: {
          host_id?: string | null
          id?: string | null
          starts_at?: string | null
          title?: string | null
        }
        Update: {
          host_id?: string | null
          id?: string | null
          starts_at?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      watch_with_me: {
        Row: {
          display_code: string | null
          id: string | null
          show_title: string | null
          starts_at: string | null
          title: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      accept_room_position: {
        Args: {
          p_edition: string
          p_episode: number
          p_event: string
          p_seconds: number
        }
        Returns: undefined
      }
      appeal_content: {
        Args: { p_id: string; p_note: string; p_type: string }
        Returns: undefined
      }
      boundary_later: {
        Args: { a_ep: number; a_sec: number; b_ep: number; b_sec: number }
        Returns: Record<string, unknown>
      }
      catalog_approve_creator: {
        Args: { p_actor: string; p_user: string }
        Returns: undefined
      }
      catalog_write: {
        Args: { p_actor: string; p_record: Json }
        Returns: string
      }
      citext: {
        Args: { "": boolean } | { "": string } | { "": unknown }
        Returns: string
      }
      citext_hash: {
        Args: { "": string }
        Returns: number
      }
      citextin: {
        Args: { "": unknown }
        Returns: string
      }
      citextout: {
        Args: { "": string }
        Returns: unknown
      }
      citextrecv: {
        Args: { "": unknown }
        Returns: string
      }
      citextsend: {
        Args: { "": string }
        Returns: string
      }
      close_poll: {
        Args: { p_poll: string }
        Returns: undefined
      }
      create_poll: {
        Args: {
          p_episode: string
          p_event: string
          p_options: Json
          p_title: string
        }
        Returns: string
      }
      current_app_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["app_role"]
      }
      enqueue_event_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      event_by_invite: {
        Args: { p_token: string }
        Returns: {
          author_id: string | null
          capacity: number | null
          chat_paused: boolean
          created_at: string
          description: string
          episode_id: string
          event_status: string
          host_id: string | null
          host_time_zone: string
          id: string
          invite_token: string
          room_edition_id: string | null
          room_episode: number
          room_seconds: number
          show_id: string
          spoiler_edition_id: string | null
          spoiler_episode: number
          spoiler_mode: string
          spoiler_seconds: number | null
          starts_at: string
          status: Database["public"]["Enums"]["content_status"]
          title: string
          visibility: string
        }[]
      }
      event_hidden_for_viewer: {
        Args: { p_event: string }
        Returns: boolean
      }
      event_member: {
        Args: { p_event: string }
        Returns: boolean
      }
      hidden_for_viewer: {
        Args: { target_id: string; target_type: string }
        Returns: boolean
      }
      host_event_token: {
        Args: { p_event: string }
        Returns: string
      }
      is_blocked_between: {
        Args: { a: string; b: string }
        Returns: boolean
      }
      is_following: {
        Args: { target: string; viewer: string }
        Returns: boolean
      }
      is_minor: {
        Args: { p_user: string }
        Returns: boolean
      }
      is_moderator: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_suspended: {
        Args: { uid: string }
        Returns: boolean
      }
      join_room: {
        Args: { p_event: string }
        Returns: undefined
      }
      leave_room: {
        Args: { p_event: string }
        Returns: undefined
      }
      moderate_content: {
        Args: {
          p_action: string
          p_edition?: string
          p_episode?: number
          p_id: string
          p_note: string
          p_seconds?: number
          p_type: string
          p_until?: string
        }
        Returns: undefined
      }
      moderation_preview: {
        Args: { p_id: string; p_type: string }
        Returns: Json
      }
      moderation_target_info: {
        Args: { p_type: string }
        Returns: {
          author_column: unknown
          has_boundary: boolean
          table_name: unknown
          target_type: string
        }[]
      }
      poll_readable: {
        Args: { p_id: string }
        Returns: boolean
      }
      poll_results: {
        Args: { poll_id: string }
        Returns: {
          option_id: string
          votes: number
        }[]
      }
      poll_scope_access: {
        Args: { p_event: string }
        Returns: boolean
      }
      profile_activity_visible: {
        Args: { p_user: string }
        Returns: boolean
      }
      profile_favourite_shows: {
        Args: { p_user: string }
        Returns: {
          show_id: string
          slug: string
          title: string
        }[]
      }
      register_moderation_target: {
        Args: { p_author?: unknown; p_table: unknown; p_type: string }
        Returns: undefined
      }
      room_accepted: {
        Args: {
          p_edition: string
          p_episode: number
          p_event: string
          p_seconds: number
        }
        Returns: boolean
      }
      room_access: {
        Args: { p_event: string }
        Returns: boolean
      }
      room_host_action: {
        Args: {
          p_action: string
          p_edition?: string
          p_episode?: number
          p_event: string
          p_seconds?: number
          p_user?: string
        }
        Returns: undefined
      }
      room_presence_access: {
        Args: { p_topic: string }
        Returns: boolean
      }
      room_presence_ids: {
        Args: { p_event: string }
        Returns: {
          user_id: string
        }[]
      }
      rsvp_event: {
        Args: { p_event: string; p_token?: string }
        Returns: undefined
      }
      scenelock_can_view: {
        Args: {
          p_edition_id: string
          p_show_id: string
          p_spoiler_episode: number
          p_spoiler_seconds: number
          p_viewer: string
        }
        Returns: boolean
      }
      scenelock_visible: {
        Args: {
          p_edition_id: string
          p_show_id: string
          p_spoiler_episode: number
          p_spoiler_seconds: number
        }
        Returns: boolean
      }
      screened_queue: {
        Args: { p_after?: string; p_id?: string; p_type?: string }
        Returns: Json
      }
      search_episode_titles: {
        Args: { p_limit?: number; p_query: string }
        Returns: {
          display_code: string
          episode_id: string
          episode_order: number
          show_id: string
          title: string
        }[]
      }
      visible_episode_titles: {
        Args: { p_show_id: string }
        Returns: {
          episode_id: string
          episode_order: number
          title: string
        }[]
      }
      vote_poll: {
        Args: { p_option: string; p_poll: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "user" | "creator" | "moderator" | "admin"
      content_status: "pending" | "published" | "quarantined" | "removed"
      title_kind: "series" | "movie"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: ["user", "creator", "moderator", "admin"],
      content_status: ["pending", "published", "quarantined", "removed"],
      title_kind: ["series", "movie"],
    },
  },
} as const

