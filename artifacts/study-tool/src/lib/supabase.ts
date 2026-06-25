import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL?.startsWith('http')
    ? import.meta.env.VITE_SUPABASE_URL
    : 'https://rftdgcxiqrpaauluzpis.supabase.co';

const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY?.startsWith('eyJ')
    ? import.meta.env.VITE_SUPABASE_ANON_KEY
    : 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJmdGRnY3hpcXJwYWF1bHV6cGlzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE1MjczMzcsImV4cCI6MjA5NzEwMzMzN30.Ex8O_v_Fr9k6717x8qsUde_CMC_U5ZX1e69_CMVrMDY';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
