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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      account_suspensions: {
        Row: { id: string; user_id: string; ends_at: string; reason: string; created_by: string | null; created_at: string }
        Insert: { id?: string; user_id: string; ends_at: string; reason: string; created_by?: string | null; created_at?: string }
        Update: { id?: string; user_id?: string; ends_at?: string; reason?: string; created_by?: string | null; created_at?: string }
        Relationships: []
      }
      terms_acceptances: {
        Row: { user_id: string; terms_version: string; accepted_at: string }
        Insert: { user_id: string; terms_version: string; accepted_at?: string }
        Update: { user_id?: string; terms_version?: string; accepted_at?: string }
        Relationships: []
      }
      admin_action_audit: {
        Row: { id: string; actor_user_id: string | null; target_user_id: string | null; action: string; resource_id: string | null; metadata: Json; created_at: string }
        Insert: { id?: string; actor_user_id?: string | null; target_user_id?: string | null; action: string; resource_id?: string | null; metadata?: Json; created_at?: string }
        Update: { id?: string; actor_user_id?: string | null; target_user_id?: string | null; action?: string; resource_id?: string | null; metadata?: Json; created_at?: string }
        Relationships: []
      }
      admin_session_notifications: {
        Row: { id: string; recipient_user_id: string; booking_id: string | null; conversation_id: string | null; event_type: string; title_ar: string; title_en: string; body_ar: string; body_en: string; href: string; is_read: boolean; created_at: string }
        Insert: { id?: string; recipient_user_id: string; booking_id?: string | null; conversation_id?: string | null; event_type: string; title_ar: string; title_en: string; body_ar: string; body_en: string; href: string; is_read?: boolean; created_at?: string }
        Update: { id?: string; recipient_user_id?: string; booking_id?: string | null; conversation_id?: string | null; event_type?: string; title_ar?: string; title_en?: string; body_ar?: string; body_en?: string; href?: string; is_read?: boolean; created_at?: string }
        Relationships: []
      }
      admin_support_threads: {
        Row: { id: string; user_id: string; created_by: string | null; status: string; created_at: string; updated_at: string }
        Insert: { id?: string; user_id: string; created_by?: string | null; status?: string; created_at?: string; updated_at?: string }
        Update: { id?: string; user_id?: string; created_by?: string | null; status?: string; created_at?: string; updated_at?: string }
        Relationships: []
      }
      admin_support_messages: {
        Row: { id: string; thread_id: string; sender_user_id: string; content: string; created_at: string }
        Insert: { id?: string; thread_id: string; sender_user_id: string; content: string; created_at?: string }
        Update: { id?: string; thread_id?: string; sender_user_id?: string; content?: string; created_at?: string }
        Relationships: []
      }
      admin_support_notifications: {
        Row: { id: string; recipient_user_id: string; thread_id: string; message_id: string; sender_user_id: string; preview: string; is_read: boolean; created_at: string }
        Insert: { id?: string; recipient_user_id: string; thread_id: string; message_id: string; sender_user_id: string; preview?: string; is_read?: boolean; created_at?: string }
        Update: { id?: string; recipient_user_id?: string; thread_id?: string; message_id?: string; sender_user_id?: string; preview?: string; is_read?: boolean; created_at?: string }
        Relationships: []
      }
      student_learning_items: {
        Row: { id: string; user_id: string; item_type: string; title: string; content: Json; created_at: string; updated_at: string }
        Insert: { id?: string; user_id: string; item_type: string; title: string; content?: Json; created_at?: string; updated_at?: string }
        Update: { id?: string; user_id?: string; item_type?: string; title?: string; content?: Json; created_at?: string; updated_at?: string }
        Relationships: []
      }
      first_aid_learning_stats: {
        Row: {
          current_streak: number
          last_active: string | null
          points: number
          updated_at: string
          user_id: string
        }
        Insert: {
          current_streak?: number
          last_active?: string | null
          points?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          current_streak?: number
          last_active?: string | null
          points?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      first_aid_lesson_completions: {
        Row: {
          completed_at: string
          lesson_id: number
          user_id: string
        }
        Insert: {
          completed_at?: string
          lesson_id: number
          user_id: string
        }
        Update: {
          completed_at?: string
          lesson_id?: number
          user_id?: string
        }
        Relationships: []
      }
      first_aid_runner_records: {
        Row: { best_coins: number; best_rounds: number; best_score: number; updated_at: string; user_id: string }
        Insert: { best_coins?: number; best_rounds?: number; best_score?: number; updated_at?: string; user_id: string }
        Update: { best_coins?: number; best_rounds?: number; best_score?: number; updated_at?: string; user_id?: string }
        Relationships: []
      }
      first_aid_simulator_progress: {
        Row: { decision_completed_at: string | null; lesson_id: number; sequence_completed_at: string | null; updated_at: string; user_id: string }
        Insert: { decision_completed_at?: string | null; lesson_id: number; sequence_completed_at?: string | null; updated_at?: string; user_id: string }
        Update: { decision_completed_at?: string | null; lesson_id?: number; sequence_completed_at?: string | null; updated_at?: string; user_id?: string }
        Relationships: []
      }
      ask_me_history: {
        Row: {
          answer: string
          conversation_id: string | null
          conversation_title: string | null
          created_at: string
          edited_at: string | null
          id: string
          question: string
          user_id: string
        }
        Insert: {
          answer: string
          conversation_id?: string | null
          conversation_title?: string | null
          created_at?: string
          edited_at?: string | null
          id?: string
          question: string
          user_id: string
        }
        Update: {
          answer?: string
          conversation_id?: string | null
          conversation_title?: string | null
          created_at?: string
          edited_at?: string | null
          id?: string
          question?: string
          user_id?: string
        }
        Relationships: []
      }
      community_bans: {
        Row: {
          banned_by: string
          created_at: string
          id: string
          reason: string | null
          user_id: string
        }
        Insert: {
          banned_by: string
          created_at?: string
          id?: string
          reason?: string | null
          user_id: string
        }
        Update: {
          banned_by?: string
          created_at?: string
          id?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      community_likes: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_notifications: {
        Row: {
          actor_id: string
          created_at: string
          id: string
          is_read: boolean
          post_id: string
          reply_id: string | null
          type: string
          user_id: string
        }
        Insert: {
          actor_id: string
          created_at?: string
          id?: string
          is_read?: boolean
          post_id: string
          reply_id?: string | null
          type?: string
          user_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          id?: string
          is_read?: boolean
          post_id?: string
          reply_id?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_notifications_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_notifications_reply_id_fkey"
            columns: ["reply_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_notifications: {
        Row: {
          id: string
          recipient_user_id: string
          conversation_id: string
          sender_user_id: string
          message_id: string
          preview: string
          is_read: boolean
          created_at: string
        }
        Insert: {
          id?: string
          recipient_user_id: string
          conversation_id: string
          sender_user_id: string
          message_id: string
          preview?: string
          is_read?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          recipient_user_id?: string
          conversation_id?: string
          sender_user_id?: string
          message_id?: string
          preview?: string
          is_read?: boolean
          created_at?: string
        }
        Relationships: []
      }
      doctor_application_notifications: {
        Row: { id: string; recipient_user_id: string; request_id: string | null; event_type: string; title: string; body: string; href: string; is_read: boolean; created_at: string }
        Insert: { id?: string; recipient_user_id: string; request_id?: string | null; event_type: string; title: string; body: string; href: string; is_read?: boolean; created_at?: string }
        Update: { id?: string; recipient_user_id?: string; request_id?: string | null; event_type?: string; title?: string; body?: string; href?: string; is_read?: boolean; created_at?: string }
        Relationships: []
      }
      appointment_notifications: {
        Row: { id: string; booking_id: string; conversation_id: string; recipient_user_id: string; event_type: string; title: string; body: string; href: string; is_read: boolean; created_at: string }
        Insert: { id?: string; booking_id: string; conversation_id: string; recipient_user_id: string; event_type: string; title: string; body: string; href: string; is_read?: boolean; created_at?: string }
        Update: { id?: string; booking_id?: string; conversation_id?: string; recipient_user_id?: string; event_type?: string; title?: string; body?: string; href?: string; is_read?: boolean; created_at?: string }
        Relationships: []
      }
      community_posts: {
        Row: {
          category: string
          content: string | null
          created_at: string
          id: string
          image_url: string | null
          parent_id: string | null
          updated_at: string
          user_id: string
          video_url: string | null
          voice_url: string | null
        }
        Insert: {
          category: string
          content?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          parent_id?: string | null
          updated_at?: string
          user_id: string
          video_url?: string | null
          voice_url?: string | null
        }
        Update: {
          category?: string
          content?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          parent_id?: string | null
          updated_at?: string
          user_id?: string
          video_url?: string | null
          voice_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "community_posts_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_reports: {
        Row: {
          created_at: string
          id: string
          post_id: string
          reason: string
          reporter_id: string
          status: string
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          reason: string
          reporter_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          reason?: string
          reporter_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_reports_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          doctor_id: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          doctor_id: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          doctor_id?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors_public"
            referencedColumns: ["id"]
          },
        ]
      }
      doctor_ratings: {
        Row: {
          created_at: string
          doctor_id: string
          id: string
          rating: number
          review: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          doctor_id: string
          id?: string
          rating: number
          review?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          doctor_id?: string
          id?: string
          rating?: number
          review?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "doctor_ratings_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doctor_ratings_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors_public"
            referencedColumns: ["id"]
          },
        ]
      }
      doctors: {
        Row: {
          ai_cv_review: string | null
          bio: string | null
          created_at: string
          cv_url: string | null
          cv_link: string | null
          id: string
          is_verified: boolean | null
          portfolio_url: string | null
          workplace_type: string | null
          workplace_name: string | null
          workplace_address: string | null
          rating: number | null
          rating_count: number | null
          rejection_reason: string | null
          reviewed_at: string | null
          specialty: string
          updated_at: string
          user_id: string
          verification_status: string | null
        }
        Insert: {
          ai_cv_review?: string | null
          bio?: string | null
          created_at?: string
          cv_url?: string | null
          cv_link?: string | null
          id?: string
          is_verified?: boolean | null
          portfolio_url?: string | null
          workplace_type?: string | null
          workplace_name?: string | null
          workplace_address?: string | null
          rating?: number | null
          rating_count?: number | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          specialty: string
          updated_at?: string
          user_id: string
          verification_status?: string | null
        }
        Update: {
          ai_cv_review?: string | null
          bio?: string | null
          created_at?: string
          cv_url?: string | null
          cv_link?: string | null
          id?: string
          is_verified?: boolean | null
          portfolio_url?: string | null
          workplace_type?: string | null
          workplace_name?: string | null
          workplace_address?: string | null
          rating?: number | null
          rating_count?: number | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          specialty?: string
          updated_at?: string
          user_id?: string
          verification_status?: string | null
        }
        Relationships: []
      }
      doctor_verification_requests: {
        Row: {
          id: string; submission_key: string; doctor_id: string; user_id: string; applicant_name: string | null; applicant_email: string | null
          national_id: string; governorate: string; home_address: string; id_front_path: string; id_back_path: string; ai_identity_review: string | null
          specialty: string; bio: string | null; cv_url: string; cv_link: string | null; portfolio_url: string | null; ai_cv_review: string | null
          workplace_type: string | null; workplace_name: string | null; workplace_address: string | null; status: string; rejection_reason: string | null
          reviewed_at: string | null; created_at: string
        }
        Insert: {
          id?: string; submission_key?: string; doctor_id: string; user_id: string; applicant_name?: string | null; applicant_email?: string | null
          national_id: string; governorate: string; home_address: string; id_front_path: string; id_back_path: string; ai_identity_review?: string | null
          specialty: string; bio?: string | null; cv_url: string; cv_link?: string | null; portfolio_url?: string | null; ai_cv_review?: string | null
          workplace_type?: string | null; workplace_name?: string | null; workplace_address?: string | null; status?: string; rejection_reason?: string | null
          reviewed_at?: string | null; created_at?: string
        }
        Update: {
          id?: string; submission_key?: string; doctor_id?: string; user_id?: string; applicant_name?: string | null; applicant_email?: string | null
          national_id?: string; governorate?: string; home_address?: string; id_front_path?: string; id_back_path?: string; ai_identity_review?: string | null
          specialty?: string; bio?: string | null; cv_url?: string; cv_link?: string | null; portfolio_url?: string | null; ai_cv_review?: string | null
          workplace_type?: string | null; workplace_name?: string | null; workplace_address?: string | null; status?: string; rejection_reason?: string | null
          reviewed_at?: string | null; created_at?: string
        }
        Relationships: []
      }
      gym_food_logs: {
        Row: {
          ai_notes: string | null
          calories: number | null
          carbs: number | null
          created_at: string
          fats: number | null
          id: string
          ingredients: string | null
          name: string
          protein: number | null
          quantity_grams: number | null
          risk_level: string | null
          risk_reason: string | null
          source: string
          user_id: string
        }
        Insert: {
          ai_notes?: string | null
          calories?: number | null
          carbs?: number | null
          created_at?: string
          fats?: number | null
          id?: string
          ingredients?: string | null
          name: string
          protein?: number | null
          quantity_grams?: number | null
          risk_level?: string | null
          risk_reason?: string | null
          source?: string
          user_id: string
        }
        Update: {
          ai_notes?: string | null
          calories?: number | null
          carbs?: number | null
          created_at?: string
          fats?: number | null
          id?: string
          ingredients?: string | null
          name?: string
          protein?: number | null
          quantity_grams?: number | null
          risk_level?: string | null
          risk_reason?: string | null
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      doctor_availability: {
        Row: { id: string; doctor_id: string; weekday: number; start_time: string; end_time: string; created_at: string }
        Insert: { id?: string; doctor_id: string; weekday: number; start_time: string; end_time: string; created_at?: string }
        Update: { id?: string; doctor_id?: string; weekday?: number; start_time?: string; end_time?: string; created_at?: string }
        Relationships: []
      }
      doctor_bookings: {
        Row: { id: string; doctor_id: string; user_id: string; starts_at: string; ends_at: string; status: string; created_at: string; updated_at: string }
        Insert: { id?: string; doctor_id: string; user_id: string; starts_at: string; ends_at: string; status?: string; created_at?: string; updated_at?: string }
        Update: { id?: string; doctor_id?: string; user_id?: string; starts_at?: string; ends_at?: string; status?: string; created_at?: string; updated_at?: string }
        Relationships: []
      }
      chat_bans: {
        Row: { id: string; target_user_id: string | null; conversation_id: string | null; reason: string | null; expires_at: string | null; created_by: string; created_at: string }
        Insert: { id?: string; target_user_id?: string | null; conversation_id?: string | null; reason?: string | null; expires_at?: string | null; created_by: string; created_at?: string }
        Update: { id?: string; target_user_id?: string | null; conversation_id?: string | null; reason?: string | null; expires_at?: string | null; created_by?: string; created_at?: string }
        Relationships: []
      }
      identity_applications: {
        Row: { id: string; user_id: string; national_id: string; governorate: string; home_address: string; id_front_path: string; id_back_path: string; account_type: string; status: string; ai_review: string | null; rejection_reason: string | null; reviewed_at: string | null; created_at: string }
        Insert: { id?: string; user_id: string; national_id: string; governorate: string; home_address: string; id_front_path: string; id_back_path: string; account_type: string; status?: string; ai_review?: string | null; rejection_reason?: string | null; reviewed_at?: string | null; created_at?: string }
        Update: { id?: string; user_id?: string; national_id?: string; governorate?: string; home_address?: string; id_front_path?: string; id_back_path?: string; account_type?: string; status?: string; ai_review?: string | null; rejection_reason?: string | null; reviewed_at?: string | null; created_at?: string }
        Relationships: []
      }
      gym_nutrition_goals: {
        Row: {
          calories: number | null
          carbs: number | null
          created_at: string
          fats: number | null
          goal: string | null
          id: string
          protein: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          calories?: number | null
          carbs?: number | null
          created_at?: string
          fats?: number | null
          goal?: string | null
          id?: string
          protein?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          calories?: number | null
          carbs?: number | null
          created_at?: string
          fats?: number | null
          goal?: string | null
          id?: string
          protein?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      gym_user_program: {
        Row: {
          created_at: string
          id: string
          program_key: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          program_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          program_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      gym_user_custom_programs: {
        Row: {
          created_at: string
          id: string
          plan: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          plan: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          plan?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      platform_tutorial_videos: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          id: string
          sort_order: number
          storage_path: string | null
          title: string
          video_url: string | null
        }
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          sort_order?: number
          storage_path?: string | null
          title: string
          video_url?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          sort_order?: number
          storage_path?: string | null
          title?: string
          video_url?: string | null
        }
        Relationships: []
      }
      web_push_subscriptions: {
        Row: {
          appointment_reminders: boolean
          chat_messages: boolean
          created_at: string
          endpoint: string
          id: string
          medication_reminders: boolean
          subscription: Json
          timezone: string
          user_id: string
        }
        Insert: {
          appointment_reminders?: boolean
          chat_messages?: boolean
          created_at?: string
          endpoint: string
          id?: string
          medication_reminders?: boolean
          subscription: Json
          timezone?: string
          user_id: string
        }
        Update: {
          appointment_reminders?: boolean
          chat_messages?: boolean
          created_at?: string
          endpoint?: string
          id?: string
          medication_reminders?: boolean
          subscription?: Json
          timezone?: string
          user_id?: string
        }
        Relationships: []
      }
      gym_video_analyses: {
        Row: {
          analysis: string | null
          created_at: string
          exercise_name: string
          id: string
          user_id: string
          video_path: string | null
        }
        Insert: {
          analysis?: string | null
          created_at?: string
          exercise_name: string
          id?: string
          user_id: string
          video_path?: string | null
        }
        Update: {
          analysis?: string | null
          created_at?: string
          exercise_name?: string
          id?: string
          user_id?: string
          video_path?: string | null
        }
        Relationships: []
      }
      gym_workout_logs: {
        Row: {
          completed: boolean
          created_at: string
          day_key: string
          exercise_name: string
          id: string
          log_date: string
          program_key: string
          reps: number | null
          sets: number | null
          user_id: string
          weight_kg: number | null
        }
        Insert: {
          completed?: boolean
          created_at?: string
          day_key: string
          exercise_name: string
          id?: string
          log_date?: string
          program_key: string
          reps?: number | null
          sets?: number | null
          user_id: string
          weight_kg?: number | null
        }
        Update: {
          completed?: boolean
          created_at?: string
          day_key?: string
          exercise_name?: string
          id?: string
          log_date?: string
          program_key?: string
          reps?: number | null
          sets?: number | null
          user_id?: string
          weight_kg?: number | null
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string | null
          conversation_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          file_type: string | null
          file_url: string | null
          flag_reason: string | null
          id: string
          is_flagged: boolean | null
          sender_id: string
          reply_to_message_id: string | null
        }
        Insert: {
          content?: string | null
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          file_type?: string | null
          file_url?: string | null
          flag_reason?: string | null
          id?: string
          is_flagged?: boolean | null
          sender_id: string
          reply_to_message_id?: string | null
        }
        Update: {
          content?: string | null
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          file_type?: string | null
          file_url?: string | null
          flag_reason?: string | null
          id?: string
          is_flagged?: boolean | null
          sender_id?: string
          reply_to_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      site_visits: {
        Row: {
          id: string
          visited_at: string
          visitor_hash: string | null
        }
        Insert: {
          id?: string
          visited_at?: string
          visitor_hash?: string | null
        }
        Update: {
          id?: string
          visited_at?: string
          visitor_hash?: string | null
        }
        Relationships: []
      }
      user_diet_plans: {
        Row: {
          activity_level: string
          age: number
          bmi: number | null
          bmr: number | null
          calories: number | null
          carbs: number | null
          created_at: string
          diet_plan: Json | null
          fats: number | null
          gender: string
          goal: string
          height: number
          id: string
          predicted_weight: number | null
          protein: number | null
          user_id: string
          weight: number
        }
        Insert: {
          activity_level: string
          age: number
          bmi?: number | null
          bmr?: number | null
          calories?: number | null
          carbs?: number | null
          created_at?: string
          diet_plan?: Json | null
          fats?: number | null
          gender: string
          goal: string
          height: number
          id?: string
          predicted_weight?: number | null
          protein?: number | null
          user_id: string
          weight: number
        }
        Update: {
          activity_level?: string
          age?: number
          bmi?: number | null
          bmr?: number | null
          calories?: number | null
          carbs?: number | null
          created_at?: string
          diet_plan?: Json | null
          fats?: number | null
          gender?: string
          goal?: string
          height?: number
          id?: string
          predicted_weight?: number | null
          protein?: number | null
          user_id?: string
          weight?: number
        }
        Relationships: []
      }
      user_diseases: {
        Row: {
          created_at: string
          diagnosed_at: string | null
          id: string
          name: string
          notes: string | null
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          diagnosed_at?: string | null
          id?: string
          name: string
          notes?: string | null
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          diagnosed_at?: string | null
          id?: string
          name?: string
          notes?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      user_medications: {
        Row: {
          created_at: string
          disease_id: string | null
          dosage: string
          frequency: string
          id: string
          name: string
          reminder_enabled: boolean | null
          time: string
          user_id: string
        }
        Insert: {
          created_at?: string
          disease_id?: string | null
          dosage: string
          frequency: string
          id?: string
          name: string
          reminder_enabled?: boolean | null
          time: string
          user_id: string
        }
        Update: {
          created_at?: string
          disease_id?: string | null
          dosage?: string
          frequency?: string
          id?: string
          name?: string
          reminder_enabled?: boolean | null
          time?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_medications_disease_id_fkey"
            columns: ["disease_id"]
            isOneToOne: false
            referencedRelation: "user_diseases"
            referencedColumns: ["id"]
          },
        ]
      }
      user_personality_results: {
        Row: {
          ai_analysis: string | null
          category_scores: Json | null
          created_at: string
          id: string
          level: string
          score: number
          suggested_diseases: Json | null
          user_id: string
        }
        Insert: {
          ai_analysis?: string | null
          category_scores?: Json | null
          created_at?: string
          id?: string
          level: string
          score: number
          suggested_diseases?: Json | null
          user_id: string
        }
        Update: {
          ai_analysis?: string | null
          category_scores?: Json | null
          created_at?: string
          id?: string
          level?: string
          score?: number
          suggested_diseases?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_weight_logs: {
        Row: {
          created_at: string
          id: string
          measured_on: string
          user_id: string
          weight_kg: number
        }
        Insert: {
          created_at?: string
          id?: string
          measured_on?: string
          user_id: string
          weight_kg: number
        }
        Update: {
          created_at?: string
          id?: string
          measured_on?: string
          user_id?: string
          weight_kg?: number
        }
        Relationships: []
      }
      user_reports: {
        Row: {
          admin_notes: string | null
          anonymized_at: string | null
          created_at: string
          id: string
          image_path: string | null
          reason: string
          reporter_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          target_doctor_id: string | null
          target_type: string
          target_user_id: string | null
          updated_at: string
        }
        Insert: {
          admin_notes?: string | null
          anonymized_at?: string | null
          created_at?: string
          id?: string
          image_path?: string | null
          reason: string
          reporter_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          target_doctor_id?: string | null
          target_type: string
          target_user_id?: string | null
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          anonymized_at?: string | null
          created_at?: string
          id?: string
          image_path?: string | null
          reason?: string
          reporter_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          target_doctor_id?: string | null
          target_type?: string
          target_user_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      doctors_public: {
        Row: {
          bio: string | null
          created_at: string | null
          id: string | null
          is_verified: boolean | null
          rating: number | null
          rating_count: number | null
          specialty: string | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          bio?: string | null
          created_at?: string | null
          id?: string | null
          is_verified?: boolean | null
          rating?: number | null
          rating_count?: number | null
          specialty?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          bio?: string | null
          created_at?: string | null
          id?: string | null
          is_verified?: boolean | null
          rating?: number | null
          rating_count?: number | null
          specialty?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      profiles_public: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          full_name: string | null
          id: string | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          full_name?: string | null
          id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          full_name?: string | null
          id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      delete_own_chat_message: {
        Args: { _message_id: string }
        Returns: { message_id: string; conversation_id: string; storage_path: string | null }[]
      }
      edit_own_chat_message: {
        Args: { _content: string; _message_id: string }
        Returns: Database["public"]["Tables"]["messages"]["Row"][]
      }
      edit_ask_me_turn: {
        Args: { _answer: string; _message_id: string; _question: string }
        Returns: Database["public"]["Tables"]["ask_me_history"]["Row"][]
      }
      record_first_aid_activity: {
        Args: { p_lesson_id: number | null }
        Returns: {
          current_streak: number
          last_active: string
          lesson_completed: boolean
          points: number
        }[]
      }
      get_first_aid_leaderboard: {
        Args: never
        Returns: {
          completed_lessons: number
          is_current_user: boolean
          learner_label: string
          points: number
          rank: number
          streak: number
        }[]
      }
      claim_first_aid_daily_mission: {
        Args: { p_answer: string }
        Returns: { points: number; current_streak: number; claimed: boolean }[]
      }
      claim_first_aid_game_xp: {
        Args: { p_activity_day: string; p_game_id: string }
        Returns: { points: number; current_streak: number; last_active: string; claimed: boolean; xp_awarded: number }[]
      }
      sync_first_aid_daily_mission: {
        Args: { p_mission_day: string }
        Returns: { points: number; current_streak: number; last_active: string; claimed: boolean }[]
      }
      save_first_aid_runner_record: {
        Args: { p_coins: number; p_rounds: number; p_score: number }
        Returns: { best_coins: number; best_rounds: number; best_score: number }[]
      }
      record_first_aid_simulator_progress: {
        Args: { p_lesson_id: number; p_mode: string }
        Returns: { decision_completed: boolean; sequence_completed: boolean }[]
      }
      get_public_site_stats: { Args: never; Returns: Json }
      get_community_stats: { Args: never; Returns: Json }
      get_doctors_public: {
        Args: never
        Returns: {
          bio: string
          created_at: string
          id: string
          is_verified: boolean
          rating: number
          rating_count: number
          specialty: string
          updated_at: string
          user_id: string
        }[]
      }
      get_doctor_profiles_public: {
        Args: never
        Returns: {
          avatar_url: string | null
          bio: string | null
          full_name: string | null
          id: string
          is_verified: boolean
          rating: number | null
          rating_count: number
          specialty: string
          user_id: string
          workplace_name: string | null
          workplace_type: string | null
        }[]
      }
      get_reportable_users: {
        Args: { p_search: string }
        Returns: {
          avatar_url: string | null
          full_name: string
          user_id: string
        }[]
      }
      create_user_report: {
        Args: {
          p_image_path?: string | null
          p_reason: string
          p_target_doctor_id: string | null
          p_target_type: string
          p_target_user_id: string | null
        }
        Returns: string
      }
      review_user_report: {
        Args: { p_admin_notes?: string | null; p_report_id: string; p_status: string }
        Returns: undefined
      }
      get_pending_doctors: {
        Args: never
        Returns: {
          bio: string | null
          created_at: string
          cv_url: string | null
          email: string | null
          full_name: string | null
          id: string
          is_verified: boolean | null
          specialty: string
          user_id: string
          verification_status: string | null
        }[]
      }
      get_doctor_requests: {
        Args: never
        Returns: {
          ai_cv_review: string | null
          bio: string | null
          created_at: string
          cv_url: string | null
          email: string | null
          full_name: string | null
          id: string
          is_verified: boolean | null
          portfolio_url: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          specialty: string
          verification_status: string | null
        }[]
      }
      review_doctor_verification_request: {
        Args: { _request_id: string; _approved: boolean; _reason?: string | null }
        Returns: undefined
      }
      submit_doctor_rating: {
        Args: { _doctor_id: string; _rating: number; _review?: string | null }
        Returns: undefined
      }
      get_profile_public: {
        Args: { profile_user_id: string }
        Returns: {
          avatar_url: string
          created_at: string
          full_name: string
          id: string
          updated_at: string
          user_id: string
        }[]
      }
      get_registered_users: {
        Args: never
        Returns: {
          created_at: string
          email: string
          full_name: string
          last_sign_in_at: string
          roles: string[]
          user_id: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["user_role"]
          _user_id: string
        }
        Returns: boolean
      }
      can_chat: { Args: { _conversation_id: string; _user_id: string }; Returns: boolean }
      get_doctor_busy_slots_v2: {
        Args: { _doctor_id: string }
        Returns: { starts_at: string; ends_at: string; status: string }[]
      }
      request_doctor_booking: { Args: { _doctor_id: string; _starts_at: string }; Returns: string }
      is_user_banned: { Args: { _user_id: string }; Returns: boolean }
      request_doctor_role: { Args: { p_user_id: string }; Returns: boolean }
    }
    Enums: {
      user_role: "user" | "doctor" | "admin"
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
    Enums: {
      user_role: ["user", "doctor", "admin"],
    },
  },
} as const
