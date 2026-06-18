export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  compare_at_price?: number;
  sku: string;
  barcode?: string;
  stock_quantity: number;
  min_stock: number;
  category_id?: string;
  brand_id?: string;
  images: ProductImage[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductImage {
  id: string;
  url: string;
  alt?: string;
  position: number;
}

export interface ProductListItem {
  id: string;
  name: string;
  sku: string;
  price: number;
  stock_quantity: number;
  image_url?: string;
  category_name?: string;
  brand_name?: string;
  is_active: boolean;
}
