// Generated with node scripts/db-test.mjs --types from the local migration fixture.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];
export type Database = {
  public: {
    Tables: {
      drive_audit: {
        Row: {
          id: number;
          created_at: string | null;
          actor: string | null;
          action: string;
        };
        Insert: {
          id?: number;
          created_at?: string | null;
          actor?: string | null;
          action: string;
        };
        Update: {
          id?: number;
          created_at?: string | null;
          actor?: string | null;
          action?: string;
        };
        Relationships: [];
      };
      drive_bootstrap: {
        Row: { singleton: boolean; claimed_at: string | null };
        Insert: { singleton: boolean; claimed_at?: string | null };
        Update: { singleton?: boolean; claimed_at?: string | null };
        Relationships: [];
      };
      drive_content: {
        Row: { version_id: number; id: string; kind: string; data: Json };
        Insert: { version_id: number; id: string; kind: string; data: Json };
        Update: {
          version_id?: number;
          id?: string;
          kind?: string;
          data?: Json;
        };
        Relationships: [];
      };
      drive_events: {
        Row: {
          id: number;
          created_at: string | null;
          visitor: string | null;
          data: Json;
        };
        Insert: {
          id?: number;
          created_at?: string | null;
          visitor?: string | null;
          data: Json;
        };
        Update: {
          id?: number;
          created_at?: string | null;
          visitor?: string | null;
          data?: Json;
        };
        Relationships: [];
      };
      drive_limits: {
        Row: { key: string; hits: number; expires: string };
        Insert: { key: string; hits: number; expires: string };
        Update: { key?: string; hits?: number; expires?: string };
        Relationships: [];
      };
      drive_roles: {
        Row: { id: string; role: string };
        Insert: { id: string; role: string };
        Update: { id?: string; role?: string };
        Relationships: [];
      };
      drive_versions: {
        Row: {
          id: number;
          created_at: string | null;
          actor: string | null;
          published: boolean;
          config: Json;
        };
        Insert: {
          id?: number;
          created_at?: string | null;
          actor?: string | null;
          published: boolean;
          config: Json;
        };
        Update: {
          id?: number;
          created_at?: string | null;
          actor?: string | null;
          published?: boolean;
          config?: Json;
        };
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: {
      drive_save: {
        Args: {
          p_actor: string;
          p_live: boolean;
          p_config: Json;
          p_items: Json;
        };
        Returns: number;
      };
      drive_allow: { Args: { p_key: string; p_max: number }; Returns: boolean };
      drive_grant: {
        Args: { p_actor: string; p_target: string; p_role: string };
        Returns: undefined;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
