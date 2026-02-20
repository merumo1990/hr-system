import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://hkqdymdvkfxhchvkslyo.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrcWR5bWR2a2Z4aGNodmtzbHlvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzEyNjE0NTksImV4cCI6MjA4NjgzNzQ1OX0.x4aWsD4f-p1pk_dSeqFt8FK427fshnWsI3S48va7lY0'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)