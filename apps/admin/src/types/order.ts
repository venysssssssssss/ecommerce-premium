export type OrderStatus = 'pending_payment' | 'paid' | 'processing' | 'shipped' | 'delivered' | 'canceled' | 'refunded';

export interface Order {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  status: OrderStatus;
  total: number;
  subtotal: number;
  discount: number;
  shipping_cost: number;
  items: OrderItem[];
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  product_id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  total: number;
}

export interface OrderListItem {
  id: string;
  order_number: string;
  customer_name: string;
  status: OrderStatus;
  total: number;
  created_at: string;
}
