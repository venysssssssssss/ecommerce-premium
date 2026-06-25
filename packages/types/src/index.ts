// ============================================================
// FAST SHOPPING — Shared Types
// ============================================================

// ---- Enums ----

export enum ProductStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  ARCHIVED = 'archived',
}

export enum ProductCondition {
  NEW = 'new',
  SEMINEW = 'seminovo',
  DISPLAY = 'vitrine',
  OPEN_BOX = 'open_box',
  UNLOCKED = 'desbloqueado',
}

export enum OrderStatus {
  PENDING_PAYMENT = 'pending_payment',
  PAYMENT_UNDER_REVIEW = 'payment_under_review',
  PAID = 'paid',
  CONFIRMED = 'confirmed',
  PICKING = 'picking',
  READY_FOR_PICKUP = 'ready_for_pickup',
  SHIPPED = 'shipped',
  OUT_FOR_DELIVERY = 'out_for_delivery',
  DELIVERED = 'delivered',
  CANCELED = 'canceled',
  REFUNDED = 'refunded',
  RETURN_REQUESTED = 'return_requested',
  RETURNED = 'returned',
  FAILED = 'failed',
}

export enum PaymentMethod {
  PIX = 'pix',
  CASH_ON_DELIVERY = 'cash_on_delivery',
  PICKUP_PAYMENT = 'pickup_payment',
  PAYMENT_LINK = 'payment_link',
}

export enum ShippingMethod {
  STORE_PICKUP = 'store_pickup',
  LOCAL_DELIVERY = 'local_delivery',
  DELIVERY = 'delivery',
}

export enum PromotionType {
  PERCENTAGE_DISCOUNT = 'percentage_discount',
  FIXED_DISCOUNT = 'fixed_discount',
  FREE_SHIPPING = 'free_shipping',
  BUY_X_GET_Y = 'buy_x_get_y',
}

// ---- Catalog ----

export interface Brand {
  id: string;
  name: string;
  slug: string;
  description?: string;
  logo_url?: string;
  is_active: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image_url?: string;
  parent_id: string | null;
  sort_order: number;
  seo_title?: string;
  seo_description?: string;
}

export interface ProductImage {
  id: string;
  url: string;
  alt_text: string;
  sort_order: number;
  is_primary: boolean;
}

export interface FlashPixCampaign {
  id: string;
  name: string;
  discount_percent: number;
  discounted_price: number;
  coupon_code: string;
  ends_at: string;
}

export interface ProductVariant {
  id: string;
  sku: string;
  name: string;
  color: string;
  storage: string;
  ram: string;
  condition: ProductCondition;
  price: number;
  promotional_price: number | null;
  cost_price?: number | null;
  weight_grams: number;
  is_active: boolean;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  short_description: string;
  description: string;
  status: ProductStatus;
  is_featured: boolean;
  tags: string[];
  seo_title: string;
  seo_description: string;
  og_image_url: string;
  warranty: string;
  accessories_included: string;
  invoice_available: boolean;
  battery_health?: number | null;
  model_compatible: string;
  material: string;
  protection_type: string;
  reinforced_edge: boolean;
  brand: Brand | null;
  category: Category | null;
  min_price: number;
  min_promotional_price: number | null;
  flash_pix?: FlashPixCampaign | null;
  total_stock: number;
  variants: ProductVariant[];
  images: ProductImage[];
  created_at: string;
  updated_at: string;
}

// ---- Cart ----

export interface CartItem {
  id: string;
  variant_id: string | null;
  product_id: string | null;
  product_name: string;
  variant_name: string;
  sku: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  image_url: string;
}

export interface ShippingOption {
  service: string;
  carrier: string;
  cost: number;
  days: number;
}

export interface Cart {
  id: string;
  session_id: string;
  customer_id: string | null;
  subtotal: number;
  discount: number;
  shipping_cost: number;
  shipping_days?: number;
  shipping_service?: string | null;
  total: number;
  coupon_code: string | null;
  item_count: number;
  items: CartItem[];
  created_at: string;
  updated_at: string;
  expires_at?: string | null;
  shipping_options?: ShippingOption[];
  shipping_free_applied?: boolean;
}

export interface SharedCart {
  token: string;
  source: string;
  expires_at: string;
  cart: Cart;
  share_url: string;
  checkout_url: string;
  message: string;
  whatsapp_url: string;
}

// ---- Orders ----

export interface OrderItem {
  id: string;
  product_name: string;
  variant_name: string;
  sku: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  image_url: string;
}

export interface OrderAddress {
  id: string;
  type: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  zip_code: string;
  recipient_name: string;
  recipient_phone: string;
}

export interface OrderPayment {
  id: string;
  method: PaymentMethod;
  amount: number;
  status: string;
  pix_code: string | null;
  pix_qr_code_url?: string;
  paid_at: string | null;
}

export interface OrderStatusHistoryItem {
  id: string;
  old_status: string;
  new_status: string;
  note: string;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  shipping_cost: number;
  total: number;
  coupon_code: string | null;
  shipping_method: ShippingMethod;
  tracking_code: string | null;
  notes: string | null;
  items: OrderItem[];
  addresses: OrderAddress[];
  payments: OrderPayment[];
  status_history: OrderStatusHistoryItem[];
  created_at: string;
  updated_at: string;
}

// ---- Promotions ----

export interface Promotion {
  id: string;
  name: string;
  description: string;
  type: PromotionType;
  discount_value: number;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  priority: number;
  stackable: boolean;
  usage_limit_total: number;
  usage_limit_per_customer: number;
  min_cart_total: number;
  eligible_product_ids: string[];
  eligible_category_ids: string[];
  eligible_brand_ids: string[];
  coupon_code: string;
  usage_count: number;
  created_at: string;
}

export interface Coupon {
  id: string;
  code: string;
  promotion_id: string;
  redemption_count: number;
  max_redemptions: number;
  created_at: string;
}

// ---- API ----

export interface PaginationMeta {
  page: number;
  per_page: number;
  total: number;
  total_pages?: number;
}

export interface ApiResponse<T> {
  data: T;
  meta?: PaginationMeta;
}

export interface ListResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

// ---- Admin ----

export interface AdminProductListItem {
  id: string;
  name: string;
  slug: string;
  status: ProductStatus;
  is_featured: boolean;
  category: { id: string; name: string } | null;
  brand: { id: string; name: string } | null;
  min_price: number;
  total_stock: number;
  variant_count: number;
  primary_image_url?: string | null;
  created_at: string;
}

export interface AdminOrderListItem {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  status: OrderStatus;
  total: number;
  shipping_method: ShippingMethod;
  item_count: number;
  created_at: string;
}

export interface DashboardStats {
  products_total: number;
  products_published: number;
  orders_total: number;
  orders_pending: number;
}

// ---- Checkout ----

export interface CustomerInfo {
  name: string;
  email: string;
  phone: string;
}

export interface ShippingInfo {
  method: ShippingMethod;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  zip_code?: string;
  recipient_name?: string;
  recipient_phone?: string;
}

export interface CheckoutCompleteResponse {
  order_id: string;
  order_number: string;
  status: OrderStatus;
  total: number;
  payment_method: PaymentMethod;
  pix_code: string | null;
  pix_qr_code_url: string | null;
  boleto_url: string | null;
  redirect_url: string | null;
  expires_at?: string | null;
  created_at: string;
}

// ---- Reviews ----

export interface Review {
  id: string;
  product_id: string;
  user_id: string;
  user_name: string;
  rating: number;
  title: string;
  comment: string;
  is_approved: boolean;
  created_at: string;
}

// ---- Audit ----

export interface AuditLogEntry {
  id: string;
  user_name: string;
  user_email: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown> | null;
  ip_address: string;
  created_at: string;
}
