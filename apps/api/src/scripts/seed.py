"""Seed data for FastShopping — realistic data for development and testing."""

from __future__ import annotations

import asyncio
import json
from copy import deepcopy
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any
from uuid import uuid4

from apps.api.src.core.config import settings
from apps.api.src.domain.plans import ensure_default_plans
from apps.api.src.domain.stores.schemas import (
    DEFAULT_STORE_SETTINGS,
    theme_config_for_template,
)
from apps.api.src.infrastructure.db.models import (
    Brand,
    Category,
    CustomerConsent,
    Entitlement,
    FeatureFlag,
    InventoryLevel,
    Order,
    OrderAddress,
    OrderItem,
    OrderPayment,
    OrderStatusHistory,
    Product,
    ProductImage,
    ProductVariant,
    Promotion,
    Review,
    StockLocation,
    Store,
    Subscription,
    Tenant,
    TenantMember,
    User,
)
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

DEMO_STORE_SPECS: list[dict[str, Any]] = [
    {
        "name": "Conecta Cell Assistência",
        "slug": "demo-celulares-assistencia",
        "domain": "conectacell.demo.br",
        "template": "hangar",
        "segment": "Celulares e assistência técnica",
        "whatsapp": "+55 (11) 98765-4321",
        "origin_zip": "01001-000",
        "categories": [
            {"name": "Celulares", "slug": "celulares", "description": "Aparelhos novos e seminovos revisados."},
            {"name": "Assistência", "slug": "assistencia", "description": "Serviços rápidos com garantia."},
            {"name": "Acessórios", "slug": "acessorios", "description": "Capinhas, películas e carregadores."},
        ],
        "products": [
            {
                "key": "iphone-12-seminovo",
                "name": "iPhone 12 64GB Seminovo",
                "slug": "iphone-12-64gb-seminovo",
                "brand": "Apple",
                "brand_slug": "apple-demo",
                "category": "celulares",
                "short_description": "Seminovo revisado: bateria 91%, tela íntegra, IMEI livre e nota fiscal.",
                "description": "iPhone 12 64GB seminovo revisado ponto a ponto pela nossa equipe: bateria com 91% de saúde, tela sem riscos, câmeras testadas, Face ID ok e IMEI livre de bloqueio. Acompanha cabo e caixa. Nota fiscal e 90 dias de garantia da loja.",
                "price": "2599.00",
                "promo_price": "2399.00",
                "stock": 4,
                "featured": True,
                "condition": "seminovo",
                "battery_health": 91,
                "warranty": "90 dias de garantia da loja",
                "accessories_included": "Cabo Lightning, caixa original",
                "tags": "apple,iphone,seminovo,imei-livre",
            },
            {
                "key": "iphone-11-tela",
                "name": "Troca de tela iPhone 11",
                "slug": "troca-tela-iphone-11",
                "brand": "Conecta Lab",
                "brand_slug": "conecta-lab",
                "category": "assistencia",
                "short_description": "Tela premium instalada no mesmo dia com 90 dias de garantia.",
                "description": "Serviço de troca de tela para iPhone 11 com peça premium, teste de touch, Face ID e vedação antes da entrega.",
                "price": "429.90",
                "promo_price": "389.90",
                "stock": 12,
                "featured": True,
                "warranty": "90 dias de garantia do serviço",
                "tags": "assistencia,iphone,tela,rapido",
            },
            {
                "key": "galaxy-a15",
                "name": "Samsung Galaxy A15 128GB",
                "slug": "samsung-galaxy-a15-128gb-demo",
                "brand": "Samsung",
                "brand_slug": "samsung-demo",
                "category": "celulares",
                "short_description": "Smartphone 128GB com tela Super AMOLED e garantia de loja.",
                "description": "Galaxy A15 128GB nacional, dual chip, bateria 5000mAh e retirada hoje na loja.",
                "price": "1099.00",
                "promo_price": "999.00",
                "stock": 8,
                "featured": True,
                "warranty": "1 ano de garantia do fabricante",
                "accessories_included": "Carregador, cabo USB-C, fone",
                "tags": "samsung,android,128gb,pix",
            },
            {
                "key": "pelicula-privacidade",
                "name": "Película 3D privacidade aplicada",
                "slug": "pelicula-3d-privacidade-aplicada",
                "brand": "Conecta Lab",
                "brand_slug": "conecta-lab",
                "category": "acessorios",
                "short_description": "Película aplicada na hora com alinhamento profissional.",
                "description": "Película de privacidade 3D com aplicação assistida, limpeza de tela e garantia contra bolhas na instalação.",
                "price": "59.90",
                "promo_price": "49.90",
                "stock": 35,
                "model_compatible": "iPhone 11 / 12 / 13",
                "material": "Vidro temperado 9H",
                "warranty": "7 dias contra bolhas de instalação",
                "tags": "pelicula,privacidade,aplicacao",
            },
            {
                "key": "carregador-turbo",
                "name": "Carregador Turbo USB-C 25W",
                "slug": "carregador-turbo-usb-c-25w-demo",
                "brand": "Conecta Lab",
                "brand_slug": "conecta-lab",
                "category": "acessorios",
                "short_description": "Carregador rápido homologado para Android e iPhone USB-C.",
                "description": "Fonte turbo 25W com proteção contra aquecimento, cabo USB-C e nota fiscal.",
                "price": "89.90",
                "promo_price": None,
                "stock": 24,
                "warranty": "6 meses de garantia",
                "tags": "carregador,usb-c,turbo",
            },
        ],
        "customers": [
            {"name": "Mariana Costa", "email": "mariana.costa@demo.br", "phone": "11987654321"},
            {"name": "Rafael Lima", "email": "rafael.lima@demo.br", "phone": "11966554433"},
            {"name": "Patrícia Gomes", "email": "patricia.gomes@demo.br", "phone": "11977889900"},
        ],
        "orders": [
            {"customer": 0, "product": "galaxy-a15", "quantity": 1, "status": "paid", "days_ago": 1, "method": "pix"},
            {"customer": 1, "product": "iphone-11-tela", "quantity": 1, "status": "pending_payment", "days_ago": 0, "method": "pix"},
            {"customer": 2, "product": "pelicula-privacidade", "quantity": 2, "status": "delivered", "days_ago": 8, "method": "pix"},
        ],
        "flash_pix": {"name": "Pix relâmpago acessórios", "discount_percent": 12, "duration_days": 7, "product_keys": ["pelicula-privacidade", "carregador-turbo"]},
    },
    {
        "name": "Obra Fácil Materiais",
        "slug": "demo-materiais-obra",
        "domain": "obrafacil.demo.br",
        "template": "obra",
        "segment": "Materiais de construção e ferramentas",
        "whatsapp": "+55 (31) 99876-1200",
        "origin_zip": "30130-010",
        "categories": [
            {"name": "Ferramentas", "slug": "ferramentas", "description": "Ferramentas para obra e manutenção."},
            {"name": "Materiais básicos", "slug": "materiais-basicos", "description": "Cimento, argamassa e insumos de giro."},
            {"name": "Hidráulica", "slug": "hidraulica", "description": "Peças para reparo e acabamento."},
        ],
        "products": [
            {"key": "furadeira", "name": "Furadeira de impacto 650W", "slug": "furadeira-impacto-650w", "brand": "Vonder", "brand_slug": "vonder-demo", "category": "ferramentas", "short_description": "Furadeira 650W com maleta e jogo de brocas.", "description": "Furadeira de impacto 650W para alvenaria e madeira, pronta para retirar ou receber por motoboy.", "price": "299.90", "promo_price": "269.90", "stock": 9, "featured": True, "warranty": "1 ano de garantia do fabricante", "accessories_included": "Maleta, jogo de brocas, punho lateral", "tags": "ferramenta,obra,furadeira"},
            {"key": "cimento", "name": "Cimento CP-II 50kg", "slug": "cimento-cp-ii-50kg", "brand": "Nacional", "brand_slug": "nacional-demo", "category": "materiais-basicos", "short_description": "Cimento para retirada rápida no balcão.", "description": "Saco de cimento CP-II 50kg com estoque conferido e preço especial no Pix.", "price": "39.90", "promo_price": "36.90", "stock": 60, "featured": True, "warranty": "Nota fiscal e conferência no balcão", "tags": "cimento,construcao,pix"},
            {"key": "tinta-acrilica", "name": "Tinta acrílica branco fosco 18L", "slug": "tinta-acrilica-branco-fosco-18l", "brand": "Coral", "brand_slug": "coral-demo", "category": "materiais-basicos", "short_description": "Tinta lavável para interiores, rende até 250m² por demão.", "description": "Tinta acrílica fosca de secagem rápida para ambientes internos, lavável e de baixo odor. Rendimento médio de 250m² por demão com rolo de lã.", "price": "289.90", "promo_price": "249.90", "stock": 16, "featured": True, "warranty": "Lata lacrada com nota fiscal", "material": "Acrílica base água", "tags": "tinta,pintura,interiores"},
            {"key": "kit-bucha-parafuso", "name": "Kit bucha e parafuso 8mm — 100 peças", "slug": "kit-bucha-parafuso-8mm-100", "brand": "Obra Fácil", "brand_slug": "obra-facil", "category": "materiais-basicos", "short_description": "Kit completo para fixação em alvenaria e drywall.", "description": "Kit com 50 buchas 8mm e 50 parafusos galvanizados compatíveis, organizados em estojo. Fixação firme em alvenaria, concreto e drywall.", "price": "24.90", "promo_price": None, "stock": 45, "warranty": "Conferência de conteúdo no balcão", "material": "Polietileno + aço galvanizado", "tags": "fixacao,bucha,parafuso"},
            {"key": "trena", "name": "Trena emborrachada 5m", "slug": "trena-emborrachada-5m", "brand": "Obra Fácil", "brand_slug": "obra-facil", "category": "ferramentas", "short_description": "Trena 5m com trava e fita resistente.", "description": "Trena compacta para medição de obra, acabamento emborrachado e presilha metálica.", "price": "34.90", "promo_price": None, "stock": 33, "warranty": "3 meses de garantia", "tags": "trena,medicao,ferramenta"},
            {"key": "torneira", "name": "Torneira cozinha parede cromada", "slug": "torneira-cozinha-parede-cromada", "brand": "HidroMax", "brand_slug": "hidromax-demo", "category": "hidraulica", "short_description": "Torneira cromada com bica móvel e instalação simples.", "description": "Torneira de parede para cozinha com vedação cerâmica, acabamento cromado e garantia de 1 ano.", "price": "119.90", "promo_price": "99.90", "stock": 14, "warranty": "1 ano de garantia", "material": "Metal cromado, vedação cerâmica", "tags": "hidraulica,torneira,cozinha"},
        ],
        "customers": [
            {"name": "João Batista", "email": "joao.batista@demo.br", "phone": "31988880001"},
            {"name": "Construtora Alfa", "email": "compras@construtoraalfa.demo.br", "phone": "31977770002"},
            {"name": "Elaine Duarte", "email": "elaine.duarte@demo.br", "phone": "31966660003"},
        ],
        "orders": [
            {"customer": 0, "product": "cimento", "quantity": 5, "status": "paid", "days_ago": 2, "method": "pix"},
            {"customer": 1, "product": "furadeira", "quantity": 1, "status": "picking", "days_ago": 1, "method": "pix"},
            {"customer": 2, "product": "torneira", "quantity": 1, "status": "pending_payment", "days_ago": 0, "method": "pix"},
        ],
        "flash_pix": {"name": "Pix da obra hoje", "discount_percent": 8, "duration_days": 5, "product_keys": ["cimento", "torneira"]},
    },
    {
        "name": "Bossa Presentes & Beleza",
        "slug": "demo-bossa-presentes",
        "domain": "bossapresentes.demo.br",
        "template": "bossa",
        "segment": "Moda, beleza e presentes",
        "whatsapp": "+55 (71) 99123-4567",
        "origin_zip": "40020-000",
        "categories": [
            {"name": "Beleza", "slug": "beleza", "description": "Kits de autocuidado e maquiagem."},
            {"name": "Presentes", "slug": "presentes", "description": "Itens prontos para presentear."},
            {"name": "Moda", "slug": "moda", "description": "Acessórios e peças selecionadas."},
        ],
        "products": [
            {"key": "kit-skincare", "name": "Kit skincare glow brasileiro", "slug": "kit-skincare-glow-brasileiro", "brand": "Bossa Beauty", "brand_slug": "bossa-beauty", "category": "beleza", "short_description": "Rotina completa com sérum, hidratante e necessaire.", "description": "Kit de skincare com textura leve para o clima brasileiro, embalagem pronta para presente.", "price": "159.90", "promo_price": "139.90", "stock": 18, "featured": True, "warranty": "Troca em 7 dias com nota fiscal", "accessories_included": "Sérum 30ml, hidratante 50g, necessaire", "tags": "beleza,skincare,presente"},
            {"key": "serum-vitamina-c", "name": "Sérum vitamina C 10% 30ml", "slug": "serum-vitamina-c-10-30ml", "brand": "Bossa Beauty", "brand_slug": "bossa-beauty", "category": "beleza", "short_description": "Sérum iluminador com vitamina C estabilizada e vitamina E.", "description": "Sérum com 10% de vitamina C estabilizada, vitamina E e ácido hialurônico. Fórmula vegana, dermatologicamente testada, sem parabenos. Toque seco, ideal sob protetor solar.", "price": "89.90", "promo_price": "74.90", "stock": 22, "featured": True, "warranty": "Lacrado com nota fiscal", "tags": "beleza,skincare,serum,vegano"},
            {"key": "oleo-corporal", "name": "Óleo corporal macadâmia 100ml", "slug": "oleo-corporal-macadamia-100ml", "brand": "Casa Bossa", "brand_slug": "casa-bossa", "category": "beleza", "short_description": "Óleo de secagem rápida para pele e pontas, fragrância amêndoa.", "description": "Óleo corporal prensado a frio de noz-de-macadâmia, absorção rápida sem sensação gordurosa. Multiuso: corpo, pontas do cabelo e cutículas.", "price": "69.90", "promo_price": None, "stock": 26, "warranty": "Lacrado com nota fiscal", "tags": "beleza,oleo,corpo"},
            {"key": "bolsa-couro", "name": "Bolsa tiracolo caramelo", "slug": "bolsa-tiracolo-caramelo", "brand": "Bossa Atelier", "brand_slug": "bossa-atelier", "category": "moda", "short_description": "Bolsa compacta em couro sintético premium.", "description": "Bolsa tiracolo caramelo com ferragens douradas, forro interno e alça regulável.", "price": "189.90", "promo_price": None, "stock": 7, "warranty": "90 dias contra defeitos de fabricação", "material": "Couro sintético premium", "tags": "moda,bolsa,presente"},
            {"key": "vela-aromatica", "name": "Vela aromática capim-limão", "slug": "vela-aromatica-capim-limao", "brand": "Casa Bossa", "brand_slug": "casa-bossa", "category": "presentes", "short_description": "Vela artesanal em pote âmbar com embalagem de presente.", "description": "Vela vegetal de capim-limão com queima limpa, ideal para lembranças e kits corporativos.", "price": "49.90", "promo_price": "39.90", "stock": 28, "warranty": "Queima de 30h — conferida na produção", "tags": "vela,presente,aroma"},
            {"key": "perfume-mini", "name": "Perfume mini floral 30ml", "slug": "perfume-mini-floral-30ml", "brand": "Bossa Beauty", "brand_slug": "bossa-beauty", "category": "beleza", "short_description": "Fragrância floral fresca em tamanho bolsa.", "description": "Perfume 30ml com saída cítrica e corpo floral, ótimo para presente rápido pelo WhatsApp.", "price": "89.90", "promo_price": "79.90", "stock": 16, "warranty": "Lacrado com nota fiscal", "tags": "perfume,beleza,presente"},
        ],
        "customers": [
            {"name": "Camila Rocha", "email": "camila.rocha@demo.br", "phone": "71981230001"},
            {"name": "Luiza Menezes", "email": "luiza.menezes@demo.br", "phone": "71981230002"},
            {"name": "Fernanda Sales", "email": "fernanda.sales@demo.br", "phone": "71981230003"},
        ],
        "orders": [
            {"customer": 0, "product": "kit-skincare", "quantity": 1, "status": "paid", "days_ago": 1, "method": "pix"},
            {"customer": 1, "product": "vela-aromatica", "quantity": 3, "status": "delivered", "days_ago": 6, "method": "pix"},
            {"customer": 2, "product": "perfume-mini", "quantity": 1, "status": "pending_payment", "days_ago": 0, "method": "pix"},
        ],
        "flash_pix": {"name": "Pix presente do dia", "discount_percent": 10, "duration_days": 6, "product_keys": ["kit-skincare", "vela-aromatica", "perfume-mini"]},
    },
]


def _scoped_slug(store_slug: str, slug: str) -> str:
    return f"{store_slug}-{slug}"


async def _demo_image(url: str) -> str | None:
    """Best-effort: download a real photo and host it in MinIO.

    Deterministic picsum URL keeps re-seeds stable. curl is used for the
    download (system CA bundle — some sandboxes lack a Python-verifiable
    chain). On any failure the product simply ships without an image (the
    storefront UI has a placeholder fallback).
    """
    import asyncio

    from apps.api.src.infrastructure.services.minio_client import minio_storage

    try:
        proc = await asyncio.create_subprocess_exec(
            "curl", "-fsSL", "--max-time", "30", "-o", "/dev/stdout", url,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.DEVNULL,
        )
        content, _rc = await proc.communicate()
        if proc.returncode != 0 or not content:
            return None
        header = await asyncio.create_subprocess_exec(
            "curl", "-fsSLI", "--max-time", "15", url,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.DEVNULL,
        )
        headers_out, _ = await header.communicate()
        content_type = "image/jpeg"
        for line in headers_out.decode("utf-8", "ignore").lower().splitlines():
            if line.startswith("content-type:"):
                content_type = line.split(":", 1)[1].strip().split(";")[0]
        if content_type not in {"image/jpeg", "image/png", "image/webp"}:
            return None
        name = url.rstrip("/").split("/seed/")[-1].replace("/", "-")
        return await minio_storage.upload(
            content,
            content_type=content_type,
            prefix="products",
            object_name=f"{name[:60]}.jpg",
        )
    except Exception:
        return None


def build_demo_store_settings(spec: dict[str, Any]) -> str:
    settings = deepcopy(DEFAULT_STORE_SETTINGS.model_dump(mode="json"))
    # Populate the theme with the template's canonical preset tokens/fonts so each
    # demo store renders a visually distinct theme (not the hangar default).
    theme = theme_config_for_template(spec["template"], spec["name"]).model_dump(mode="json")
    settings["theme"] = theme
    settings["merch"]["featured_categories"] = [
        _scoped_slug(spec["slug"], category["slug"]) for category in spec["categories"][:3]
    ]
    settings["merch"]["whatsapp"] = {"enabled": True, "number": spec["whatsapp"]}
    # Freight: deterministic fake provider quotes from these two keys.
    settings["free_shipping_min_total"] = 200.0
    settings["shipping_origin_cep"] = spec.get("origin_zip", "01001-000")
    return json.dumps(settings, ensure_ascii=False)


async def seed_demo_stores(session: AsyncSession, admin: User) -> None:
    now = datetime.now(UTC)
    hashed_password = "$2b$12$tNZXAw5Y0cgm/gvgBxxO2O0w7T2CNHu5FChhnLGlu83c0DmoZsKx."

    for spec in DEMO_STORE_SPECS:
        tenant = Tenant(
            id=uuid4(),
            name=spec["name"],
            slug=spec["slug"],
            settings=json.dumps({"segment": spec["segment"]}, ensure_ascii=False),
            is_active=True,
        )
        session.add(tenant)
        await session.flush()

        store = Store(
            id=uuid4(),
            tenant_id=tenant.id,
            name=spec["name"],
            slug=spec["slug"],
            domain=spec["domain"],
            currency="BRL",
            timezone="America/Sao_Paulo",
            settings=build_demo_store_settings(spec),
            is_active=True,
        )
        session.add(store)
        await session.flush()

        session.add(
            TenantMember(
                id=uuid4(),
                tenant_id=tenant.id,
                user_id=admin.id,
                role="owner",
                permissions="*",
            )
        )

        location = StockLocation(
            id=uuid4(),
            store_id=store.id,
            name="Loja Principal",
            code=f"DEMO-{spec['slug'].replace('-', '')[:24].upper()}",
            is_active=True,
        )
        session.add(location)
        await session.flush()

        categories: dict[str, Category] = {}
        for order, category_data in enumerate(spec["categories"]):
            category = Category(
                id=uuid4(),
                store_id=store.id,
                name=category_data["name"],
                slug=_scoped_slug(spec["slug"], category_data["slug"]),
                description=category_data["description"],
                sort_order=order,
                is_active=True,
                seo_title=f"{category_data['name']} | {spec['name']}",
                seo_description=category_data["description"],
            )
            session.add(category)
            categories[category_data["slug"]] = category

        brands: dict[str, Brand] = {}
        for product_data in spec["products"]:
            brand_slug = product_data["brand_slug"]
            if brand_slug in brands:
                continue
            brand = Brand(
                id=uuid4(),
                store_id=store.id,
                name=product_data["brand"],
                slug=_scoped_slug(spec["slug"], brand_slug),
                description=f"Marca presente na demo {spec['name']}",
                is_active=True,
            )
            session.add(brand)
            brands[brand_slug] = brand

        await session.flush()

        products: dict[str, Product] = {}
        variants: dict[str, ProductVariant] = {}
        product_images: dict[str, str] = {}
        for product_data in spec["products"]:
            image_url = await _demo_image(
                f"https://picsum.photos/seed/{spec['slug']}-{product_data['key']}/600/750"
            )
            product = Product(
                id=uuid4(),
                store_id=store.id,
                name=product_data["name"],
                slug=_scoped_slug(spec["slug"], product_data["slug"]),
                short_description=product_data["short_description"],
                description=product_data["description"],
                brand_id=brands[product_data["brand_slug"]].id,
                category_id=categories[product_data["category"]].id,
                status="published",
                is_featured=product_data.get("featured", False),
                tags=product_data.get("tags", ""),
                seo_title=product_data["name"],
                seo_description=product_data["short_description"],
                warranty=product_data.get("warranty", "7 dias para troca na loja"),
                invoice_available=True,
                battery_health=product_data.get("battery_health"),
                model_compatible=product_data.get("model_compatible", ""),
                material=product_data.get("material", ""),
                accessories_included=product_data.get("accessories_included", ""),
            )
            session.add(product)
            await session.flush()

            if image_url:
                session.add(
                    ProductImage(
                        id=uuid4(),
                        product_id=product.id,
                        url=image_url,
                        alt_text=product_data["name"],
                        sort_order=0,
                        is_primary=True,
                    )
                )

            variant = ProductVariant(
                id=uuid4(),
                product_id=product.id,
                store_id=store.id,
                sku=f"{spec['slug'][:10].upper()}-{product_data['key'][:18].upper()}",
                name=product_data["name"],
                condition=product_data.get("condition", "new"),
                price=Decimal(product_data["price"]),
                promotional_price=Decimal(product_data["promo_price"])
                if product_data.get("promo_price")
                else None,
                is_active=True,
            )
            session.add(variant)
            await session.flush()

            session.add(
                InventoryLevel(
                    id=uuid4(),
                    variant_id=variant.id,
                    location_id=location.id,
                    quantity=int(product_data["stock"]),
                    reserved_quantity=0,
                )
            )
            products[product_data["key"]] = product
            variants[product_data["key"]] = variant
            product_images[product_data["key"]] = image_url or ""

        flash_pix = spec["flash_pix"]
        eligible_products = [str(products[key].id) for key in flash_pix["product_keys"]]
        session.add(
            Promotion(
                id=uuid4(),
                store_id=store.id,
                name=flash_pix["name"],
                description=f"Campanha Pix Relâmpago ativa para {spec['name']}",
                type="flash_pix",
                discount_value=Decimal(str(flash_pix["discount_percent"])),
                coupon_code=f"PIX{spec['template'].upper()}"[:100],
                starts_at=now - timedelta(hours=1),
                ends_at=now + timedelta(days=int(flash_pix["duration_days"])),
                min_cart_total=Decimal("0"),
                eligible_product_ids=",".join(eligible_products),
                priority=20,
                is_active=True,
                created_by=admin.id,
            )
        )

        customers: list[User] = []
        for customer_data in spec["customers"]:
            customer = User(
                id=uuid4(),
                name=customer_data["name"],
                email=customer_data["email"],
                phone=customer_data["phone"],
                hashed_password=hashed_password,
                is_active=True,
                is_admin=False,
                role="customer",
            )
            session.add(customer)
            await session.flush()
            session.add(
                CustomerConsent(
                    id=uuid4(),
                    store_id=store.id,
                    user_id=customer.id,
                    email=customer.email,
                    phone=customer.phone,
                    channel="whatsapp",
                    opted_in=True,
                    source="demo_seed",
                    ip_address="127.0.0.1",
                    request_id=f"seed-{spec['slug']}",
                )
            )
            customers.append(customer)

        for index, order_data in enumerate(spec["orders"], start=1):
            customer = customers[int(order_data["customer"])]
            variant = variants[order_data["product"]]
            product = products[order_data["product"]]
            quantity = int(order_data["quantity"])
            unit_price = variant.promotional_price or variant.price
            subtotal = (unit_price * quantity).quantize(Decimal("0.01"))
            status = order_data["status"]
            created_at = now - timedelta(days=int(order_data["days_ago"]), hours=index)
            order = Order(
                id=uuid4(),
                store_id=store.id,
                order_number=f"{spec['slug'][:6].upper()}-{index:04d}",
                customer_id=customer.id,
                customer_name=customer.name,
                customer_email=customer.email,
                customer_phone=customer.phone,
                status=status,
                subtotal=subtotal,
                discount=Decimal("0"),
                shipping_cost=Decimal("0"),
                total=subtotal,
                shipping_method="store_pickup" if index != 2 else "local_delivery",
                notes="Pedido brasileiro plausível criado pelo seed da demo S11.",
                created_at=created_at,
                updated_at=created_at,
            )
            session.add(order)
            await session.flush()

            session.add(
                OrderItem(
                    id=uuid4(),
                    order_id=order.id,
                    variant_id=variant.id,
                    product_name=product.name,
                    variant_name=variant.name,
                    sku=variant.sku,
                    quantity=quantity,
                    unit_price=unit_price,
                    total_price=subtotal,
                    image_url=product_images[order_data["product"]],
                )
            )
            session.add(
                OrderAddress(
                    id=uuid4(),
                    order_id=order.id,
                    type="shipping",
                    street="Rua das Palmeiras",
                    number=str(100 + index),
                    complement="Loja" if index == 1 else "",
                    neighborhood="Centro",
                    city="São Paulo" if spec["template"] == "hangar" else "Belo Horizonte" if spec["template"] == "obra" else "Salvador",
                    state="SP" if spec["template"] == "hangar" else "MG" if spec["template"] == "obra" else "BA",
                    zip_code="01001-000" if spec["template"] == "hangar" else "30130-010" if spec["template"] == "obra" else "40020-000",
                    recipient_name=customer.name,
                    recipient_phone=customer.phone,
                )
            )
            payment_status = "approved" if status in {"paid", "picking", "delivered"} else "pending"
            session.add(
                OrderPayment(
                    id=uuid4(),
                    order_id=order.id,
                    method=order_data["method"],
                    amount=subtotal,
                    status=payment_status,
                    external_id=f"demo_{spec['slug']}_{index}",
                    pix_code=f"000201DEMO{index}{spec['slug'].replace('-', '').upper()}",
                    pix_qr_code_url="/demo/pix-qrcode.svg",
                    paid_at=created_at + timedelta(minutes=3) if payment_status == "approved" else None,
                )
            )
            session.add(
                OrderStatusHistory(
                    id=uuid4(),
                    order_id=order.id,
                    old_status="",
                    new_status=status,
                    changed_by=admin.id,
                    note="Status inicial do pedido de demonstração S11.",
                    created_at=created_at,
                )
            )

        first_product = next(iter(products.values()))
        first_customer = customers[0]
        session.add(
            Review(
                id=uuid4(),
                product_id=first_product.id,
                user_id=first_customer.id,
                store_id=store.id,
                rating=5,
                title="Atendimento rápido pelo WhatsApp",
                comment="Comprei pelo link e retirei na loja no mesmo dia.",
                is_approved=True,
            )
        )

    print(f"  ✅ {len(DEMO_STORE_SPECS)} demo stores (produtos, Pix relâmpago, WhatsApp, clientes e pedidos)")


async def seed() -> None:
    engine = create_async_engine(settings.database_url)
    session_factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with session_factory() as session:
        # Clean existing data — truncate all tables from models
        from apps.api.src.infrastructure.db.models import Base

        table_names = ", ".join(Base.metadata.tables.keys())
        await session.execute(text(f"TRUNCATE {table_names} CASCADE"))
        await session.commit()
        print("🌱 Seeding FAST SHOPPING database...")

        # --- Admin User ---
        admin = User(
            id=uuid4(),
            name="Admin FAST SHOPPING",
            email=settings.admin_email,
            hashed_password="$2b$12$tNZXAw5Y0cgm/gvgBxxO2O0w7T2CNHu5FChhnLGlu83c0DmoZsKx.",  # Admin@2026!
            is_active=True,
            is_admin=True,
            is_platform_admin=True,
            role="admin",
        )
        session.add(admin)
        print(f"  ✅ Admin user: {settings.admin_email} / Admin@2026!")

        # --- SaaS: Tenant & Store (must be created before brands/categories for FK) ---
        fastshopping_tenant = Tenant(
            id=uuid4(),
            name="FAST SHOPPING",
            slug="fast-shopping",
            is_active=True,
        )
        session.add(fastshopping_tenant)
        await session.flush()

        store_settings = DEFAULT_STORE_SETTINGS.model_dump(mode="json")
        store_settings["merch"]["whatsapp"] = {
            "enabled": True,
            "number": "+55 (11) 99999-9999",
        }
        # Freight demo: free shipping above R$200 + SP origin for the fake provider.
        store_settings["free_shipping_min_total"] = 200.0
        store_settings["shipping_origin_cep"] = "01001-000"

        fastshopping_store = Store(
            id=uuid4(),
            tenant_id=fastshopping_tenant.id,
            name="FAST SHOPPING Store",
            slug=settings.store_slug,
            domain="fastshopping.com.br",
            currency="BRL",
            timezone="America/Sao_Paulo",
            settings=json.dumps(store_settings),
            is_active=True,
        )
        session.add(fastshopping_store)
        await session.flush()  # ensure store row exists for FK references
        print(f"  ✅ Tenant: {fastshopping_tenant.name} (slug: {fastshopping_tenant.slug})")
        print(f"  ✅ Store: {fastshopping_store.name} (slug: {fastshopping_store.slug})")

        # --- Tenant Membership ---
        member = TenantMember(
            id=uuid4(),
            tenant_id=fastshopping_tenant.id,
            user_id=admin.id,
            role="owner",
            permissions="*",
        )
        session.add(member)
        print("  ✅ TenantMember: admin as owner")

        # --- Stock Locations (store_id NOT NULL → create after Store flush) ---
        main_location = StockLocation(
            id=uuid4(),
            name="Loja Principal",
            code="MAIN",
            store_id=fastshopping_store.id,
            is_active=True,
        )
        session.add(main_location)

        secondary_location = StockLocation(
            id=uuid4(),
            name="Depósito",
            code="DEPO",
            store_id=fastshopping_store.id,
            is_active=True,
        )
        session.add(secondary_location)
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
                store_id=fastshopping_store.id,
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
                store_id=fastshopping_store.id,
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
                store_id=fastshopping_store.id,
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

            # Real product photo (best-effort) so the storefront renders with imagery.
            image_url = await _demo_image(
                f"https://picsum.photos/seed/fast-shopping-{pdata['slug']}/600/750"
            )
            if image_url:
                session.add(
                    ProductImage(
                        id=uuid4(),
                        product_id=product.id,
                        url=image_url,
                        alt_text=pdata["name"],
                        sort_order=0,
                        is_primary=True,
                    )
                )

            category_weight = 380 if pdata["category_slug"] == "celulares" else 120

            for vdata in pdata["variants"]:
                variant = ProductVariant(
                    id=uuid4(),
                    product_id=product.id,
                    store_id=fastshopping_store.id,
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
                    weight_grams=vdata.get("weight_grams", category_weight),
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
                "description": "Cupom de 10% de desconto para primeira compra na FAST SHOPPING",
                "type": "percentage_discount",
                "discount_value": 10.0,
                "coupon_code": "FAST10",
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
                "coupon_code": "FAST5",
                "starts_at": now,
                "ends_at": now + timedelta(days=60),
                "min_cart_total": 0,
                "is_active": True,
            },
        ]

        for pdata in promotions_data:
            promo = Promotion(
                id=uuid4(),
                store_id=fastshopping_store.id,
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

        await seed_demo_stores(session, admin)

        # --- Plans ---
        plans = await ensure_default_plans(session)
        print(f"  ✅ {len(plans)} plans")

        # --- Subscription: demo tenant on Growth plan ---
        sub = Subscription(
            id=uuid4(),
            tenant_id=fastshopping_tenant.id,
            plan_id=plans["growth"].id,
            status="active",
            starts_at=datetime.now(UTC),
            ends_at=None,
            auto_renew=True,
        )
        session.add(sub)
        await session.flush()  # ensure subscription row exists for FK references

        # --- Entitlements ---
        entitlements_data = [
            {"feature_key": "max_products", "max_value": 3000, "current_value": 0},
            {"feature_key": "max_stores", "max_value": 3, "current_value": 1},
            {"feature_key": "max_users", "max_value": 10, "current_value": 1},
            {"feature_key": "max_orders_month", "max_value": 5000, "current_value": 0},
            {"feature_key": "data_cohort", "max_value": 1, "current_value": 0},
            {"feature_key": "abc_curve", "max_value": 1, "current_value": 0},
        ]
        for edata in entitlements_data:
            entitlement = Entitlement(
                id=uuid4(),
                subscription_id=sub.id,
                **edata,
            )
            session.add(entitlement)
        print("  ✅ Subscription: Growth plan (active, auto-renew)")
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
                tenant_id=fastshopping_tenant.id,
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
