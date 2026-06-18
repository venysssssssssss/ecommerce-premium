export interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  orders_count: number;
  total_spent: number;
  last_order_at?: string;
  created_at: string;
}
