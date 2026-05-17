"""Seed data for Thuram Cell — Realistic data for development and testing."""

from __future__ import annotations

import asyncio
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import uuid4

from apps.api.src.core.config import settings
from apps.api.src.infrastructure.db.models import (
    Brand,
    Category,
    Entitlement,
    FeatureFlag,
    InventoryLevel,
    Plan,
    Product,
    ProductVariant,
    Promotion,
    StockLocation,
    Store,
    Subscription,
    Tenant,
    TenantMember,
    User,
)
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine


async def seed() -> None:
    engine = create_async_engine(settings.database_url)
    session_factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with session_factory() as session:
        # Clean existing data — truncate all tables from models
        from apps.api.src.infrastructure.db.models import Base

        table_names = ", ".join(Base.metadata.tables.keys())
        await session.execute(text(f"TRUNCATE {table_names} CASCADE"))
        await session.commit()
        print("🌱 Seeding Thuram Cell database...")

        # --- Admin User ---
        admin = User(
            id=uuid4(),
            name="Admin Thuram",
            email=settings.admin_email,
            hashed_password="$2b$12$tNZXAw5Y0cgm/gvgBxxO2O0w7T2CNHu5FChhnLGlu83c0DmoZsKx.",  # Admin@2026!
            is_active=True,
            is_admin=True,
            role="admin",
        )
        session.add(admin)
        print(f"  ✅ Admin user: {settings.admin_email} / Admin@2026!")

        # --- Stock Location ---
        main_location = StockLocation(
            id=uuid4(),
            name="Loja Principal",
            code="MAIN",
            store_id=None,  # assigned after SaaS block
            is_active=True,
        )
        session.add(main_location)

        secondary_location = StockLocation(
            id=uuid4(),
            name="Depósito",
            code="DEPO",
            store_id=None,
            is_active=True,
        )
        session.add(secondary_location)

        # --- SaaS: Tenant & Store (must be created before brands/categories for FK) ---
        thuram_tenant = Tenant(
            id=uuid4(),
            name="Thuram Cell",
            slug="thuram-cell",
            is_active=True,
        )
        session.add(thuram_tenant)
        await session.flush()

        thuram_store = Store(
            id=uuid4(),
            tenant_id=thuram_tenant.id,
            name="Thuram Cell Store",
            slug=settings.store_slug,
            domain="thuramcell.com.br",
            currency="BRL",
            timezone="America/Sao_Paulo",
            is_active=True,
        )
        session.add(thuram_store)
        await session.flush()  # ensure store row exists for FK references
        print(f"  ✅ Tenant: {thuram_tenant.name} (slug: {thuram_tenant.slug})")
        print(f"  ✅ Store: {thuram_store.name} (slug: {thuram_store.slug})")

        # --- Tenant Membership ---
        member = TenantMember(
            id=uuid4(),
            tenant_id=thuram_tenant.id,
            user_id=admin.id,
            role="owner",
            permissions="*",
        )
        session.add(member)
        print("  ✅ TenantMember: admin as owner")

        # Backfill store_id on stock locations
        main_location.store_id = thuram_store.id
        secondary_location.store_id = thuram_store.id
        await session.flush()

        # --- Brands ---
        brands_data = [
            ("Apple", "apple", "iPhone, iPad, MacBook e acessórios"),
            ("Samsung", "samsung", "Galaxy, tablets e wearables"),
            ("Xiaomi", "xiaomi", "Smartphones e dispositivos inteligentes"),
            ("Motorola", "motorola", "Smartphones Moto G, Edge e Razr"),
            ("Generic", "generic", "Acessórios universais"),
        ]
        brands = {}
        for name, slug, desc in brands_data:
            b = Brand(
                id=uuid4(),
                store_id=thuram_store.id,
                name=name,
                slug=slug,
                description=desc,
                is_active=True,
            )
            session.add(b)
            brands[slug] = b
        print(f"  ✅ {len(brands_data)} brands")

        # --- Categories ---
        categories_data = [
            ("Celulares", "celulares", "Smartphones novos e seminovos", 0),
            ("Capinhas", "capinhas", "Capas e capinhas de proteção", 1),
            ("Películas", "peliculas", "Películas de vidro e hidrogel", 2),
            ("Carregadores", "carregadores", "Carregadores turbo e rápidos", 3),
            ("Cabos", "cabos", "Cabos USB-C, Lightning e micro USB", 4),
            ("Fones", "fones", "Fones Bluetooth e com fio", 5),
            ("Suportes", "suportes", "Suportes veiculares e de mesa", 6),
            ("Acessórios", "acessorios", "Acessórios diversos para dispositivos", 7),
            ("Ofertas", "ofertas", "Produtos em promoção especial", 8),
        ]
        categories = {}
        for name, slug, desc, order in categories_data:
            c = Category(
                id=uuid4(),
                store_id=thuram_store.id,
                name=name,
                slug=slug,
                description=desc,
                sort_order=order,
                is_active=True,
            )
            session.add(c)
            categories[slug] = c
        print(f"  ✅ {len(categories_data)} categories")

        await session.flush()

        # --- Products ---
        products_to_create = [
            {
                "name": "iPhone 11 128GB Seminovo",
                "slug": "iphone-11-128gb-seminovo",
                "short_description": 'iPhone 11 com 128GB, tela 6.1", câmera dupla 12MP, Face ID, bateria acima de 85%.',
                "description": "iPhone 11 em excelente estado de conservação. Tela Liquid Retina HD de 6.1 polegadas, chip A13 Bionic, câmera dupla de 12MP (ultra-angular e wide), Face ID, resistência à água IP68. Bateria com saúde acima de 85%. Acompanha carregador e cabo.",
                "brand_slug": "apple",
                "category_slug": "celulares",
                "is_featured": True,
                "warranty": "3 meses de garantia",
                "accessories_included": "Carregador, cabo Lightning",
                "invoice_available": True,
                "battery_health": 87,
                "tags": "iphone,apple,seminovo,128gb",
                "variants": [
                    {
                        "sku": "IP11-128-PRETO-SN",
                        "name": "iPhone 11 128GB - Preto",
                        "color": "Preto",
                        "storage": "128GB",
                        "condition": "seminovo",
                        "price": 1899.00,
                        "promo_price": 1699.00,
                        "stock": 5,
                    },
                    {
                        "sku": "IP11-128-BRANCO-SN",
                        "name": "iPhone 11 128GB - Branco",
                        "color": "Branco",
                        "storage": "128GB",
                        "condition": "seminovo",
                        "price": 1899.00,
                        "promo_price": None,
                        "stock": 3,
                    },
                ],
            },
            {
                "name": "Samsung Galaxy A15 128GB",
                "slug": "samsung-galaxy-a15-128gb",
                "short_description": 'Galaxy A15 com 128GB, 4GB RAM, tela Super AMOLED 6.5", câmera tripla 50MP.',
                "description": 'Samsung Galaxy A15 com tela Super AMOLED de 6.5", processador MediaTek Helio G99, 4GB RAM, 128GB de armazenamento expansível, câmera tripla de 50MP + 5MP + 2MP, bateria de 5000mAh, carregamento rápido 25W, Android 14, Dual SIM.',
                "brand_slug": "samsung",
                "category_slug": "celulares",
                "is_featured": True,
                "warranty": "1 ano de garantia Samsung",
                "accessories_included": "Carregador, cabo USB-C, fone",
                "invoice_available": True,
                "tags": "samsung,galaxy,android,128gb",
                "variants": [
                    {
                        "sku": "A15-128-AZUL",
                        "name": "Galaxy A15 - Azul",
                        "color": "Azul",
                        "storage": "128GB",
                        "ram": "4GB",
                        "condition": "new",
                        "price": 1099.00,
                        "promo_price": 999.00,
                        "stock": 10,
                    },
                    {
                        "sku": "A15-128-PRETO",
                        "name": "Galaxy A15 - Preto",
                        "color": "Preto",
                        "storage": "128GB",
                        "ram": "4GB",
                        "condition": "new",
                        "price": 1099.00,
                        "promo_price": None,
                        "stock": 8,
                    },
                ],
            },
            {
                "name": "Xiaomi Redmi Note 13 256GB",
                "slug": "xiaomi-redmi-note-13-256gb",
                "short_description": "Redmi Note 13 com 256GB, 8GB RAM, tela AMOLED 120Hz, câmera 108MP.",
                "description": 'Xiaomi Redmi Note 13 com tela AMOLED de 6.67" 120Hz, Snapdragon 685, 8GB RAM, 256GB de armazenamento, câmera principal de 108MP, bateria 5000mAh com carregamento rápido 33W, MIUI 14 baseado no Android 13.',
                "brand_slug": "xiaomi",
                "category_slug": "celulares",
                "is_featured": True,
                "warranty": "1 ano de garantia",
                "accessories_included": "Carregador, cabo USB-C, capa protetora",
                "invoice_available": True,
                "tags": "xiaomi,redmi,android,256gb",
                "variants": [
                    {
                        "sku": "RN13-256-PRETO",
                        "name": "Redmi Note 13 - Preto",
                        "color": "Preto",
                        "storage": "256GB",
                        "ram": "8GB",
                        "condition": "new",
                        "price": 1499.00,
                        "promo_price": 1299.00,
                        "stock": 7,
                    },
                ],
            },
            {
                "name": "Capinha Anti-impacto iPhone 11",
                "slug": "capinha-anti-impacto-iphone-11",
                "short_description": "Capinha com proteção anti-impacto, bordas reforçadas e design premium.",
                "description": "Capinha de proteção anti-impacto para iPhone 11. Material TPU de alta qualidade com bordas reforçadas, proteção contra quedas de até 2 metros, design slim com acabamento premium, recortes precisos para todos os botões e conectores.",
                "brand_slug": "generic",
                "category_slug": "capinhas",
                "is_featured": False,
                "warranty": "30 dias",
                "model_compatible": "iPhone 11",
                "material": "TPU + Policarbonato",
                "protection_type": "Anti-impacto",
                "reinforced_edge": True,
                "tags": "capinha,iphone,proteção,capa",
                "variants": [
                    {
                        "sku": "CAP-IP11-PRETO",
                        "name": "Capinha Anti-impacto iPhone 11 - Preta",
                        "color": "Preta",
                        "condition": "new",
                        "price": 49.90,
                        "promo_price": None,
                        "stock": 30,
                    },
                    {
                        "sku": "CAP-IP11-TRANS",
                        "name": "Capinha Anti-impacto iPhone 11 - Transparente",
                        "color": "Transparente",
                        "condition": "new",
                        "price": 44.90,
                        "promo_price": None,
                        "stock": 25,
                    },
                    {
                        "sku": "CAP-IP11-DOURADO",
                        "name": "Capinha Anti-impacto iPhone 11 - Dourada",
                        "color": "Dourada",
                        "condition": "new",
                        "price": 54.90,
                        "promo_price": None,
                        "stock": 15,
                    },
                ],
            },
            {
                "name": "Película 3D Vidro iPhone 13",
                "slug": "pelicula-3d-vidro-iphone-13",
                "short_description": "Película de vidro temperado 3D com cobertura total, 9H de dureza.",
                "description": "Película de vidro temperado 3D para iPhone 13. Cobertura total edge-to-edge, dureza 9H, camada oleofóbica anti-impressão digital, transparência cristalina, fácil instalação sem bolhas, kit de instalação incluso.",
                "brand_slug": "generic",
                "category_slug": "peliculas",
                "is_featured": False,
                "warranty": "7 dias",
                "model_compatible": "iPhone 13",
                "material": "Vidro Temperado",
                "protection_type": "3D Full Coverage",
                "tags": "pelicula,vidro,iphone,proteção",
                "variants": [
                    {
                        "sku": "PEL-IP13-VIDRO",
                        "name": "Película 3D iPhone 13",
                        "color": "Transparente",
                        "condition": "new",
                        "price": 29.90,
                        "promo_price": 24.90,
                        "stock": 50,
                    },
                ],
            },
            {
                "name": "Cabo USB-C Turbo 1.5m",
                "slug": "cabo-usb-c-turbo-1-5m",
                "short_description": "Cabo USB-C para USB-C com carregamento turbo de até 60W, 1.5 metros.",
                "description": "Cabo USB-C para USB-C com suporte a carregamento rápido de até 60W. Compatível com Samsung, Xiaomi, Motorola e outros dispositivos USB-C. Comprimento de 1.5 metros, revestimento em nylon trançado, conectores reforçados, data sync.",
                "brand_slug": "generic",
                "category_slug": "cabos",
                "is_featured": False,
                "warranty": "90 dias",
                "material": "Nylon Trançado",
                "tags": "cabo,usb-c,carregamento,turbo",
                "variants": [
                    {
                        "sku": "CAB-USBC-1.5M",
                        "name": "Cabo USB-C Turbo 1.5m",
                        "color": "Preto",
                        "condition": "new",
                        "price": 34.90,
                        "promo_price": None,
                        "stock": 40,
                    },
                ],
            },
            {
                "name": "Carregador Turbo 20W USB-C",
                "slug": "carregador-turbo-20w-usb-c",
                "short_description": "Carregador de parede 20W com porta USB-C, carregamento rápido.",
                "description": "Carregador de parede turbo 20W com porta USB-C. Compatível com Quick Charge 3.0 e Power Delivery, proteção contra superaquecimento, curto-circuito e sobrecarga. Design compacto, ideal para uso diário.",
                "brand_slug": "generic",
                "category_slug": "carregadores",
                "is_featured": True,
                "warranty": "6 meses",
                "tags": "carregador,turbo,20w,usb-c",
                "variants": [
                    {
                        "sku": "CARR-20W-BRANCO",
                        "name": "Carregador 20W - Branco",
                        "color": "Branco",
                        "condition": "new",
                        "price": 59.90,
                        "promo_price": 44.90,
                        "stock": 35,
                    },
                    {
                        "sku": "CARR-20W-PRETO",
                        "name": "Carregador 20W - Preto",
                        "color": "Preto",
                        "condition": "new",
                        "price": 59.90,
                        "promo_price": None,
                        "stock": 30,
                    },
                ],
            },
            {
                "name": "Fone Bluetooth TWS Premium",
                "slug": "fone-bluetooth-tws-premium",
                "short_description": "Fone Bluetooth 5.3 True Wireless com cancelamento de ruído e case de carregamento.",
                "description": "Fone Bluetooth True Wireless Stereo com Bluetooth 5.3, cancelamento de ruído ativo (ANC), drivers de 13mm, autonomia de 6h + 24h com case de carregamento, resistência IPX5, controle touch, carregamento USB-C. Áudio premium com graves potentes.",
                "brand_slug": "generic",
                "category_slug": "fones",
                "is_featured": True,
                "warranty": "3 meses",
                "tags": "fone,bluetooth,tws,sem-fio",
                "variants": [
                    {
                        "sku": "FONE-TWS-PRETO",
                        "name": "Fone TWS Premium - Preto",
                        "color": "Preto",
                        "condition": "new",
                        "price": 149.90,
                        "promo_price": 129.90,
                        "stock": 20,
                    },
                    {
                        "sku": "FONE-TWS-BRANCO",
                        "name": "Fone TWS Premium - Branco",
                        "color": "Branco",
                        "condition": "new",
                        "price": 149.90,
                        "promo_price": None,
                        "stock": 15,
                    },
                ],
            },
            {
                "name": "Suporte Veicular Magnético",
                "slug": "suporte-veicular-magnetico",
                "short_description": "Suporte veicular magnético universal para celular, fixação no painel ou ventoinha.",
                "description": "Suporte veicular magnético universal compatível com todos os smartphones. Fixação dupla: ventosa para painel e clip para ventoinha. Ímãs de neodímio de alta potência, rotação 360°, instalação sem ferramentas. Ideal para GPS, Uber e uso diário.",
                "brand_slug": "generic",
                "category_slug": "suportes",
                "is_featured": False,
                "warranty": "30 dias",
                "tags": "suporte,veicular,magnetico,carro",
                "variants": [
                    {
                        "sku": "SUP-VEIC-PRETO",
                        "name": "Suporte Veicular - Preto",
                        "color": "Preto",
                        "condition": "new",
                        "price": 39.90,
                        "promo_price": None,
                        "stock": 25,
                    },
                ],
            },
            {
                "name": "Capinha Transparente Samsung A15",
                "slug": "capinha-transparente-samsung-a15",
                "short_description": "Capinha transparente em TPU cristal, proteção anti-amarelamento.",
                "description": "Capinha transparente para Samsung Galaxy A15. Material TPU cristalino com tecnologia anti-amarelamento UV, proteção contra impactos leves, bordas com grip antiderrapante, design ultrafino que preserva o visual original do aparelho.",
                "brand_slug": "generic",
                "category_slug": "capinhas",
                "is_featured": False,
                "warranty": "30 dias",
                "model_compatible": "Samsung A15",
                "material": "TPU Cristal",
                "protection_type": "Anti-amarelamento",
                "tags": "capinha,transparente,samsung,capa",
                "variants": [
                    {
                        "sku": "CAP-A15-TRANS",
                        "name": "Capinha Transparente A15",
                        "color": "Transparente",
                        "condition": "new",
                        "price": 34.90,
                        "promo_price": None,
                        "stock": 40,
                    },
                ],
            },
        ]

        for pdata in products_to_create:
            product = Product(
                id=uuid4(),
                store_id=thuram_store.id,
                name=pdata["name"],
                slug=pdata["slug"],
                short_description=pdata["short_description"],
                description=pdata["description"],
                brand_id=brands[pdata["brand_slug"]].id,
                category_id=categories[pdata["category_slug"]].id,
                status="published",
                is_featured=pdata.get("is_featured", False),
                tags=pdata.get("tags", ""),
                seo_title=pdata["name"],
                seo_description=pdata["short_description"],
                warranty=pdata.get("warranty", ""),
                accessories_included=pdata.get("accessories_included", ""),
                invoice_available=pdata.get("invoice_available", False),
                battery_health=pdata.get("battery_health"),
                model_compatible=pdata.get("model_compatible", ""),
                material=pdata.get("material", ""),
                protection_type=pdata.get("protection_type", ""),
                reinforced_edge=pdata.get("reinforced_edge", False),
            )
            session.add(product)
            await session.flush()

            for vdata in pdata["variants"]:
                variant = ProductVariant(
                    id=uuid4(),
                    product_id=product.id,
                    sku=vdata["sku"],
                    name=vdata["name"],
                    color=vdata.get("color", ""),
                    storage=vdata.get("storage", ""),
                    ram=vdata.get("ram", ""),
                    condition=vdata.get("condition", "new"),
                    price=Decimal(str(vdata["price"])),
                    promotional_price=Decimal(str(vdata["promo_price"]))
                    if vdata.get("promo_price")
                    else None,
                    weight_grams=vdata.get("weight_grams", 0),
                    is_active=True,
                )
                session.add(variant)
                await session.flush()

                # Add inventory
                inventory = InventoryLevel(
                    id=uuid4(),
                    variant_id=variant.id,
                    location_id=main_location.id,
                    quantity=vdata.get("stock", 0),
                    reserved_quantity=0,
                )
                session.add(inventory)

        print(f"  ✅ {len(products_to_create)} products with variants and inventory")

        # --- Promotions ---
        now = datetime.now(UTC)
        promotions_data = [
            {
                "name": "Abertura - 10% OFF primeira compra",
                "description": "Cupom de 10% de desconto para primeira compra na Thuram Cell",
                "type": "percentage_discount",
                "discount_value": 10.0,
                "coupon_code": "THURAM10",
                "starts_at": now,
                "ends_at": now + timedelta(days=90),
                "min_cart_total": 50.0,
                "usage_limit_per_customer": 1,
                "is_active": True,
            },
            {
                "name": "Frete grátis acima de R$200",
                "description": "Frete grátis para pedidos acima de R$200",
                "type": "free_shipping",
                "discount_value": 0,
                "coupon_code": "FRETEGRATIS",
                "starts_at": now,
                "ends_at": now + timedelta(days=180),
                "min_cart_total": 200.0,
                "is_active": True,
            },
            {
                "name": "Celulares em oferta - até 15% OFF",
                "description": "Desconto de 15% em todos os celulares",
                "type": "percentage_discount",
                "discount_value": 15.0,
                "coupon_code": "CELULAR15",
                "starts_at": now,
                "ends_at": now + timedelta(days=30),
                "min_cart_total": 0,
                "is_active": True,
                "eligible_category_ids": str(categories["celulares"].id),
            },
            {
                "name": "Acessórios - 5% OFF",
                "description": "5% de desconto em acessórios",
                "type": "percentage_discount",
                "discount_value": 5.0,
                "coupon_code": "THURAM5",
                "starts_at": now,
                "ends_at": now + timedelta(days=60),
                "min_cart_total": 0,
                "is_active": True,
            },
        ]

        for pdata in promotions_data:
            promo = Promotion(
                id=uuid4(),
                store_id=thuram_store.id,
                name=pdata["name"],
                description=pdata["description"],
                type=pdata["type"],
                discount_value=Decimal(str(pdata["discount_value"])),
                coupon_code=pdata["coupon_code"],
                starts_at=pdata["starts_at"],
                ends_at=pdata["ends_at"],
                min_cart_total=Decimal(str(pdata["min_cart_total"])),
                usage_limit_total=pdata.get("usage_limit_total", 0),
                usage_limit_per_customer=pdata.get("usage_limit_per_customer", 0),
                eligible_category_ids=pdata.get("eligible_category_ids", ""),
                is_active=pdata["is_active"],
                created_by=admin.id,
            )
            session.add(promo)

        print(f"  ✅ {len(promotions_data)} promotions/coupons")

        # --- Plans ---
        plans_data = [
            {
                "name": "Starter",
                "slug": "starter",
                "price_monthly": 97,
                "price_yearly": 970,
                "description": "Até 1.000 produtos, 1 loja, suporte por email",
                "features": '{"max_products": 1000, "max_stores": 1, "max_users": 3, "analytics": false, "custom_domain": false}',
            },
            {
                "name": "Pro",
                "slug": "pro",
                "price_monthly": 297,
                "price_yearly": 2970,
                "description": "Até 10.000 produtos, 3 lojas, suporte prioritário, analytics",
                "features": '{"max_products": 10000, "max_stores": 3, "max_users": 10, "analytics": true, "custom_domain": true}',
            },
            {
                "name": "Enterprise",
                "slug": "enterprise",
                "price_monthly": 997,
                "price_yearly": 9970,
                "description": "Produtos ilimitados, lojas ilimitadas, suporte 24/7, white-label",
                "features": '{"max_products": -1, "max_stores": -1, "max_users": -1, "analytics": true, "custom_domain": true, "white_label": true}',
            },
        ]
        plans = {}
        for pdata in plans_data:
            plan = Plan(**pdata)
            session.add(plan)
            plans[pdata["slug"]] = plan
        print(f"  ✅ {len(plans_data)} plans")
        await session.flush()  # ensure plan rows exist for FK references

        # --- Subscription: Thuram Cell on Pro plan ---
        sub = Subscription(
            id=uuid4(),
            tenant_id=thuram_tenant.id,
            plan_id=plans["pro"].id,
            status="active",
            starts_at=datetime.now(UTC),
            ends_at=None,
            auto_renew=True,
        )
        session.add(sub)
        await session.flush()  # ensure subscription row exists for FK references

        # --- Entitlements ---
        entitlements_data = [
            {"feature_key": "max_products", "max_value": 10000, "current_value": 0},
            {"feature_key": "max_stores", "max_value": 3, "current_value": 1},
            {"feature_key": "max_users", "max_value": 10, "current_value": 1},
            {"feature_key": "max_orders_per_month", "max_value": 5000, "current_value": 0},
        ]
        for edata in entitlements_data:
            entitlement = Entitlement(
                id=uuid4(),
                subscription_id=sub.id,
                **edata,
            )
            session.add(entitlement)
        print("  ✅ Subscription: Pro plan (active, auto-renew)")
        print(f"  ✅ {len(entitlements_data)} entitlements")

        # --- Feature Flags ---
        flags_data = [
            ("checkout_pix", True, "{}"),
            ("checkout_card", False, "{}"),
            ("checkout_boleto", False, "{}"),
            ("abandoned_cart_recovery", True, "{}"),
            ("multi_currency", False, "{}"),
        ]
        for flag_key, enabled, rules in flags_data:
            ff = FeatureFlag(
                id=uuid4(),
                tenant_id=thuram_tenant.id,
                flag_key=flag_key,
                enabled=enabled,
                rules=rules,
            )
            session.add(ff)
        print(f"  ✅ {len(flags_data)} feature flags")

        await session.commit()
        print("\n✨ Seed complete!")
        print("=" * 50)
        print("Admin login:")
        print(f"  Email: {settings.admin_email}")
        print("  Senha: Admin@2026!")
        print("\nCupons ativos:")
        for p in promotions_data:
            print(f"  {p['coupon_code']}: {p['name']}")
        print("=" * 50)


if __name__ == "__main__":
    asyncio.run(seed())
