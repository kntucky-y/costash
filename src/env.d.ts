declare namespace App {
  interface Locals {
    supabase: import("./lib/supabase/clients").UserClient;
    /** Null when signed out. */
    user: { id: string; email: string } | null;
  }
}
