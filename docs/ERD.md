# MOVIX Management — Entity Relationship Diagram (Phase 1–3)

This ERD covers the implemented scope through **Phase 3**: authentication, refresh sessions, RBAC, management users, audit logs, drivers, orders (manual entry for orders received via WhatsApp), **system commission settings**, and **driver cash settlements**.

```mermaid
erDiagram
    ROLES {
        uuid id PK
        RoleCode code UK "SUPER_ADMIN | OPERATIONS_MANAGER | ORDER_ENTRY | ACCOUNTANT"
        varchar(120) name_ar
        varchar(120) name_en
        varchar(255) description "nullable"
        timestamp created_at
        timestamp updated_at
    }

    USERS {
        uuid id PK
        varchar(150) full_name
        varchar(180) email UK
        varchar(30) phone UK "nullable"
        varchar(255) password_hash
        boolean is_active "default true"
        uuid role_id FK
        timestamp last_login_at "nullable"
        timestamp created_at
        timestamp updated_at
    }

    REFRESH_SESSIONS {
        uuid id PK
        uuid user_id FK
        varchar(64) token_hash UK "SHA-256 hex digest"
        varchar(255) user_agent "nullable"
        varchar(64) ip_address "nullable"
        timestamp expires_at
        timestamp revoked_at "nullable"
        timestamp created_at
    }

    AUDIT_LOGS {
        uuid id PK
        uuid actor_user_id FK "nullable (SET NULL on user delete)"
        AuditAction action
        varchar(80) entity_type
        varchar(100) entity_id "nullable"
        varchar(255) summary
        jsonb metadata "nullable"
        varchar(64) ip_address "nullable"
        varchar(255) user_agent "nullable"
        timestamp created_at
    }

    DRIVERS {
        uuid id PK
        varchar(150) full_name
        varchar(30) phone UK
        boolean is_active "default true"
        DriverEmploymentStatus employment_status
        varchar(255) password_hash "nullable (mobile app login)"
        timestamp last_login_at "nullable"
        text notes "nullable"
        timestamp created_at
        timestamp updated_at
    }

    ORDERS {
        uuid id PK
        varchar(40) order_code UK "MVX-YYYYMMDD-XXXXXX"
        varchar(150) customer_name
        varchar(30) customer_phone
        text customer_notes "nullable"
        varchar(150) store_name
        varchar(30) store_phone "nullable"
        varchar(300) pickup_address
        varchar(300) delivery_address
        text delivery_instructions "nullable"
        varchar(80) category
        decimal(12,2) delivery_fee
        decimal(12,2) driver_commission
        decimal(12,2) company_commission
        PaymentMethod payment_method
        PaymentStatus payment_status
        OrderStatus status
        uuid assigned_driver_id FK "nullable (SET NULL)"
        uuid created_by_user_id FK "RESTRICT"
        timestamp assigned_at "nullable"
        timestamp delivered_at "nullable"
        timestamp created_at
        timestamp updated_at
    }

    ROLES ||--o{ USERS : "assigned to"
    USERS ||--o{ REFRESH_SESSIONS : "owns"
    USERS ||--o{ AUDIT_LOGS : "performed by"
    USERS ||--o{ ORDERS : "created by"
    USERS ||--o{ DRIVER_SETTLEMENTS : "recorded by"
    USERS ||--o{ SYSTEM_SETTINGS : "updated by"
    DRIVERS ||--o{ ORDERS : "assigned to"
    DRIVERS ||--o{ DRIVER_SETTLEMENTS : "settled for"

    SYSTEM_SETTINGS {
        uuid id PK
        varchar(50) key UK "default"
        varchar(10) currency "YER"
        decimal(12,2) default_delivery_fee "1000.00"
        decimal(12,2) default_driver_commission "700.00"
        decimal(12,2) default_company_commission "300.00"
        uuid updated_by_user_id FK "nullable"
        timestamp created_at
        timestamp updated_at
    }

    DRIVER_SETTLEMENTS {
        uuid id PK
        uuid driver_id FK "RESTRICT"
        decimal(12,2) amount_collected
        decimal(12,2) amount_submitted
        decimal(12,2) driver_commission_earned
        decimal(12,2) remaining_balance
        text notes "nullable"
        uuid recorded_by_user_id FK "RESTRICT"
        timestamp settlement_date
        timestamp created_at
    }
```

## Enum Definitions

- **`RoleCode`**: `SUPER_ADMIN`, `OPERATIONS_MANAGER`, `ORDER_ENTRY`, `ACCOUNTANT`
- **`DriverEmploymentStatus`**: `ACTIVE`, `ON_LEAVE`, `SUSPENDED`, `INACTIVE`
- **`OrderStatus`**: `NEW`, `PENDING`, `ASSIGNED`, `ACCEPTED`, `ON_THE_WAY_TO_PICKUP`, `PICKED_UP`, `ON_THE_WAY_TO_CUSTOMER`, `ON_THE_WAY`, `DELIVERED`, `FAILED`, `CANCELLED`, `RETURNED`
- **`PaymentMethod`**: `CASH_ON_DELIVERY`, `PREPAID`, `BANK_TRANSFER`, `OTHER`
- **`PaymentStatus`**: `PENDING`, `COLLECTED`, `SETTLED`, `WAIVED`
- **`AuditAction`**:
  - Auth & Users: `LOGIN_SUCCESS`, `LOGIN_FAILED`, `LOGOUT`, `TOKEN_REFRESHED`, `USER_CREATED`, `USER_UPDATED`, `ROLE_CHANGED`, `USER_ACTIVATED`, `USER_DEACTIVATED`
  - Drivers: `DRIVER_CREATED`, `DRIVER_UPDATED`, `DRIVER_ACTIVATED`, `DRIVER_DEACTIVATED`
  - Orders: `ORDER_CREATED`, `ORDER_UPDATED`, `ORDER_STATUS_CHANGED`, `ORDER_ASSIGNED`, `ORDER_REASSIGNED`, `ORDER_UNASSIGNED`
  - Finance & Settings: `SETTLEMENT_RECORDED`, `SETTINGS_UPDATED`
  - Driver App Auth & Orders: `DRIVER_LOGIN_SUCCESS`, `DRIVER_LOGIN_FAILED`, `DRIVER_PASSWORD_SET`, `DRIVER_ORDER_STATUS_CHANGED`

## RBAC Permission Matrix (Phase 1 + Phase 2)

| Endpoint | `SUPER_ADMIN` | `OPERATIONS_MANAGER` | `ORDER_ENTRY` | `ACCOUNTANT` |
| :--- | :---: | :---: | :---: | :---: |
| `GET /api/v1/health` | Public | Public | Public | Public |
| `POST /api/v1/auth/login` | Public | Public | Public | Public |
| `POST /api/v1/auth/refresh` | Public | Public | Public | Public |
| `POST /api/v1/auth/logout` | Yes | Yes | Yes | Yes |
| `GET /api/v1/auth/me` | Yes | Yes | Yes | Yes |
| `GET /api/v1/roles` | Yes | Yes | No | No |
| `GET/POST/PATCH /api/v1/users*` | Yes | No | No | No |
| `GET /api/v1/audit-logs` | Yes | No | No | No |
| `GET /api/v1/drivers` / `:id` | Yes | Yes | Yes | No |
| `POST/PATCH /api/v1/drivers*` | Yes | Yes | No | No |
| `GET /api/v1/orders/stats` | Yes | Yes | Yes | Yes |
| `GET /api/v1/orders` / `:id` | Yes | Yes | Yes | Yes |
| `POST /api/v1/orders` | Yes | Yes | Yes | No |
| `PATCH /api/v1/orders/:id` | Yes | Yes | Yes | No |
| `PATCH /api/v1/orders/:id/status` | Yes | Yes | Limited* | No |
| `PATCH /api/v1/orders/:id/assign` | Yes | Yes | No | No |
| `GET /api/v1/settings` | Yes | Yes | Yes | Yes |
| `PATCH /api/v1/settings` | Yes | No | No | No |
| `GET /api/v1/finance/summary` | Yes | Yes | No | Yes |
| `GET /api/v1/finance/drivers` | Yes | Yes | No | Yes |
| `GET /api/v1/finance/settlements` | Yes | Yes | No | Yes |
| `POST /api/v1/finance/settlements` | Yes | No | No | Yes |
| `GET /api/v1/reports/operational` | Yes | Yes | No | Yes |
| `GET /api/v1/reports/financial` | Yes | No | No | Yes |
| `GET /api/v1/reports/drivers` | Yes | Yes | No | Yes |
| `GET /api/v1/reports/export` | Yes | Op/Drivers only | No | Yes |
| `PATCH /api/v1/drivers/:id/password` | Yes | Yes | No | No |
| `POST /api/v1/driver-app/auth/login` | — | — | — | Driver JWT (Public) |
| `GET /api/v1/driver-app/me` | — | — | — | Driver JWT only |
| `GET /api/v1/driver-app/dashboard` | — | — | — | Driver JWT only |
| `GET /api/v1/driver-app/orders` / `:id` | — | — | — | Driver JWT (own orders only) |
| `PATCH /api/v1/driver-app/orders/:id/status` | — | — | — | Driver JWT (8-step workflow) |
| `GET /api/v1/driver-app/finance` | — | — | — | Driver JWT (own summary) |

*\* `ORDER_ENTRY` can only transition orders to `PENDING` or `CANCELLED`, and cannot assign drivers.*

## Scope Notes
- All orders received via WhatsApp are **entered manually by employees** inside the management app. There is no WhatsApp API connection or automated message extraction.
- Maps and the driver mobile app are excluded from Phase 3.
