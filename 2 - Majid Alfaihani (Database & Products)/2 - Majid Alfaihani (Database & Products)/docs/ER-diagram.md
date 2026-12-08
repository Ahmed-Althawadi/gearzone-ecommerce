# GearZone - ER Diagram

GitHub and VS Code (with a Mermaid extension) draw this diagram automatically.
To export it as an image for the report: paste the code block into https://mermaid.live and download PNG.

```mermaid
erDiagram
    USERS ||--o{ ORDERS : places
    USERS ||--o{ CART_ITEMS : has
    USERS ||--o{ REVIEWS : writes
    CATEGORIES ||--o{ PRODUCTS : contains
    PRODUCTS ||--o{ PRODUCT_IMAGES : has
    PRODUCTS ||--o{ CART_ITEMS : "added to"
    PRODUCTS ||--o{ ORDER_ITEMS : "sold as"
    PRODUCTS ||--o{ REVIEWS : receives
    ORDERS ||--|{ ORDER_ITEMS : contains
    COUPONS ||--o{ ORDERS : "applied to"

    USERS {
        int id PK
        varchar name
        varchar email UK
        varchar password_hash "bcrypt"
        varchar phone
        varchar address
        enum role "user / admin"
        timestamp created_at
    }
    CATEGORIES {
        int id PK
        varchar name UK
        varchar slug UK
        varchar icon
    }
    PRODUCTS {
        int id PK
        int category_id FK
        varchar name
        varchar brand
        varchar summary
        text description
        decimal price
        int stock
        varchar image
        timestamp created_at
    }
    PRODUCT_IMAGES {
        int id PK
        int product_id FK
        varchar image_url
    }
    CART_ITEMS {
        int id PK
        int user_id FK
        int product_id FK
        int quantity
    }
    COUPONS {
        int id PK
        varchar code UK
        int discount_percent
    }
    ORDERS {
        int id PK
        int user_id FK
        int coupon_id FK
        decimal subtotal
        decimal discount
        decimal total
        varchar full_name
        varchar phone
        varchar shipping_address
        varchar city
        enum payment_method "cod"
        enum status
        timestamp created_at
    }
    ORDER_ITEMS {
        int id PK
        int order_id FK
        int product_id FK
        int quantity
        decimal unit_price
    }
    REVIEWS {
        int id PK
        int user_id FK
        int product_id FK
        tinyint rating
        text comment
        int sentiment_score "AI"
        enum sentiment_label "AI"
    }
```

## Why it is normalized
- Each table stores one kind of thing (users, products, orders...). No repeated groups.
- Categories are in their own table and products point to them with `category_id` (no repeated category names).
- A product can have many images → separate `product_images` table.
- An order can have many products → `orders` + `order_items` (many-to-many through a join table).
- `order_items.unit_price` keeps the price at the time of purchase, so old orders stay correct if the price changes.
- Foreign keys with `ON DELETE CASCADE / RESTRICT / SET NULL` keep the data consistent.
