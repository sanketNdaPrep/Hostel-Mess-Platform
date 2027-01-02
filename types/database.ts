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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      directory_listings: {
        Row: {
          address: string | null
          area: string | null
          created_at: string
          food_details: string | null
          gallery_url: string | null
          id: string
          is_published: boolean
          listed_rating: number | null
          listed_review_count: number | null
          maps_url: string | null
          menu_details: string | null
          name: string
          phone: string | null
          pricing_details: string | null
          source_note: string
          source_number: number
          timings: string | null
          updated_at: string
          zone: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          area?: string | null
          created_at?: string
          food_details?: string | null
          gallery_url?: string | null
          id?: string
          is_published?: boolean
          listed_rating?: number | null
          listed_review_count?: number | null
          maps_url?: string | null
          menu_details?: string | null
          name: string
          phone?: string | null
          pricing_details?: string | null
          source_note: string
          source_number: number
          timings?: string | null
          updated_at?: string
          zone: string
        }
        Update: {
          address?: string | null
          area?: string | null
          created_at?: string
          food_details?: string | null
          gallery_url?: string | null
          id?: string
          is_published?: boolean
          listed_rating?: number | null
          listed_review_count?: number | null
          maps_url?: string | null
          menu_details?: string | null
          name?: string
          phone?: string | null
          pricing_details?: string | null
          source_note?: string
          source_number?: number
          timings?: string | null
          updated_at?: string
          zone?: string
        }
        Relationships: []
      }
      disputes: {
        Row: {
          created_at: string
          id: string
          ledger_event_id: string
          raised_by: string
          reason: string
          resolution_notes: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ledger_event_id: string
          raised_by: string
          reason: string
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          ledger_event_id?: string
          raised_by?: string
          reason?: string
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "disputes_ledger_event_id_fkey"
            columns: ["ledger_event_id"]
            isOneToOne: false
            referencedRelation: "meal_ledger_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disputes_raised_by_fkey"
            columns: ["raised_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disputes_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_requests: {
        Row: {
          contact_phone: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          details: string
          id: string
          kind: string
          mess_id: string
          requester_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          contact_phone: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          details: string
          id?: string
          kind: string
          mess_id: string
          requester_id: string
          status?: string
        }
        Update: {
          contact_phone?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          details?: string
          id?: string
          kind?: string
          mess_id?: string
          requester_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_requests_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listing_requests_mess_id_fkey"
            columns: ["mess_id"]
            isOneToOne: false
            referencedRelation: "messes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listing_requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_ledger: {
        Row: {
          id: string
          marked_at: string | null
          marked_by: string | null
          meal_date: string
          meal_type: string
          notes: string | null
          status: string | null
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          marked_at?: string | null
          marked_by?: string | null
          meal_date: string
          meal_type: string
          notes?: string | null
          status?: string | null
          subscription_id: string
        }
        Update: {
          id?: string
          marked_at?: string | null
          marked_by?: string | null
          meal_date?: string
          meal_type?: string
          notes?: string | null
          status?: string | null
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meal_ledger_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_ledger_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_ledger_events: {
        Row: {
          actor_id: string | null
          created_at: string
          dispute_id: string | null
          event_no: number
          event_type: string
          id: string
          idempotency_key: string | null
          meal_date: string
          meal_type: string
          notes: string | null
          related_event_id: string | null
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          dispute_id?: string | null
          event_no?: never
          event_type: string
          id?: string
          idempotency_key?: string | null
          meal_date: string
          meal_type: string
          notes?: string | null
          related_event_id?: string | null
          subscription_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          dispute_id?: string | null
          event_no?: never
          event_type?: string
          id?: string
          idempotency_key?: string | null
          meal_date?: string
          meal_type?: string
          notes?: string | null
          related_event_id?: string | null
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meal_ledger_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_ledger_events_dispute_id_fkey"
            columns: ["dispute_id"]
            isOneToOne: false
            referencedRelation: "disputes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_ledger_events_related_event_id_fkey"
            columns: ["related_event_id"]
            isOneToOne: false
            referencedRelation: "meal_ledger_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_ledger_events_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_reminder_deliveries: {
        Row: {
          attempted_at: string
          attempts: number
          error_message: string | null
          id: string
          ledger_event_id: string
          push_subscription_id: string
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string
          attempts?: number
          error_message?: string | null
          id?: string
          ledger_event_id: string
          push_subscription_id: string
          sent_at?: string | null
          status?: string
        }
        Update: {
          attempted_at?: string
          attempts?: number
          error_message?: string | null
          id?: string
          ledger_event_id?: string
          push_subscription_id?: string
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "meal_reminder_deliveries_ledger_event_id_fkey"
            columns: ["ledger_event_id"]
            isOneToOne: false
            referencedRelation: "meal_ledger_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_reminder_deliveries_push_subscription_id_fkey"
            columns: ["push_subscription_id"]
            isOneToOne: false
            referencedRelation: "push_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      mess_dish_photos: {
        Row: {
          created_at: string
          dish_key: string
          dish_name: string
          id: string
          image_path: string
          mess_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dish_key: string
          dish_name: string
          id?: string
          image_path: string
          mess_id: string
        }
        Update: {
          created_at?: string
          dish_key?: string
          dish_name?: string
          id?: string
          image_path?: string
          mess_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mess_dish_photos_mess_id_fkey"
            columns: ["mess_id"]
            isOneToOne: false
            referencedRelation: "messes"
            referencedColumns: ["id"]
          },
        ]
      }
      mess_meal_settings: {
        Row: {
          available_days: number[]
          created_at: string
          cutoff_time: string
          is_available: boolean
          meal_type: string
          mess_id: string
          service_end_time: string | null
          service_start_time: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available_days?: number[]
          created_at?: string
          cutoff_time: string
          is_available?: boolean
          meal_type: string
          mess_id: string
          service_end_time?: string | null
          service_start_time?: string | null
          updated_at?: string
        }
        Update: {
          available_days?: number[]
          created_at?: string
          cutoff_time?: string
          is_available?: boolean
          meal_type?: string
          mess_id?: string
          service_end_time?: string | null
          service_start_time?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mess_meal_settings_mess_id_fkey"
            columns: ["mess_id"]
            isOneToOne: false
            referencedRelation: "messes"
            referencedColumns: ["id"]
          },
        ]
      }
      mess_photos: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          kind: string
          mess_id: string
          sort_order: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          kind?: string
          mess_id: string
          sort_order?: number
          storage_path: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          kind?: string
          mess_id?: string
          sort_order?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "mess_photos_mess_id_fkey"
            columns: ["mess_id"]
            isOneToOne: false
            referencedRelation: "messes"
            referencedColumns: ["id"]
          },
        ]
      }
      mess_plans: {
        Row: {
          billing_mode: string
          created_at: string
          currency_code: string
          description: string | null
          entitled_meals: number
          id: string
          is_active: boolean
          meal_types: string[]
          mess_id: string
          name: string
          price_minor: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_mode: string
          created_at?: string
          currency_code?: string
          description?: string | null
          entitled_meals: number
          id?: string
          is_active?: boolean
          meal_types?: string[]
          mess_id: string
          name: string
          price_minor: number
          updated_at?: string
        }
        Update: {
          billing_mode?: string
          created_at?: string
          currency_code?: string
          description?: string | null
          entitled_meals?: number
          id?: string
          is_active?: boolean
          meal_types?: string[]
          mess_id?: string
          name?: string
          price_minor?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mess_plans_mess_id_fkey"
            columns: ["mess_id"]
            isOneToOne: false
            referencedRelation: "messes"
            referencedColumns: ["id"]
          },
        ]
      }
      mess_search_index: {
        Row: {
          admin_managed: boolean
          area_label: string | null
          diet_inferred: boolean
          dishes: string[]
          doc: unknown
          food_type: string | null
          listed_rating: number | null
          listed_review_count: number | null
          mess_id: string
          name: string
          search_text: string
          updated_at: string
          zone: string | null
        }
        ComputedFields: never
        Insert: {
          admin_managed?: boolean
          area_label?: string | null
          diet_inferred?: boolean
          dishes?: string[]
          doc: unknown
          food_type?: string | null
          listed_rating?: number | null
          listed_review_count?: number | null
          mess_id: string
          name: string
          search_text: string
          updated_at?: string
          zone?: string | null
        }
        Update: {
          admin_managed?: boolean
          area_label?: string | null
          diet_inferred?: boolean
          dishes?: string[]
          doc?: unknown
          food_type?: string | null
          listed_rating?: number | null
          listed_review_count?: number | null
          mess_id?: string
          name?: string
          search_text?: string
          updated_at?: string
          zone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mess_search_index_mess_id_fkey"
            columns: ["mess_id"]
            isOneToOne: true
            referencedRelation: "messes"
            referencedColumns: ["id"]
          },
        ]
      }
      mess_weekly_menu: {
        Row: {
          created_at: string
          day_of_week: number
          is_available: boolean
          meal_type: string
          menu_items: string[]
          mess_id: string
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_of_week: number
          is_available?: boolean
          meal_type: string
          menu_items?: string[]
          mess_id: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          is_available?: boolean
          meal_type?: string
          menu_items?: string[]
          mess_id?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mess_weekly_menu_mess_id_fkey"
            columns: ["mess_id"]
            isOneToOne: false
            referencedRelation: "messes"
            referencedColumns: ["id"]
          },
        ]
      }
      messes: {
        Row: {
          address_line: string | null
          admin_managed: boolean
          city: string | null
          contact_phone: string | null
          cover_image_url: string | null
          created_at: string
          delivery_radius_km: number
          description: string | null
          directory_listing_id: string | null
          food_type: string | null
          id: string
          latitude: number | null
          location: string | null
          location_geog: unknown
          location_precision: string | null
          longitude: number | null
          name: string
          owner_id: string | null
          phone_number: string | null
          postal_code: string | null
          pricing_note: string | null
          qr_code_url: string | null
          state: string | null
          status: string | null
          updated_at: string
          upi_id: string | null
        }
        ComputedFields: never
        Insert: {
          address_line?: string | null
          admin_managed?: boolean
          city?: string | null
          contact_phone?: string | null
          cover_image_url?: string | null
          created_at?: string
          delivery_radius_km?: number
          description?: string | null
          directory_listing_id?: string | null
          food_type?: string | null
          id?: string
          latitude?: number | null
          location?: string | null
          location_geog?: unknown
          location_precision?: string | null
          longitude?: number | null
          name: string
          owner_id?: string | null
          phone_number?: string | null
          postal_code?: string | null
          pricing_note?: string | null
          qr_code_url?: string | null
          state?: string | null
          status?: string | null
          updated_at?: string
          upi_id?: string | null
        }
        Update: {
          address_line?: string | null
          admin_managed?: boolean
          city?: string | null
          contact_phone?: string | null
          cover_image_url?: string | null
          created_at?: string
          delivery_radius_km?: number
          description?: string | null
          directory_listing_id?: string | null
          food_type?: string | null
          id?: string
          latitude?: number | null
          location?: string | null
          location_geog?: unknown
          location_precision?: string | null
          longitude?: number | null
          name?: string
          owner_id?: string | null
          phone_number?: string | null
          postal_code?: string | null
          pricing_note?: string | null
          qr_code_url?: string | null
          state?: string | null
          status?: string | null
          updated_at?: string
          upi_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messes_directory_listing_id_fkey"
            columns: ["directory_listing_id"]
            isOneToOne: false
            referencedRelation: "directory_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messes_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      owner_applications: {
        Row: {
          created_at: string
          id: string
          mess_name: string
          phone_number: string
          status: string
          upi_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mess_name: string
          phone_number: string
          status?: string
          upi_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mess_name?: string
          phone_number?: string
          status?: string
          upi_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "owner_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_tracker_away: {
        Row: {
          created_at: string
          from_date: string
          id: string
          meal_type: string | null
          reason: string | null
          student_id: string
          to_date: string
          tracker_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_date: string
          id?: string
          meal_type?: string | null
          reason?: string | null
          student_id: string
          to_date: string
          tracker_id: string
        }
        Update: {
          created_at?: string
          from_date?: string
          id?: string
          meal_type?: string | null
          reason?: string | null
          student_id?: string
          to_date?: string
          tracker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "personal_tracker_away_tracker_fk"
            columns: ["tracker_id", "student_id"]
            isOneToOne: false
            referencedRelation: "personal_trackers"
            referencedColumns: ["id", "student_id"]
          },
        ]
      }
      personal_tracker_slots: {
        Row: {
          meal_type: string
          student_id: string
          tracker_id: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          meal_type: string
          student_id: string
          tracker_id: string
          weekday: number
        }
        Update: {
          meal_type?: string
          student_id?: string
          tracker_id?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "personal_tracker_slots_tracker_fk"
            columns: ["tracker_id", "student_id"]
            isOneToOne: false
            referencedRelation: "personal_trackers"
            referencedColumns: ["id", "student_id"]
          },
        ]
      }
      personal_trackers: {
        Row: {
          created_at: string
          id: string
          mess_id: string | null
          mess_name: string
          plan_quantity: number
          plan_unit: string
          price_paid_minor: number | null
          service_type: string
          skips_extend_plan: boolean
          start_date: string
          status: string
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mess_id?: string | null
          mess_name: string
          plan_quantity: number
          plan_unit?: string
          price_paid_minor?: number | null
          service_type?: string
          skips_extend_plan?: boolean
          start_date: string
          status?: string
          student_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          mess_id?: string | null
          mess_name?: string
          plan_quantity?: number
          plan_unit?: string
          price_paid_minor?: number | null
          service_type?: string
          skips_extend_plan?: boolean
          start_date?: string
          status?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "personal_trackers_mess_id_fkey"
            columns: ["mess_id"]
            isOneToOne: false
            referencedRelation: "messes"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_details: {
        Row: {
          area: string | null
          avatar_path: string | null
          bio: string | null
          city: string | null
          created_at: string
          food_preference: string | null
          hostel_name: string | null
          phone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          area?: string | null
          avatar_path?: string | null
          bio?: string | null
          city?: string | null
          created_at?: string
          food_preference?: string | null
          hostel_name?: string | null
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          area?: string | null
          avatar_path?: string | null
          bio?: string | null
          city?: string | null
          created_at?: string
          food_preference?: string | null
          hostel_name?: string | null
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_details_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string | null
          id: string
          role: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string | null
          id: string
          role?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string | null
          id?: string
          role?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          expiration_time: string | null
          id: string
          p256dh: string
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          expiration_time?: string | null
          id?: string
          p256dh: string
          student_id: string
          updated_at?: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          expiration_time?: string | null
          id?: string
          p256dh?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          mess_id: string
          rating: number
          student_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          mess_id: string
          rating: number
          student_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          mess_id?: string
          rating?: number
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_mess_id_fkey"
            columns: ["mess_id"]
            isOneToOne: false
            referencedRelation: "messes"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          billing_mode: string | null
          created_at: string
          currency_code: string | null
          entitled_meals: number | null
          id: string
          meal_types: string[] | null
          mess_id: string
          plan_id: string | null
          plan_name: string
          price_minor: number | null
          rejection_reason: string | null
          start_date: string
          status: string | null
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_mode?: string | null
          created_at?: string
          currency_code?: string | null
          entitled_meals?: number | null
          id?: string
          meal_types?: string[] | null
          mess_id: string
          plan_id?: string | null
          plan_name: string
          price_minor?: number | null
          rejection_reason?: string | null
          start_date: string
          status?: string | null
          student_id: string
          updated_at?: string
        }
        Update: {
          billing_mode?: string | null
          created_at?: string
          currency_code?: string | null
          entitled_meals?: number | null
          id?: string
          meal_types?: string[] | null
          mess_id?: string
          plan_id?: string | null
          plan_name?: string
          price_minor?: number | null
          rejection_reason?: string | null
          start_date?: string
          status?: string | null
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_mess_id_fkey"
            columns: ["mess_id"]
            isOneToOne: false
            referencedRelation: "messes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "mess_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_student_id_fkey"
            columns: ["student_id"]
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
      activate_pending_subscription: {
        Args: {
          p_plan_id: string
          p_student_id: string
          p_subscription_id: string
        }
        Returns: string
      }
      admin_approve_owner_application: {
        Args: { p_application_id: string; p_user_id: string }
        Returns: string
      }
      admin_decide_listing_request: {
        Args: { p_approve: boolean; p_note: string; p_request_id: string }
        Returns: string
      }
      admin_list_listing_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          contact_phone: string
          created_at: string
          decided_at: string
          decision_note: string
          details: string
          kind: string
          listed_phone: string
          mess_area: string
          mess_id: string
          mess_name: string
          request_id: string
          requester_email: string
          requester_name: string
          requester_role: string
          status: string
        }[]
      }
      admin_list_open_disputes: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          dispute_id: string
          meal_date: string
          meal_type: string
          owner_name: string
          reason: string
          student_name: string
        }[]
      }
      admin_list_pending_owner_applications: {
        Args: Record<PropertyKey, never>
        Returns: {
          application_id: string
          created_at: string
          email: string
          mess_name: string
          phone_number: string
          upi_id: string
          user_id: string
        }[]
      }
      admin_resolve_dispute_for_owner: {
        Args: { p_dispute_id: string }
        Returns: string
      }
      admin_resolve_dispute_for_student: {
        Args: { p_dispute_id: string }
        Returns: string
      }
      become_mess_owner: {
        Args: { p_mess_name: string; p_phone_number: string; p_upi_id: string }
        Returns: string
      }
      cancel_pending_subscription: {
        Args: { p_subscription_id: string }
        Returns: string
      }
      claim_meal_reminder_delivery: {
        Args: { p_ledger_event_id: string; p_push_subscription_id: string }
        Returns: string
      }
      create_pending_subscription: {
        Args: { p_plan_id: string }
        Returns: string
      }
      create_personal_tracker: {
        Args: {
          p_mess_id: string
          p_mess_name: string
          p_plan_quantity: number
          p_plan_unit: string
          p_price_paid_minor: number
          p_service_type: string
          p_skips_extend_plan: boolean
          p_slots: Json
          p_start_date: string
        }
        Returns: string
      }
      get_due_meal_reminder_recipients: {
        Args: {
          p_current_time: string
          p_meal_date: string
          p_window_minutes?: number
        }
        Returns: {
          auth_key: string
          cutoff_time: string
          endpoint: string
          ledger_event_id: string
          meal_type: string
          mess_name: string
          p256dh: string
          push_subscription_id: string
          student_id: string
        }[]
      }
      get_meal_reminder_vapid_private_key: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_mess_listing_gaps: { Args: { p_mess_id: string }; Returns: string[] }
      get_mess_rating_summary: {
        Args: { p_mess_ids: string[] }
        Returns: {
          average_rating: number
          mess_id: string
          review_count: number
        }[]
      }
      get_owner_payment_alert_recipients: {
        Args: { p_subscription_id: string }
        Returns: {
          auth_key: string
          endpoint: string
          mess_name: string
          p256dh: string
          plan_name: string
          push_subscription_id: string
        }[]
      }
      get_top_rated_approved_messes: {
        Args: { p_limit?: number; p_offset?: number }
        Returns: {
          address_line: string
          average_rating: number
          city: string
          cover_image_url: string
          created_at: string
          description: string
          food_type: string
          id: string
          location: string
          name: string
          phone_number: string
          qr_code_url: string
          review_count: number
          state: string
          total_count: number
          upi_id: string
        }[]
      }
      mark_meal_not_served: {
        Args: {
          p_idempotency_key?: string
          p_meal_date: string
          p_meal_type: string
          p_subscription_id: string
        }
        Returns: Json
      }
      mark_meal_reminder_delivery: {
        Args: { p_delivery_id: string; p_error?: string; p_success: boolean }
        Returns: boolean
      }
      mark_meal_served: {
        Args: {
          p_idempotency_key?: string
          p_meal_date: string
          p_meal_type: string
          p_subscription_id: string
        }
        Returns: Json
      }
      nearby_messes: {
        Args: { lat: number; lng: number; radius: number }
        Returns: {
          address_line: string
          city: string
          cover_image_url: string
          created_at: string
          description: string
          distance_km: number
          food_type: string
          id: string
          location: string
          name: string
          phone_number: string
          qr_code_url: string
          state: string
          upi_id: string
        }[]
      }
      raise_not_served_dispute: {
        Args: {
          p_meal_date: string
          p_meal_type: string
          p_reason: string
          p_subscription_id: string
        }
        Returns: Json
      }
      reject_pending_subscription: {
        Args: { p_reason: string; p_subscription_id: string }
        Returns: string
      }
      save_mess_coordinates: {
        Args: { p_latitude: number; p_longitude: number; p_mess_id: string }
        Returns: boolean
      }
      save_mess_payment_details: {
        Args: {
          p_mess_id: string
          p_phone_number: string
          p_qr_code_url: string
          p_upi_id: string
        }
        Returns: boolean
      }
      save_push_subscription: {
        Args: {
          p_auth: string
          p_endpoint: string
          p_expiration_time?: string
          p_p256dh: string
        }
        Returns: boolean
      }
      search_messes: {
        Args: {
          p_food?: string
          p_lat?: number
          p_limit?: number
          p_lng?: number
          p_max_price_minor?: number
          p_min_rating?: number
          p_offset?: number
          p_query?: string
          p_radius_km?: number
          p_sort?: string
          p_zone?: string
        }
        Returns: {
          admin_managed: boolean
          area_label: string
          cover_image_url: string
          diet_inferred: boolean
          distance_km: number
          food_type: string
          listed_rating: number
          listed_review_count: number
          location_precision: string
          matched_dishes: string[]
          mess_id: string
          name: string
          score: number
          starting_price_minor: number
          total_count: number
          zone: string
        }[]
      }
      search_suggestions: {
        Args: { p_limit?: number; p_query?: string }
        Returns: {
          kind: string
          label: string
          mess_id: string
          score: number
          sub: string
        }[]
      }
      submit_listing_request: {
        Args: {
          p_contact_phone: string
          p_details: string
          p_kind: string
          p_mess_id: string
        }
        Returns: string
      }
      toggle_meal_pause: {
        Args: {
          p_idempotency_key?: string
          p_meal_date: string
          p_meal_type: string
          p_subscription_id: string
        }
        Returns: string
      }
      validate_meal_reminder_cron_secret: {
        Args: { p_secret: string }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

