# Counter Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: Any unmatched path is strictly denied (`allow read, write: if false`).
2. **Admin-Only Storefront Mutations**: Only verified admins (`setemeiadoisotan@gmail.com` with `email_verified == true` or UID present in `/admins/{uid}`) may create, update, or delete `/storeSettings/public`, `/storePrivate/adminConfig`, `/products/{productId}`, `/notifications/{notificationId}`, or `/admins/{uid}`.
3. **Secret & PII Isolation**:
   - `/storePrivate/adminConfig` (webhook URLs, admin PIN) is readable and writable ONLY by admins.
   - `/orders/{orderId}` contains customer PII (`name`, `phone`, `address`) and is readable/listable/updatable/deletable ONLY by admins.
   - `/notifications/{notificationId}` is strictly admin-only.
4. **Checkout Order Creation**: Public shoppers may submit a new order to `/orders/{orderId}` ONLY with `status == 'Novo'`, valid ID format (`^[a-zA-Z0-9_\-]+$`), strict allowlisted keys, non-empty bounded `items` array (`1..50`), valid non-negative totals, and `createdAt == request.time`.
5. **Path & Payload Hardening**: Every single-document operation validates `isValidId(...)`, every string enforces `.size()` bounds, every array enforces `.size() <= MAX`, and every update enforces `isValid[Entity](incoming())` and `affectedKeys().hasOnly(...)` with immutable `id` / `createdAt`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Product Write**: Anonymous user attempts `setDoc('/products/hacked', ...)` -> DENIED.
2. **Unauthenticated Settings Tampering**: Anonymous user attempts `updateDoc('/storeSettings/public', { storeName: 'Hacked' })` -> DENIED.
3. **Private Secret Exfiltration**: Non-admin authenticated user attempts `getDoc('/storePrivate/adminConfig')` -> DENIED.
4. **Customer Order PII Scraping (`list`)**: Non-admin user attempts `getDocs('/orders')` -> DENIED.
5. **Customer Order PII Read (`get`)**: Non-admin user attempts `getDoc('/orders/PED-1234')` -> DENIED.
6. **Shadow Field Injection on Checkout**: Shopper creates `/orders/PED-9999` with extra ghost field `isAdminApproved: true` -> DENIED (`keys().hasOnly(...)`).
7. **Status Shortcutting on Checkout**: Shopper creates `/orders/PED-9998` with `status: 'Pago'` instead of `'Novo'` -> DENIED.
8. **Fake Client Timestamp on Checkout**: Shopper creates `/orders/PED-9997` with backdated client `createdAt` instead of `request.time` -> DENIED.
9. **Resource Poisoning via Oversized ID**: Attacker creates `/orders/<200-char-id>` -> DENIED (`isValidId`).
10. **Email Spoofing Attack**: User with `email == 'setemeiadoisotan@gmail.com'` and `email_verified == false` attempts admin write -> DENIED.
11. **Self-Assigned Admin Escalation**: Non-admin user attempts `setDoc('/admins/' + uid, { role: 'admin', ... })` -> DENIED.
12. **Oversized String / Unbounded Array Poisoning**: Attacker submits order with 200-item array or 50KB customer name -> DENIED.
