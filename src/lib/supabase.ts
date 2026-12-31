import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface WorkDay {
  id: string;
  work_date: string;
  route_percent: number;
  my_earning: number;
  helper_amount: number;
  helper_paid: boolean;
  with_helper: boolean;
  total_packages: number;
  successful_deliveries: number;
  route_number: string | null;
  total_km: number;
  excess_km: number;
  notes: string | null;
  created_at: string;
}

export interface Expense {
  id: string;
  expense_date: string;
  description: string;
  amount: number;
  category: string;
  kind: 'despesa' | 'receita';
  created_at: string;
}

export interface HelperPayment {
  id: string;
  payment_date: string;
  amount: number;
  notes: string | null;
  created_at: string;
}

export async function pingKeepalive() {
  const { error } = await supabase
    .from('keepalive')
    .update({ last_ping: new Date().toISOString() })
    .eq('id', 1);
  if (error) throw error;
}
