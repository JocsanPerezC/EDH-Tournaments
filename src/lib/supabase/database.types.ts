export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.17';
  };
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      admin_audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          actor_label: string;
          created_at: string;
          details: NonNullable<Json>;
          id: number;
          target_id: string | null;
          target_label: string;
          target_type: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          actor_label?: string;
          created_at?: string;
          details?: NonNullable<Json>;
          id?: never;
          target_id?: string | null;
          target_label?: string;
          target_type: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          actor_label?: string;
          created_at?: string;
          details?: NonNullable<Json>;
          id?: never;
          target_id?: string | null;
          target_label?: string;
          target_type?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'admin_audit_log_actor_id_fkey';
            columns: ['actor_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      app_errors: {
        Row: {
          browser: string;
          fingerprint: string;
          first_seen_at: string;
          id: number;
          kind: string;
          last_profile_id: string | null;
          last_seen_at: string;
          message: string;
          occurrences: number;
          resolved_at: string | null;
          route: string;
          stack: string;
          version: string;
        };
        ComputedFields: never;
        Insert: {
          browser?: string;
          fingerprint: string;
          first_seen_at?: string;
          id?: never;
          kind: string;
          last_profile_id?: string | null;
          last_seen_at?: string;
          message: string;
          occurrences?: number;
          resolved_at?: string | null;
          route?: string;
          stack?: string;
          version?: string;
        };
        Update: {
          browser?: string;
          fingerprint?: string;
          first_seen_at?: string;
          id?: never;
          kind?: string;
          last_profile_id?: string | null;
          last_seen_at?: string;
          message?: string;
          occurrences?: number;
          resolved_at?: string | null;
          route?: string;
          stack?: string;
          version?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'app_errors_last_profile_id_fkey';
            columns: ['last_profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      decks: {
        Row: {
          color_identity: string;
          commander_image: string | null;
          commander_name: string | null;
          created_at: string;
          id: string;
          name: string;
          profile_id: string;
          url: string | null;
        };
        ComputedFields: never;
        Insert: {
          color_identity?: string;
          commander_image?: string | null;
          commander_name?: string | null;
          created_at?: string;
          id?: string;
          name: string;
          profile_id: string;
          url?: string | null;
        };
        Update: {
          color_identity?: string;
          commander_image?: string | null;
          commander_name?: string | null;
          created_at?: string;
          id?: string;
          name?: string;
          profile_id?: string;
          url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'decks_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      event_exceptions: {
        Row: {
          event_date: string;
          event_id: string;
          players: number;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          event_date: string;
          event_id: string;
          players?: number;
          status: string;
        };
        Update: {
          event_date?: string;
          event_id?: string;
          players?: number;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'event_exceptions_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
        ];
      };
      events: {
        Row: {
          companion_url: string;
          ends_on: string | null;
          format: string;
          frequency: string;
          hidden_visibility: string | null;
          id: string;
          image_path: string | null;
          information: string;
          language: string;
          max_bracket: number | null;
          max_players: number;
          max_tables: number;
          name: string;
          naming: string;
          owner_id: string;
          planned_rounds: number;
          price: string;
          rule_tags: string[];
          start_time: string;
          starts_on: string;
          status: string;
          target: number | null;
          tie_breakers: string[];
          time_zone: string;
          tracks_first_blood: boolean;
          tracks_kills: boolean;
          tracks_win_method: boolean;
          venue_id: string;
          visibility: string;
          weekdays: number[];
          win_methods: string[];
        };
        ComputedFields: never;
        Insert: {
          companion_url?: string;
          ends_on?: string | null;
          format: string;
          frequency: string;
          hidden_visibility?: string | null;
          id?: string;
          image_path?: string | null;
          information: string;
          language?: string;
          max_bracket?: number | null;
          max_players: number;
          max_tables: number;
          name: string;
          naming?: string;
          owner_id: string;
          planned_rounds: number;
          price: string;
          rule_tags: string[];
          start_time: string;
          starts_on: string;
          status: string;
          target?: number | null;
          tie_breakers?: string[];
          time_zone: string;
          tracks_first_blood: boolean;
          tracks_kills: boolean;
          tracks_win_method: boolean;
          venue_id: string;
          visibility: string;
          weekdays: number[];
          win_methods: string[];
        };
        Update: {
          companion_url?: string;
          ends_on?: string | null;
          format?: string;
          frequency?: string;
          hidden_visibility?: string | null;
          id?: string;
          image_path?: string | null;
          information?: string;
          language?: string;
          max_bracket?: number | null;
          max_players?: number;
          max_tables?: number;
          name?: string;
          naming?: string;
          owner_id?: string;
          planned_rounds?: number;
          price?: string;
          rule_tags?: string[];
          start_time?: string;
          starts_on?: string;
          status?: string;
          target?: number | null;
          tie_breakers?: string[];
          time_zone?: string;
          tracks_first_blood?: boolean;
          tracks_kills?: boolean;
          tracks_win_method?: boolean;
          venue_id?: string;
          visibility?: string;
          weekdays?: number[];
          win_methods?: string[];
        };
        Relationships: [
          {
            foreignKeyName: 'events_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'events_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      failed_login_attempts: {
        Row: {
          account_id: string | null;
          attempted_at: string;
          browser: string;
          city: string;
          country: string;
          device_type: string;
          email_hash: string;
          email_masked: string;
          id: number;
          ip_address: string | null;
          operating_system: string;
        };
        ComputedFields: never;
        Insert: {
          account_id?: string | null;
          attempted_at?: string;
          browser: string;
          city: string;
          country: string;
          device_type: string;
          email_hash: string;
          email_masked: string;
          id?: never;
          ip_address?: string | null;
          operating_system: string;
        };
        Update: {
          account_id?: string | null;
          attempted_at?: string;
          browser?: string;
          city?: string;
          country?: string;
          device_type?: string;
          email_hash?: string;
          email_masked?: string;
          id?: never;
          ip_address?: string | null;
          operating_system?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'failed_login_attempts_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      feedback: {
        Row: {
          created_at: string;
          email: string | null;
          id: number;
          kind: string;
          message: string;
          name: string | null;
          profile_id: string | null;
          resolved_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email?: string | null;
          id?: never;
          kind: string;
          message: string;
          name?: string | null;
          profile_id?: string | null;
          resolved_at?: string | null;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          id?: never;
          kind?: string;
          message?: string;
          name?: string | null;
          profile_id?: string | null;
          resolved_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'feedback_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      friendships: {
        Row: {
          created_at: string;
          receiver_id: string;
          requester_id: string;
          responded_at: string | null;
          status: string;
          withdrawn: boolean;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          receiver_id: string;
          requester_id: string;
          responded_at?: string | null;
          status?: string;
          withdrawn?: boolean;
        };
        Update: {
          created_at?: string;
          receiver_id?: string;
          requester_id?: string;
          responded_at?: string | null;
          status?: string;
          withdrawn?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'friendships_receiver_id_fkey';
            columns: ['receiver_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'friendships_requester_id_fkey';
            columns: ['requester_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      login_accesses: {
        Row: {
          accessed_at: string;
          account_id: string;
          browser: string;
          city: string;
          country: string;
          device_type: string;
          id: number;
          ip_address: unknown;
          operating_system: string;
        };
        ComputedFields: never;
        Insert: {
          accessed_at?: string;
          account_id: string;
          browser?: string;
          city?: string;
          country?: string;
          device_type?: string;
          id?: never;
          ip_address?: unknown;
          operating_system?: string;
        };
        Update: {
          accessed_at?: string;
          account_id?: string;
          browser?: string;
          city?: string;
          country?: string;
          device_type?: string;
          id?: never;
          ip_address?: unknown;
          operating_system?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'login_accesses_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      players: {
        Row: {
          avatar_url: string | null;
          deck_colors: string;
          deck_commander: string | null;
          deck_commander_image: string | null;
          deck_id: string | null;
          deck_name: string | null;
          deck_url: string | null;
          id: string;
          is_active: boolean;
          name: string;
          normalized_name: string | null;
          pair_id: string | null;
          profile_id: string | null;
          tie_breaker: number;
          tournament_id: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          deck_colors?: string;
          deck_commander?: string | null;
          deck_commander_image?: string | null;
          deck_id?: string | null;
          deck_name?: string | null;
          deck_url?: string | null;
          id?: string;
          is_active?: boolean;
          name: string;
          normalized_name?: never;
          pair_id?: string | null;
          profile_id?: string | null;
          tie_breaker?: number;
          tournament_id: string;
        };
        Update: {
          avatar_url?: string | null;
          deck_colors?: string;
          deck_commander?: string | null;
          deck_commander_image?: string | null;
          deck_id?: string | null;
          deck_name?: string | null;
          deck_url?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          normalized_name?: never;
          pair_id?: string | null;
          profile_id?: string | null;
          tie_breaker?: number;
          tournament_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'players_deck_id_fkey';
            columns: ['deck_id'];
            isOneToOne: false;
            referencedRelation: 'decks';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'players_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'players_tournament_id_fkey';
            columns: ['tournament_id'];
            isOneToOne: false;
            referencedRelation: 'published_tournament_snapshot';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'players_tournament_id_fkey';
            columns: ['tournament_id'];
            isOneToOne: false;
            referencedRelation: 'tournaments';
            referencedColumns: ['id'];
          },
        ];
      };
      pod_players: {
        Row: {
          player_id: string;
          pod_id: string;
        };
        ComputedFields: never;
        Insert: {
          player_id: string;
          pod_id: string;
        };
        Update: {
          player_id?: string;
          pod_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'pod_players_player_id_fkey';
            columns: ['player_id'];
            isOneToOne: false;
            referencedRelation: 'players';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pod_players_pod_id_fkey';
            columns: ['pod_id'];
            isOneToOne: false;
            referencedRelation: 'pods';
            referencedColumns: ['id'];
          },
        ];
      };
      pod_reports: {
        Row: {
          corrected: boolean;
          finished_at: string;
          pod_id: string;
          reported_at: string;
          reporter_id: string | null;
          results: NonNullable<Json>;
          status: string;
          summary: Json | null;
        };
        ComputedFields: never;
        Insert: {
          corrected?: boolean;
          finished_at: string;
          pod_id: string;
          reported_at?: string;
          reporter_id?: string | null;
          results: NonNullable<Json>;
          status?: string;
          summary?: Json | null;
        };
        Update: {
          corrected?: boolean;
          finished_at?: string;
          pod_id?: string;
          reported_at?: string;
          reporter_id?: string | null;
          results?: NonNullable<Json>;
          status?: string;
          summary?: Json | null;
        };
        Relationships: [
          {
            foreignKeyName: 'pod_reports_pod_id_fkey';
            columns: ['pod_id'];
            isOneToOne: true;
            referencedRelation: 'pods';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pod_reports_reporter_id_fkey';
            columns: ['reporter_id'];
            isOneToOne: false;
            referencedRelation: 'players';
            referencedColumns: ['id'];
          },
        ];
      };
      pod_results: {
        Row: {
          first_blood: boolean;
          is_dead: boolean;
          kills: number;
          outcome: Database['public']['Enums']['pod_result_outcome'] | null;
          player_id: string;
          pod_id: string;
          points: number;
          position: number | null;
          win_method: string | null;
        };
        ComputedFields: never;
        Insert: {
          first_blood?: boolean;
          is_dead?: boolean;
          kills?: number;
          outcome?: Database['public']['Enums']['pod_result_outcome'] | null;
          player_id: string;
          pod_id: string;
          points?: number;
          position?: number | null;
          win_method?: string | null;
        };
        Update: {
          first_blood?: boolean;
          is_dead?: boolean;
          kills?: number;
          outcome?: Database['public']['Enums']['pod_result_outcome'] | null;
          player_id?: string;
          pod_id?: string;
          points?: number;
          position?: number | null;
          win_method?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'pod_results_player_id_fkey';
            columns: ['player_id'];
            isOneToOne: false;
            referencedRelation: 'players';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pod_results_pod_id_fkey';
            columns: ['pod_id'];
            isOneToOne: false;
            referencedRelation: 'pods';
            referencedColumns: ['id'];
          },
        ];
      };
      pods: {
        Row: {
          finished_at: string | null;
          id: string;
          notes: string | null;
          number: number;
          result_type: Database['public']['Enums']['result_type'] | null;
          round_id: string;
        };
        ComputedFields: never;
        Insert: {
          finished_at?: string | null;
          id?: string;
          notes?: string | null;
          number: number;
          result_type?: Database['public']['Enums']['result_type'] | null;
          round_id: string;
        };
        Update: {
          finished_at?: string | null;
          id?: string;
          notes?: string | null;
          number?: number;
          result_type?: Database['public']['Enums']['result_type'] | null;
          round_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'pods_round_id_fkey';
            columns: ['round_id'];
            isOneToOne: false;
            referencedRelation: 'rounds';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          auth_provider: string;
          avatar_url: string | null;
          created_at: string;
          display_name: string | null;
          id: string;
          legal_consent_required: boolean;
          nickname: string;
          privacy_accepted_at: string | null;
          privacy_version: string | null;
          profile_visibility: string;
          role: Database['public']['Enums']['app_role'];
          role_locked: boolean;
          suspended_at: string | null;
          suspended_reason: string | null;
          terms_accepted_at: string | null;
          terms_version: string | null;
        };
        ComputedFields: never;
        Insert: {
          auth_provider?: string;
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string | null;
          id: string;
          legal_consent_required?: boolean;
          nickname: string;
          privacy_accepted_at?: string | null;
          privacy_version?: string | null;
          profile_visibility?: string;
          role?: Database['public']['Enums']['app_role'];
          role_locked?: boolean;
          suspended_at?: string | null;
          suspended_reason?: string | null;
          terms_accepted_at?: string | null;
          terms_version?: string | null;
        };
        Update: {
          auth_provider?: string;
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string | null;
          id?: string;
          legal_consent_required?: boolean;
          nickname?: string;
          privacy_accepted_at?: string | null;
          privacy_version?: string | null;
          profile_visibility?: string;
          role?: Database['public']['Enums']['app_role'];
          role_locked?: boolean;
          suspended_at?: string | null;
          suspended_reason?: string | null;
          terms_accepted_at?: string | null;
          terms_version?: string | null;
        };
        Relationships: [];
      };
      rounds: {
        Row: {
          ended_at: string | null;
          id: string;
          number: number;
          seed: number;
          started_at: string | null;
          status: Database['public']['Enums']['round_status'];
          tournament_id: string;
        };
        ComputedFields: never;
        Insert: {
          ended_at?: string | null;
          id?: string;
          number: number;
          seed: number;
          started_at?: string | null;
          status?: Database['public']['Enums']['round_status'];
          tournament_id: string;
        };
        Update: {
          ended_at?: string | null;
          id?: string;
          number?: number;
          seed?: number;
          started_at?: string | null;
          status?: Database['public']['Enums']['round_status'];
          tournament_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'rounds_tournament_id_fkey';
            columns: ['tournament_id'];
            isOneToOne: false;
            referencedRelation: 'published_tournament_snapshot';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'rounds_tournament_id_fkey';
            columns: ['tournament_id'];
            isOneToOne: false;
            referencedRelation: 'tournaments';
            referencedColumns: ['id'];
          },
        ];
      };
      tournament_join_links: {
        Row: {
          code: string;
          created_at: string;
          revoked_at: string | null;
          token: string;
          tournament_id: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          created_at?: string;
          revoked_at?: string | null;
          token: string;
          tournament_id: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          revoked_at?: string | null;
          token?: string;
          tournament_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'tournament_join_links_tournament_id_fkey';
            columns: ['tournament_id'];
            isOneToOne: true;
            referencedRelation: 'published_tournament_snapshot';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tournament_join_links_tournament_id_fkey';
            columns: ['tournament_id'];
            isOneToOne: true;
            referencedRelation: 'tournaments';
            referencedColumns: ['id'];
          },
        ];
      };
      tournaments: {
        Row: {
          companion_url: string;
          created_at: string;
          event_date: string | null;
          event_id: string | null;
          event_number: number | null;
          event_starts_at: string | null;
          format: string;
          fixed_pairs: boolean;
          free_tables: boolean;
          id: string;
          image_path: string | null;
          information: string;
          is_public: boolean;
          listed: boolean;
          max_bracket: number | null;
          max_players: number;
          max_tables: number;
          name: string;
          owner_id: string;
          planned_rounds: number;
          public_slug: string;
          rule_tags: string[];
          status: Database['public']['Enums']['tournament_status'];
          tie_breakers: string[];
          tracks_first_blood: boolean;
          tracks_kills: boolean;
          tracks_win_method: boolean;
          venue_id: string | null;
          win_methods: string[];
          winners_image_path: string | null;
        };
        ComputedFields: never;
        Insert: {
          companion_url?: string;
          created_at?: string;
          event_date?: string | null;
          event_id?: string | null;
          event_number?: number | null;
          event_starts_at?: string | null;
          format?: string;
          fixed_pairs?: boolean;
          free_tables?: boolean;
          id?: string;
          image_path?: string | null;
          information?: string;
          is_public?: boolean;
          listed?: boolean;
          max_bracket?: number | null;
          max_players?: number;
          max_tables?: number;
          name: string;
          owner_id: string;
          planned_rounds: number;
          public_slug?: string;
          rule_tags?: string[];
          status?: Database['public']['Enums']['tournament_status'];
          tie_breakers?: string[];
          tracks_first_blood?: boolean;
          tracks_kills?: boolean;
          tracks_win_method?: boolean;
          venue_id?: string | null;
          win_methods?: string[];
          winners_image_path?: string | null;
        };
        Update: {
          companion_url?: string;
          created_at?: string;
          event_date?: string | null;
          event_id?: string | null;
          event_number?: number | null;
          event_starts_at?: string | null;
          format?: string;
          fixed_pairs?: boolean;
          free_tables?: boolean;
          id?: string;
          image_path?: string | null;
          information?: string;
          is_public?: boolean;
          listed?: boolean;
          max_bracket?: number | null;
          max_players?: number;
          max_tables?: number;
          name?: string;
          owner_id?: string;
          planned_rounds?: number;
          public_slug?: string;
          rule_tags?: string[];
          status?: Database['public']['Enums']['tournament_status'];
          tie_breakers?: string[];
          tracks_first_blood?: boolean;
          tracks_kills?: boolean;
          tracks_win_method?: boolean;
          venue_id?: string | null;
          win_methods?: string[];
          winners_image_path?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'tournaments_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tournaments_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tournaments_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_follows: {
        Row: {
          created_at: string;
          profile_id: string;
          venue_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          profile_id: string;
          venue_id: string;
        };
        Update: {
          created_at?: string;
          profile_id?: string;
          venue_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'venue_follows_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venue_follows_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_permissions: {
        Row: {
          created_at: string;
          dismissed: boolean;
          id: string;
          message: string;
          profile_id: string;
          responded_at: string | null;
          status: string;
          venue_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          dismissed?: boolean;
          id?: string;
          message?: string;
          profile_id: string;
          responded_at?: string | null;
          status?: string;
          venue_id: string;
        };
        Update: {
          created_at?: string;
          dismissed?: boolean;
          id?: string;
          message?: string;
          profile_id?: string;
          responded_at?: string | null;
          status?: string;
          venue_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'venue_permissions_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venue_permissions_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      venues: {
        Row: {
          address: string;
          canton: string;
          country: string;
          district: string;
          hidden: boolean;
          id: string;
          image_path: string | null;
          is_public: boolean;
          latitude: number | null;
          longitude: number | null;
          name: string;
          owner_id: string;
          phone: string;
          province: string;
          website: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string;
          canton: string;
          country?: string;
          district?: string;
          hidden?: boolean;
          id?: string;
          image_path?: string | null;
          is_public?: boolean;
          latitude?: number | null;
          longitude?: number | null;
          name: string;
          owner_id?: string;
          phone?: string;
          province: string;
          website?: string;
        };
        Update: {
          address?: string;
          canton?: string;
          country?: string;
          district?: string;
          hidden?: boolean;
          id?: string;
          image_path?: string | null;
          is_public?: boolean;
          latitude?: number | null;
          longitude?: number | null;
          name?: string;
          owner_id?: string;
          phone?: string;
          province?: string;
          website?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'venues_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      latest_login_accesses: {
        Row: {
          accessed_at: string | null;
          account_id: string | null;
          browser: string | null;
          city: string | null;
          country: string | null;
          device_type: string | null;
          ip_address: unknown;
          operating_system: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: 'login_accesses_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      published_tournament_snapshot: {
        Row: {
          format: string | null;
          id: string | null;
          name: string | null;
          public_slug: string | null;
          round_number: number | null;
          round_status: Database['public']['Enums']['round_status'] | null;
          status: Database['public']['Enums']['tournament_status'] | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Functions: {
      account_id_for_email: {
        Args: { candidate_email: string };
        Returns: string;
      };
      admin_access_stats: { Args: { p_days?: number }; Returns: Json };
      admin_failed_logins: {
        Args: { p_account?: string; p_limit?: number };
        Returns: {
          account_id: string;
          attempted_at: string;
          browser: string;
          city: string;
          country: string;
          device_type: string;
          email_masked: string;
          ip_masked: string;
          operating_system: string;
        }[];
      };
      admin_remove_event_image: { Args: { event_id: string }; Returns: string };
      admin_set_event_hidden: {
        Args: { event_id: string; hidden: boolean };
        Returns: undefined;
      };
      admin_set_venue_hidden: {
        Args: { hidden: boolean; venue_id: string };
        Returns: undefined;
      };
      admin_update_event: {
        Args: {
          event_id: string;
          information: string;
          name: string;
          price: string;
        };
        Returns: undefined;
      };
      answer_friend_request: {
        Args: { p_accept: boolean; p_nickname: string };
        Returns: boolean;
      };
      answer_venue_request: {
        Args: { p_accept: boolean; p_id: string };
        Returns: boolean;
      };
      audit_account_label: { Args: { account: string }; Returns: string };
      available_nickname: {
        Args: { base: string; exclude_id?: string };
        Returns: string;
      };
      cancel_event_date: {
        Args: { event_date: string; event_id: string };
        Returns: undefined;
      };
      cancel_friend_request: { Args: { p_nickname: string }; Returns: boolean };
      complete_expired_rounds: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      complete_google_signup_role: {
        Args: { next_role: Database['public']['Enums']['app_role'] };
        Returns: undefined;
      };
      complete_signup_role: {
        Args: { next_role: Database['public']['Enums']['app_role'] };
        Returns: undefined;
      };
      count_friend_requests: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      count_venue_requests: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      create_or_rotate_tournament_join_link: {
        Args: { p_tournament_id: string };
        Returns: string;
      };
      delete_event: { Args: { event_id: string }; Returns: undefined };
      delete_tournament: { Args: { tournament_id: string }; Returns: undefined };
      finalize_idle_tournaments: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      find_similar_venues: {
        Args: {
          p_canton: string;
          p_country: string;
          p_latitude: number;
          p_longitude: number;
          p_name: string;
        };
        Returns: Json;
      };
      friend_relation: {
        Args: { p_other: string; p_viewer: string };
        Returns: string;
      };
      generate_tournament_join_code: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      get_event: { Args: { event_id: string }; Returns: Json };
      get_followed_venues: { Args: Record<PropertyKey, never>; Returns: Json };
      get_joinable_tournament: {
        Args: { p_token: string };
        Returns: {
          available_slots: number;
          format: string;
          name: string;
          tournament_id: string;
        }[];
      };
      get_my_events: { Args: Record<PropertyKey, never>; Returns: Json };
      get_my_friends: { Args: Record<PropertyKey, never>; Returns: Json };
      get_my_last_event: { Args: Record<PropertyKey, never>; Returns: Json };
      get_my_player_statistics: {
        Args: Record<PropertyKey, never>;
        Returns: {
          draws: number;
          kills: number;
          losses: number;
          podiums: number;
          points: number;
          rounds_played: number;
          tournaments_played: number;
          wins: number;
        }[];
      };
      get_my_player_tournament_results: {
        Args: Record<PropertyKey, never>;
        Returns: {
          created_at: string;
          draws: number;
          format: string;
          is_final: boolean;
          kills: number;
          losses: number;
          name: string;
          player_count: number;
          points: number;
          position: number;
          public_slug: string;
          rounds_played: number;
          tournament_id: string;
          wins: number;
        }[];
      };
      get_my_player_tournaments: {
        Args: Record<PropertyKey, never>;
        Returns: {
          completed_round_count: number;
          created_at: string;
          deck_colors: string;
          deck_commander: string;
          deck_commander_image: string;
          deck_id: string;
          deck_locked: boolean;
          deck_name: string;
          format: string;
          free_tables: boolean;
          name: string;
          participant_name: string;
          planned_rounds: number;
          public_slug: string;
          round_count: number;
          status: Database['public']['Enums']['tournament_status'];
          tournament_id: string;
        }[];
      };
      get_my_player_win_methods: {
        Args: Record<PropertyKey, never>;
        Returns: {
          average_win_seconds: number;
          win_method: string;
          wins: number;
        }[];
      };
      get_my_player_win_times: {
        Args: Record<PropertyKey, never>;
        Returns: {
          average_win_seconds: number;
          fastest_win_seconds: number;
          timed_wins: number;
        }[];
      };
      get_my_recent_results: {
        Args: { p_limit?: number };
        Returns: {
          free_tables: boolean;
          kills: number;
          outcome: string;
          points: number;
          round_number: number;
          tournament_name: string;
        }[];
      };
      get_my_table_statistics: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      get_my_tournament_table: {
        Args: { p_tournament_id: string };
        Returns: Json;
      };
      get_player_card: { Args: { p_nickname: string }; Returns: Json };
      get_public_profile: { Args: { p_nickname: string }; Returns: Json };
      get_public_tournament: { Args: { slug: string }; Returns: Json };
      get_public_venue: { Args: { venue_id: string }; Returns: Json };
      get_table_reports: { Args: { p_tournament_id: string }; Returns: Json };
      get_tournament_join_code: {
        Args: { p_tournament_id: string };
        Returns: string;
      };
      get_tournament_join_link: {
        Args: { p_tournament_id: string };
        Returns: string;
      };
      get_shared_venues: { Args: { p_owner?: string }; Returns: Json };
      get_venue_followers: { Args: Record<PropertyKey, never>; Returns: Json };
      get_venue_permissions: { Args: Record<PropertyKey, never>; Returns: Json };
      is_active_player: { Args: { p_id: string }; Returns: boolean };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_nickname_available: { Args: { candidate: string }; Returns: boolean };
      is_organizer: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_tournament_owner: { Args: { tid: string }; Returns: boolean };
      join_tournament: {
        Args: { p_name: string; p_token: string };
        Returns: Json;
      };
      list_events: { Args: Record<PropertyKey, never>; Returns: Json };
      list_public_tournaments: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      list_public_venues: { Args: Record<PropertyKey, never>; Returns: Json };
      list_venue_areas: { Args: { country: string }; Returns: Json };
      masked_ip: { Args: { ip: string }; Returns: string };
      purge_login_records: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      record_legal_consent: {
        Args: {
          accepted_privacy_version: string;
          accepted_terms_version: string;
        };
        Returns: undefined;
      };
      remove_friend: { Args: { p_nickname: string }; Returns: boolean };
      remove_venue_permission: { Args: { p_id: string }; Returns: undefined };
      report_app_error: {
        Args: {
          p_browser?: string;
          p_kind: string;
          p_message: string;
          p_route?: string;
          p_stack?: string;
          p_version?: string;
        };
        Returns: undefined;
      };
      request_venue_permission: {
        Args: { p_message: string; p_venue_id: string };
        Returns: string;
      };
      require_player: { Args: Record<PropertyKey, never>; Returns: string };
      review_table_report: {
        Args: { p_pod_id: string; p_reported_at: string; p_status: string };
        Returns: boolean;
      };
      revoke_tournament_join_link: {
        Args: { p_tournament_id: string };
        Returns: undefined;
      };
      save_event: { Args: { payload: Json }; Returns: string };
      save_player_pairs: {
        Args: { p_pairs: Json; p_tournament_id: string };
        Returns: undefined;
      };
      save_tournament_snapshot: { Args: { snapshot: Json }; Returns: undefined };
      scrub_error_text: {
        Args: { max_length: number; value: string };
        Returns: string;
      };
      send_feedback: {
        Args: {
          p_email?: string;
          p_kind: string;
          p_message: string;
          p_name?: string;
        };
        Returns: undefined;
      };
      send_friend_request: { Args: { p_nickname: string }; Returns: string };
      send_table_report: {
        Args: {
          p_finished_at?: string;
          p_pod_id: string;
          p_results: Json;
          p_summary?: Json;
        };
        Returns: string;
      };
      set_event_image: {
        Args: { event_id: string; path: string };
        Returns: string;
      };
      set_my_tournament_deck: {
        Args: { p_deck_id: string; p_tournament_id: string };
        Returns: undefined;
      };
      set_profile_role: {
        Args: {
          next_role: Database['public']['Enums']['app_role'];
          target_profile_id: string;
        };
        Returns: undefined;
      };
      set_tournament_image: {
        Args: { path: string; tournament_id: string };
        Returns: string;
      };
      set_tournament_winners_image: {
        Args: { path: string; tournament_id: string };
        Returns: string;
      };
      set_venue_follow: {
        Args: { p_follow: boolean; p_venue_id: string };
        Returns: boolean;
      };
      tournament_deck_locked: {
        Args: { p_tournament_id: string };
        Returns: boolean;
      };
    };
    Enums: {
      app_role: 'organizer' | 'admin' | 'super_admin' | 'player';
      pod_result_outcome: 'win' | 'loss' | 'draw';
      result_type: 'normal' | 'combo' | 'empate';
      round_status: 'borrador' | 'activa' | 'completada';
      tournament_status: 'borrador' | 'activo' | 'finalizado';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: ['organizer', 'admin', 'super_admin', 'player'],
      pod_result_outcome: ['win', 'loss', 'draw'],
      result_type: ['normal', 'combo', 'empate'],
      round_status: ['borrador', 'activa', 'completada'],
      tournament_status: ['borrador', 'activo', 'finalizado'],
    },
  },
} as const;
