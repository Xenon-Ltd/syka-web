# Syka API Guide

For the frontend teams building on the Syka backend: the user app (mobile and web), the teller app,
the merchant app and the admin app. It covers where the API runs, how sign-in, errors and retries
work, the main flows in the order you call them, every change you must act on (the change log), and
a reference entry for every endpoint, generated from the code.

## Start here

### Servers

| | Sandbox -- testing | Production -- real money |
|---|---|---|
| Base URL | `https://sandbox.35-174-111-204.sslip.io/api/v1` (since 2026-11-13), or the older `http://35.174.111.204:9000/api/v1` -- same server, same data | **Not running yet.** It will be `https://api.35-174-111-204.sslip.io/api/v1`, and it starts once its database account exists. Its start will be announced in the change log. |
| Payment providers | TransFi sandbox and Blinx sandbox | TransFi and Blinx production |
| `POST /transactions/{reference}/simulate` | works (TransFi legs) | refused |
| `dev_otp` in responses | yes | **never** -- codes arrive only by SMS or email |
| Swagger UI and spec | yes | none -- it is the same API as the sandbox |
| Data | test data | its own databases; no sandbox account exists there |

Use the HTTPS address. Both sandbox addresses reach the same server, but browsers and app stores
expect HTTPS, and Blinx delivers webhooks only over HTTPS.

**The sandbox today (2026-11-26).** Both payment providers work. Things to know when testing:
- **Any web address may call the sandbox** (since 2026-11-26): a browser app on any site can call it,
  and any http or https address is accepted as a return address after checkout or verification.
  Production will accept only its listed sites.
- **Business payment methods are limited at TransFi:** for company accounts, TransFi has no methods
  enabled yet for GHS deposits and payouts, KES deposits, UGX payouts or TZS deposits (each answers
  `422 UNSUPPORTED_CORRIDOR`), and none at all for GBP or INR (`422 UNSUPPORTED_CURRENCY`). They have
  to be enabled on TransFi's side. Individuals are not affected.
- **Made-up test companies** are declined by TransFi's screening, so their business verification
  shows "rejected" or stays "not started". That is TransFi's answer, not an app error.
- **TransFi works again** since 2026-11-20 (new sandbox credentials). Prices, payment-method lists,
  identity verification and sends go through it as normal. If a provider is ever unavailable the
  answer is `503 PROVIDER_UNAVAILABLE`: treat it as "try again later", never log the user out for it.
- **Blinx is up.** It collects and pays out in the countries it serves (Kenya and Nigeria, for
  example; not Ghana), and it collects only from senders registered in one of them. It pays out only
  where an administrator has mapped the recipient's payment method (see "Blinx payouts" below). Its
  test vault held 1.23 test USDC on 2026-12-06, less than one 2,500 NGN payout costs (about 1.8
  USDC). What must be true for a transfer to go through Blinx: "Sending through Blinx" below.
- **Webhooks:** Blinx's reach the sandbox (checked 2026-11-20). TransFi's do not arrive yet; until
  they do, the server asks TransFi for the state of unfinished transfers and verifications, so they
  still advance, just a little later.
- **After identity verification** the provider sends the user's browser to
  `https://www.sykabank.com/`.

Which server answered? `GET /health` (at the server root, not under `/api/v1`) returns
`environment`, `provider_env`, `version` and each provider's status. Example under "Key flows".

### Docs and the spec

- Swagger UI (sandbox): `https://sandbox.35-174-111-204.sslip.io/swagger/index.html`
- The OpenAPI 2.0 spec, for code generation: `https://sandbox.35-174-111-204.sslip.io/swagger-doc.json`
  (`/swagger/doc.json` also works). Both are at the server root. `/openapi.json` and
  `/swagger/swagger.json` do not exist.
- The endpoint reference at the end of this guide is generated from the same annotations as the
  spec, so the two always agree.

### Calling the API

- **Sign-in.** `POST /auth/login` with `app_context` set to `user` (mobile and web), `teller`,
  `merchant` or `admin`. Protected endpoints need the header `Authorization: Bearer <access_token>`.
- **Tokens.** An access token lasts 15 minutes. On a 401, call `POST /auth/refresh` once with the
  refresh token (valid 30 days) and store BOTH new tokens: the old refresh token stops working. Run
  one refresh at a time. Parallel refreshes get `409 REFRESH_TOKEN_RACE` (use the tokens the other
  refresh received), and an old refresh token sent again more than 10 seconds later revokes the
  whole session (`401 TOKEN_FAMILY_REVOKED`, sign in again).
- **Money** is always a decimal string (`"250.00"`). Parse it with a decimal library, never as a
  float.
- **Codes and times.** Countries are ISO 3166-1 alpha-2 (`GH`), currencies ISO 4217 (`GHS`), and
  times RFC 3339 in UTC.
- **Rate limits** answer 429: sign-in 5 tries per 15 minutes per IP, the two-factor step 5 per 15
  minutes, each OTP-type step 3 per 10 minutes, money-moving writes 20 per minute per user, and most
  other endpoints 100 per minute.

### Responses

Every response uses one envelope:

```json
{
  "success": true,
  "data": { "reference": "TX-6A18A209EF04494FAA", "status": "PENDING" },
  "message": "Remittance initiated",
  "request_id": "9746d906-b906-464b-b042-4a30ca15f0cf",
  "timestamp": "2026-11-13T16:06:32Z"
}
```

```json
{
  "success": false,
  "error": {
    "code": "TIER_LIMIT_EXCEEDED",
    "message": "This transfer would take you over your daily sending limit of 500 USD for your verification level. You can send up to 120.00 USD more in the next 24 hours. Transfers you have started but not paid count until you cancel them.",
    "details": { "period": "daily", "kyc_tier": 1, "limit_usd": "500", "used_usd": "380.00", "remaining_usd": "120.00", "amount_usd": "200.00" }
  },
  "request_id": "0e46bb70-6bb2-4c2b-96b2-b35c46c3017b",
  "timestamp": "2026-11-13T16:06:32Z"
}
```

- Use `error.code` in your logic (it does not change) and `error.message` for display (its wording
  may improve). `details` carries extra facts, for example `details.field` on a validation error.
- Quote `request_id` when you report a problem: it finds the server's log line.
- List endpoints take `?page=1&limit=20` (and usually `sort_by`, `sort_order`), and add
  `"pagination": {"page", "limit", "total", "total_pages", "has_next", "has_prev"}` beside `data`.

### How this guide is organised

1. **Start here** and **Key concepts**: read once.
2. **Blinx payouts (payout rails)**: how administrators switch Blinx payouts on.
3. **Endpoints you already have**, and answers to questions asked more than once.
4. **API Change Log**: newest first. Read the entries since your app's last release.
5. **Key flows**: the main journeys, in the order you call the endpoints.
6. **Endpoint reference**: every endpoint, generated from the code -- parameters, request fields and
   response codes.

---

## Key concepts

**app_context.** Every sign-in names the app: `user`, `teller`, `merchant` or `admin`. An account
can only sign in to its own app; the wrong one is a bare 403, on purpose, so roles cannot be probed.
A merchant account reaches only `/api/v1/merchant/*`, and every request is scoped to that merchant's
own customers, payments and reports: another merchant's record is a 404.

**KYC tier and limits.** An individual's verification tier (0-4) sets how much they may send:

| Tier | Per day (rolling 24 hours) | Per month (calendar month, UTC) |
|---|---|---|
| 0 | 100 USD | 300 USD |
| 1 | 500 USD | 2,000 USD |
| 2 | 3,000 USD | 15,000 USD |
| 3 | 10,000 USD | 50,000 USD |
| 4 | not limited by this table | not limited by this table |

Every send path enforces them (`422 TIER_LIMIT_EXCEEDED`, with `remaining_usd`). Business accounts
are not limited by this table. The tier rises through identity verification (`/kyc/*` for a person,
`/kyb/*` for a business).

**How money moves.** The sender never pays Syka in the app. A send returns a `checkout_url`, a page
hosted by the payment provider that collects the money (TransFi, or Blinx on the routes it serves),
where the sender pays by mobile money, bank or card. The collected money settles as USDC in Syka's
account with the provider, and the provider then pays the recipient's bank or mobile-money account.
Rules that administrators control decide which provider carries each leg; provider names never
appear in the user, teller or merchant apps' responses. **Every user wallet reads 0**: Syka keeps no
customer balances, so never build "insufficient funds" or "top up" screens.

**Transfer statuses.**

| Status | Meaning |
|---|---|
| `INITIATED` | Created; the checkout is being opened (brief). |
| `PENDING` | Waiting for the sender to pay at the checkout. On a teller send: the payout is being confirmed -- do not hand the cash back. |
| `PROCESSING` | The payment arrived; the payout to the recipient is under way. |
| `COMPLETED` | The recipient was paid. |
| `FAILED` | Did not go through, usually because the checkout payment failed. A payout problem after the money arrived puts the transfer `ON_HOLD` instead. |
| `CANCELLED` | Cancelled before payment (`POST /transactions/{reference}/cancel`), or rejected by a merchant's manager. |
| `ON_HOLD` | Held for review by Syka: compliance, a payment from someone other than the sender, or a payout that needs an operator. Show "under review"; the reason is never shown outside the admin app. |
| `PENDING_APPROVAL` | A merchant payment waiting for the merchant's own manager. |
| `REVERSED` | Reversed by Syka; any refund is arranged by Syka support. |

A status can move "backwards" in rare cases (a CANCELLED or FAILED transfer becomes ON_HOLD when
money arrives after all), so refresh a transfer when a notification about it arrives instead of
caching it.

**Quotes expire.** A quote holds its price for 90 seconds; a quote made at a teller's counter holds it
for 5 minutes. Count down from `expires_at` on the response, not from a fixed number; after it, quote
again (`QUOTE_EXPIRED`).

**Idempotency.** Every POST that moves money needs an `Idempotency-Key: <uuid>` header:
`POST /transactions/send`, `/transactions/bulk`, `/invoices/shared/{token}/pay`,
`/merchant/payments`, `/teller/transactions/create`, `/onramp/initiate`, `/offramp/initiate`.
Generate a new UUID for each new attempt and send the SAME one when retrying an attempt after a
network error: within 24 hours the server answers with the original status and body, adds the header
`Idempotency-Replayed: true`, and moves no money twice. A key belongs to the signed-in user and the
endpoint. If an attempt FAILED before anything reached the payment provider, its key is released, so
the retry is a fresh attempt.

**Errors you will meet.** Match on `code`; the statuses are a guide.

| Code | Status | Meaning | What to do |
|---|---|---|---|
| `PROVIDER_UNAVAILABLE` | 503 | A payment provider is not accepting requests. | "Try again later". Never log the user out. |
| `TIER_LIMIT_EXCEEDED` | 422 | Over the tier's daily or monthly limit. | Show `details.remaining_usd`; suggest verifying further. |
| `KYC_REQUIRED` | 422 | The sender is not verified. | Start identity verification. |
| `KYC_UPGRADE_REQUIRED`, `KYB_REQUIRED` | 422 | The provider needs a higher verification level for this transfer. | Start the next KYC tier or KYB level. |
| `VERIFICATION_REQUIRED` | 422 | Verification is optional in this country, but not on this route. | "Verify your identity to send on this route". |
| `CONTACT_NOT_VERIFIED` | 422 | The provider's own email or phone check is pending (see "Two verifications"). | Show `details.how_to_resolve`. |
| `IDENTITY_REVIEW_REQUIRED` | 422 | Identity details changed and are being reviewed. | "Under review". |
| `QUOTE_EXPIRED` | 422 | The quote is too old. | Quote again. |
| `ROUTE_CHANGED` | 409 | The route the quote was priced on can no longer be used. | Quote again, with `receive_country` and the recipient's `receive_payment_code`. |
| `UNSUPPORTED_CORRIDOR`, `CORRIDOR_BLOCKED` | 422 | This route is not offered. | Offer another currency or method. |
| `INVALID_PAYOUT_DETAILS` | 400 | The recipient's details break the payment method's rules (`details.field`). | Fix the recipient. |
| `INSUFFICIENT_BALANCE` | 422 | Syka's own balance at the provider cannot cover this payout. It is never the user's balance. | At the counter: the send failed, so hand the cash back. Elsewhere: try later. |
| `PAYOUT_FLOAT_LOW` | 503 | The same, caught before anything was created. | Try later; at the counter, do not take the cash. |
| `VELOCITY_LIMIT` | 422 | The provider's risk check paused this sender. | "Try again in 24 hours". |
| `MANUAL_REVIEW` | 422 | The provider is reviewing this account or device. | "Try again in 24-48 hours". |
| `REFRESH_TOKEN_RACE` | 409 | Two refreshes ran at once. | Use the tokens the other refresh received. |

---

## Sending through Blinx: what must be true

**A higher priority alone does not send a transfer through Blinx.** The server chooses a provider for
each of a transfer's two legs: the **collection** (taking the sender's money) and the **payout**
(paying the recipient). A provider is a candidate for a leg only if it qualifies for that transfer;
priority only orders the providers that qualify. With the default `split_mode` (`when_needed`), one
provider carries both legs whenever one can, so if Blinx fails either leg, TransFi carries the whole
transfer, whatever the priorities say.

Blinx qualifies when all of this is true:

| Leg | What must be true | Where to see or set it |
|---|---|---|
| collection | The **sender's registered country** is one where Blinx collects: Nigeria, Kenya, Tanzania, Uganda and others, **not Ghana**. The quote takes the country from the customer's account, never from the currency: an NGN payment by a customer registered in Ghana cannot be collected by Blinx. | The customer's `country` (`GET /merchant/customers`; `GET /users/me` in the user app). A new merchant customer gets it from `individual.country_code` or `business.registration_country` on `POST /merchant/customers`. |
| collection | The amount is within Blinx's limits for that country. **Nigeria: 2,500 to 30,000,000 NGN, by bank only.** | Outside them the quote answers `422 AMOUNT_OUT_OF_RANGE`. |
| both | If the routing policy lists countries for Blinx (`collect_countries`, `payout_countries`), the country is in the list. An empty list means every country Blinx serves. | `GET /admin/config/routing/policy`, `PUT /admin/config/routing/policy` |
| payout | The recipient's payment code is mapped to a Blinx network in the recipient's country. | "Blinx payouts" below. |
| both | Blinx is not switched off, and its circuit breaker is not open after repeated failures. | `GET /admin/partners` (the `routing` block) |

Blinx pays recipients from Syka's USDC vault at Blinx (`GET /admin/partners/blinx/balance`). When
Blinx also collected the transfer, the payment settles into that vault first. When TransFi collected
it, the vault must already hold the payout, or the quote answers `503 PAYOUT_FLOAT_LOW`. If the vault
cannot cover a payout when it is due, the payout waits and the server tries it again.

### Switching a provider off does not choose another one

`PUT /admin/partners/{name}/availability` with `"state": "down"` or `"maintenance"` stops that
provider for every NEW transfer, on every corridor and in every app, until someone sets it back.
Transfers already under way are not affected. It does not make Blinx qualify: if Blinx fails a leg,
that leg is left with no provider, and the quote answers `503 PROVIDER_UNAVAILABLE`. That includes
every corridor Blinx does not serve at all (senders in Ghana, USD, INR...). Set it back with
`PUT /admin/partners/transfi/availability`:

```json
{ "state": "auto", "reason": "Back to automatic after a routing test" }
```

`reason` is required (5 to 500 characters) and recorded. Keep this switch for a real provider
outage. If quotes suddenly answer 503, `GET /admin/partners` shows whether a provider was switched
off.

### Sending one corridor through Blinx: a pinned rule

To test Blinx on one corridor, add a routing rule instead of switching TransFi off.
`POST /admin/config/routing/rules` (ADMIN, SUPER_ADMIN):

```json
{
  "name": "Merchant NGN to NGN on Blinx",
  "kind": "rule",
  "leg": "both",
  "match": { "channel": "merchant", "send_currency": "NGN", "receive_currency": "NGN" },
  "providers": ["blinx"],
  "pinned": true,
  "reason": "Testing merchant payments in Nigeria on Blinx"
}
```

`pinned: true` means these providers only, for the transfers the rule matches; every other transfer
is routed as before. A matching transfer Blinx cannot take is refused with a reason instead of going
to TransFi: for example `422 UNSUPPORTED_CORRIDOR` with `details.leg: "collect"` for a customer
registered in Ghana. `GET /admin/config/routing/rules` lists the rules;
`DELETE /admin/config/routing/rules/{id}` removes one (or save it with `"active": false` to keep its
record).

### Check before quoting: simulate with the quote's own facts

`POST /admin/config/routing/simulate` gives the decision a quote would get, but only when it is given
the same facts the quote uses. Nothing is created.

| Field | For a merchant payment |
|---|---|
| `channel` | `merchant` (`user` for the user app, `teller` at the counter) |
| `user_type` | `individual` or `business`: the customer's account type |
| `send_country` | the **customer's registered country**, not the currency's country |
| `send_currency`, `receive_currency` | as on the quote |
| `receive_country` | the recipient's country |
| `send_rail` | the quote's `send_payment_type`, for example `bank_transfer` |
| `payout_rail` | the recipient's payment type (`receive_payment_type`), for example `bank_transfer` |
| `payout_code` | the recipient's payment code (`receive_payment_code`) |

In the answer, `data.decision.collect` and `data.decision.payout` name the providers, and
`data.decision.considered[]` gives a `reason` for each provider turned down for a leg. A provider that
a pinned rule leaves out is not listed at all.

| `reason` | Meaning | What to do |
|---|---|---|
| `country_not_declared` | The routing policy lists countries for this provider, and this one is not among them. | Test with a customer registered in a listed country, or change the policy. |
| `rail_not_mapped` | No mapping for the recipient's payment code in that country. | Map it ("Blinx payouts" below). |
| `down`, `maintenance` | An administrator switched the provider off. | Set it back to `auto`. |
| `unhealthy` | The circuit breaker is open after repeated failures. | Wait two minutes, then check the provider's health. |
| `corridor_refused` | The provider answered in the last 10 minutes that it does not serve this currency. | Use a corridor it serves. |
| `customer_not_registered` | The provider serves only verified senders, and this one is not verified. | Verify the customer. |
| `capability_missing`, `not_registered` | The provider cannot do this leg, or is not switched on on this server. | Nothing to do in the app; ask the backend team. |

**Testing a Blinx payment.** Blinx payments cannot be simulated (`422 SIMULATION_NOT_SUPPORTED`).
Open the `checkout_url`, accept as the payer, and pay with test account `1111111111` (settles) or
`0000000000` (fails). The name the payer gives must be the sender's, or the transfer is held for
review (`ON_HOLD`) before anything is paid out.

---

## Blinx payouts: switched on by an administrator (payout rails)

**Blinx pays nobody until an administrator allows it.** An administrator maps each of OUR payment
methods in a country -- for example "M-PESA in Kenya" -- to one of Blinx's payout networks. Only then
may Blinx pay recipients who use that method; every other recipient keeps being paid by TransFi.
This lets Syka switch Blinx payouts on one country and one payment method at a time, and off again.

Three words used below:
- **payment code**: our name for a recipient's payment method, as saved on a beneficiary
  (`payment_code`, taken from `GET /config/payment-methods?direction=withdraw&currency=KES`). The
  examples use `mpesa`; use the exact code your beneficiaries carry.
- **network**: one of Blinx's banks or mobile-money operators in a country, with Blinx's own id.
- **payout rail**: the mapping from (provider, country, payment code) to exactly one network.

| Endpoint | What it does | Who may call it |
|---|---|---|
| `GET /admin/partners/{name}/networks?country=&payment_code=` | Blinx's networks in a country, read live from Blinx | any admin role |
| `PUT /admin/config/payout-rails` | Create, change or switch off one mapping | ADMIN, SUPER_ADMIN, FINANCE_ADMIN |
| `GET /admin/config/payout-rails?provider=&country=` | List the mappings, active and switched off | any admin role |
| `POST /admin/config/routing/simulate` | Check where a transfer would go, and why | any admin role |

### Step 1: list Blinx's networks in the country

`GET /admin/partners/blinx/networks?country=KE&payment_code=mpesa`

With `payment_code`, the networks whose name resembles it are marked `suggested` and listed first.
That is a hint for a person; nothing is mapped automatically. `mapped_codes` lists our payment codes
already pointing at a network. Blinx's sandbox answered this on 2026-11-20 with 43 Kenyan networks
(the first three are shown):

```json
{
  "success": true,
  "data": {
    "provider": "blinx",
    "country": "KE",
    "networks": [
      { "network_id": "net_cb9da1d0e8bd453e823fa38ac9a45b43", "name": "M-PESA",
        "channel": "momo", "country": "KE", "suggested": true },
      { "network_id": "net_590b264da7bd49e5aaf8d3fd84560368", "name": "ABSA Bank Kenya",
        "channel": "bank", "country": "KE" },
      { "network_id": "net_72a36443d46749babdf50422029468ed", "name": "African Bank Corporation Limited",
        "channel": "bank", "country": "KE" }
    ]
  },
  "message": "Payout networks",
  "request_id": "...",
  "timestamp": "..."
}
```

**Always take `network_id` from this list, never from a saved copy or this guide.** Blinx changes its
list: between 2026-11-13 and 2026-11-20 it grew from 3 to 43 Kenyan networks, and every id changed
format (from UUIDs to `net_...`). The sandbox and production lists also have different ids.

Errors: `422 UNSUPPORTED_CORRIDOR` (Blinx does not pay out in that country),
`422 PROVIDER_HAS_NO_NETWORKS` (asked for TransFi, which takes our payment codes directly),
`404 PARTNER_NOT_FOUND`, `503 PROVIDER_UNAVAILABLE`.

### Step 2: map the payment code to one network

`PUT /admin/config/payout-rails`

```json
{
  "provider": "blinx",
  "country": "KE",
  "payment_code": "mpesa",
  "network_id": "net_cb9da1d0e8bd453e823fa38ac9a45b43",
  "reason": "M-PESA recipients in Kenya are paid on Blinx's M-PESA network"
}
```

Answer (200), the saved mapping:

```json
{
  "id": "6754a1c2e4b0f1a2b3c4d5e6",
  "provider": "blinx", "country": "KE", "payment_code": "mpesa",
  "network_id": "net_cb9da1d0e8bd453e823fa38ac9a45b43",
  "network_name": "M-PESA", "channel": "momo",
  "active": true,
  "reason": "M-PESA recipients in Kenya are paid on Blinx's M-PESA network",
  "updated_by": "665f...", "updated_at": "2026-11-20T17:00:00Z", "created_at": "2026-11-20T17:00:00Z"
}
```

Rules:
- `network_id` must be in Blinx's live list for that country, or it is `422 UNKNOWN_NETWORK`. The
  network's name and channel are copied from that list, never typed.
- One payment code maps to exactly one network. Sending the same provider, country and payment code
  again changes the mapping.
- `reason` is required (5 to 500 characters) and recorded with who made the change.
- It applies to the next quote. A transfer already created keeps the network it was sent with,
  except that releasing a held payout reads the mapping again.
- A payment code that stands for many banks (the bank is chosen inside the recipient's details)
  cannot be mapped. Those recipients stay on TransFi.

### Step 3: check where a transfer would go

`POST /admin/config/routing/simulate`

```json
{
  "channel": "user", "user_type": "individual",
  "send_country": "NG", "send_currency": "NGN",
  "receive_country": "KE", "receive_currency": "KES",
  "payout_code": "mpesa"
}
```

`data.decision.payout` names the provider that would pay the recipient. `data.decision.considered[]`
lists every candidate for each leg, with a `reason` when it was rejected: `rail_not_mapped` means
that provider has no active mapping for this payment code. Nothing is created.

### Nigeria: one mapping per bank

In Nigeria a recipient's payment code names their bank:
`GET /config/payment-methods?direction=withdraw&currency=NGN` lists one code per bank (about 100 on
2026-12-06, for example `access_bank`, `gtb`, `opay`), all with `payment_type: bank_transfer`. Blinx
lists about 450 Nigerian banks, all with `channel: bank`. So Blinx can pay a Nigerian recipient only
when that recipient's own bank code is mapped, and every bank needs its own mapping:

1. `GET /config/payment-methods?direction=withdraw&currency=NGN`: our code for the bank.
2. `GET /admin/partners/blinx/networks?country=NG&payment_code=gtb` (with that code): find the SAME
   bank in Blinx's list. `suggested` is only a match on the name: read the name before you choose.
3. `PUT /admin/config/payout-rails` with `"country": "NG"`, that `payment_code`, the bank's
   `network_id` and a reason.

**Never map a code to a different bank.** The payout goes to the recipient's account number at the
bank you mapped, so a wrong mapping sends it to the wrong bank: at best Blinx refuses it, and the
transfer is held for a refund. Check what is mapped with
`GET /admin/config/payout-rails?provider=blinx&country=NG`, and correct a mapping by sending the same
`payment_code` again with the right `network_id`.

A recipient whose bank is not mapped is paid by TransFi. Under a pinned rule that allows only Blinx,
that recipient cannot be paid until their bank is mapped.

### Switching a mapping off

`PUT /admin/config/payout-rails` again with `"active": false` (no `network_id` needed) and a reason.
The mapping is kept, shown as inactive by `GET /admin/config/payout-rails`, and new transfers to
recipients with that payment method go back to TransFi. There is no delete.

### What the user, teller and merchant apps see

Nothing new in the payloads: provider names never appear. Two answers can now come from the send
endpoints (`POST /transactions/send`, `POST /teller/transactions/create`, `POST /merchant/payments`,
and scheduled and bulk runs) on routes where Blinx pays out:
- **`409 ROUTE_CHANGED`**: the quote was priced for Blinx before the recipient's payment method was
  known, and this recipient's method is not mapped. Quote again with `receive_country`,
  `receive_payment_code` and `receive_payment_type`; the new quote goes to a provider that can pay
  them. Scheduled and bulk sends re-quote by themselves.
- **`400 INVALID_PAYOUT_DETAILS`** with `details.field`: the recipient's details cannot be put in the
  form Blinx's network needs. For mobile money, the number must be a valid MOBILE number of the
  recipient's country (not a landline); for a bank, an account number is required. Ask the sender to
  fix the recipient.

To avoid the 409, send `receive_country`, `receive_payment_code` and `receive_payment_type` on
`POST /transactions/quote` whenever the recipient is already chosen. Blinx is considered for a
payout only when the quote names the recipient's country.

### What the admin app sees

`GET /admin/transactions` and `GET /admin/transactions/{reference}` add, for a Blinx payout:
- `payout_network`: `{provider, network_id, network_name, channel}`, the network it was sent on;
- `delivered_amount`: what Blinx reports the recipient received, in `receive_currency`;
- `delivery_discrepancy: true` when that differs from `receive_amount`.

Blinx prices each payout again just before sending it, so the amount delivered can differ slightly
from the quote. The transfer still completes, and admins with the `payout_amount_differs` alert on
(in-app and email by default) are told, to reconcile the difference.

### Before production

The sandbox and production use separate Blinx accounts, with separate network lists and ids: map
production on its own. Blinx pays from Syka's USDC vault at Blinx, which must be funded first.

---

## Endpoints You Already Have

We reviewed all 142 endpoints in `Syka Missing Endpoint.pdf`. **About 23 of them already exist** --
usually under a path you didn't know about. Please check this table before filing a request; it is
the fastest way to unblock a screen.

### Syka Merchant app -> **now built at `/api/v1/merchant/*`**

**SUPERSEDED (2026-08-29).** This section used to map the merchant app's screens onto the teller
endpoints as a stopgap. It no longer applies: the merchant app has its own namespace, its own app
context and all 41 endpoints. See the change-log entry at the top of this file.

Do **not** point a merchant account at `/teller/*` -- it will 403, and it always would have: a
merchant token carries `app_context: "merchant"`, which the teller routes reject. The teller
endpoints also have no ownership scoping, so they were never a safe stand-in for an external party.

| You asked for | Use |
|---|---|
| `GET /customers` (search + filters) | `GET /merchant/customers?q=&status=&risk=&branch_id=&page=&limit=` |
| `POST /customers` (6-step KYB) | `POST /merchant/customers` (individual or corporate) |
| `GET`/`PUT /customers/{id}` | `GET`/`PUT /merchant/customers/{id}` |
| `GET /customers/{id}/transactions` | `GET /merchant/customers/{id}/transactions` (returns a rollup too) |
| `POST /payments/quote` | `POST /merchant/payments/quote` |
| `POST /payments` | `POST /merchant/payments` (idempotent; read `action`) |
| `GET /payments/{id}` | `GET /merchant/payments/{reference}` (full record + live stages, since 2026-10-08) |
| `GET /payments?status=processing` | `GET /merchant/payments?status=PROCESSING` |
| `GET /payments/{id}/receipt` | `GET /merchant/payments/{reference}/receipt` |


### Syka Admin

| You asked for | Use today |
|---|---|
| `GET /admin/staff` | `GET /admin/users?account_type=admin` -- works now |
| `PUT /admin/staff/{id}` (identity/status) | `PUT /admin/users/{user_id}` * `PUT /admin/users/{user_id}/status` (role: new `PUT /admin/users/{user_id}/role`) |
| `GET /admin/users/{id}/risk-assessment` | `GET`/`PUT /admin/compliance/risk/{user_id}` (no scored breakdown yet) |
| `GET /admin/treasury/summary`, `/fiat-balances` (partly) | `GET /admin/partners/{name}/balance` (any provider; `GET /admin/transfi/balance` is an alias) * `POST /admin/transfi/prefund` * `/admin/treasury/*` reports flow, not balances |
| `GET /admin/revenue/summary` | Built (2026-08-15): `GET /admin/revenue/summary`, plus `/admin/revenue/by-source`, `/trend`, `/by-country`, `/by-partner`, `/top-customers`; also `GET /admin/reports/revenue` (file download) |

### Syka Web App

| You asked for | Use today |
|---|---|
| `POST /transactions/bulk/upload` | Now built -- but `POST /transactions/bulk` with `items[]` already existed and still works |
| `POST /beneficiaries/resolve` | `POST /beneficiaries/{id}/verify` -- !! structural check only, **not** real account-name resolution |
| `GET /fx/rates?base=&pairs=` | `GET /exchange-rates?base=&quotes=` (see the change log) |
| `GET /transactions` param extensions | Now built -- see the change log |
| `POST /users/me/email/verify` + `/confirm` | Now built (registration-flow verification already existed at `POST /auth/register/verify-email`) |
| `POST /treasury/alerts/{id}/dismiss` | `DELETE /rate-alerts/{id}` -- rate alerts already exist (`GET`/`POST /rate-alerts`, `DELETE /rate-alerts/{id}`) |
| Treasury "smart alerts" feed (2026-10-08) | `GET /notifications?type=rate_alert` + `GET /rate-alerts`. Rate only -- see "The Treasury page" |
| `GET /treasury/summary`, `/treasury/yield`, `/yield/history`, `/yield/allocation` (2026-10-08) | Cannot be built -- no balances, no yield product. See "The Treasury page" |
| Invoice id / copy on a transfer (2026-10-05) | `payment_reference` on sends + `POST /transactions/{reference}/documents` (new, see the change log) |

### Needs a third-party provider (not scheduled)

These cannot be built until a provider is selected and contracted. Please tell us which matter most
so selection can start.

| Feature | What it needs |
|---|---|
| **Virtual cards** (`/cards/*`, 11 endpoints) | A card issuer / BIN sponsor. !! `GET /cards/{id}/pin` is not implementable as specified -- PINs live in the issuer's HSM and are never returned by an API. `GET /cards/{id}/sensitive` (full PAN + CVV) puts us in PCI-DSS scope unless it's the issuer's hosted reveal. Both need redesigning around a one-time reveal token rendered in an issuer iframe. |
| **Account-name resolution** (`/beneficiaries/resolve`, and the name-check half of bulk validate) | A bank account-name verification API |
| **Yield / APY** (`/treasury/yield`, `/yield/history`, `/yield/allocation`) | A yield provider AND a licence to hold and invest customer money -- there is no yield product to report on |
| **Treasury balances** (`/admin/treasury/stablecoins`, `/fiat-balances`, `/reconciliation`, `/transfer`, `/convert`) | Custody/chain data and partner bank statements |
| **KYC documents** (`GET /admin/users/{id}/kyc-documents`) | We never receive KYC documents -- Sumsub/TransFi hold them. Needs a provider document API. |
| **PEP / adverse-media screening** (`GET /admin/users/{id}/screening`, partly) | A screening vendor. The *internal watchlist* half is built and live now. |

### Why there is no wallet-to-wallet conversion

**Asked again on 2026-10-01 for the Treasury page's "convert one currency to another" section.
The answer has not changed, and the reason is worth having in one place.**

`POST /wallets/convert`, `POST /wallets/convert/quote`, `GET /treasury/summary`,
`GET /wallets/{currency}/deposit-details` and `POST /wallets/{currency}/statement` all assume Syka
holds customer money in named balances. **We do not.** Converting between a user's own balances
requires us to hold both of them, and holding customer funds is a **licensing** decision -- answered
**no** on 2026-08-07 (PRD Sec 7.3). It is not a missing endpoint and not a third-party gap; there is
nothing to convert.

Concretely: every user wallet reads `0.00` and always will. No code path credits or debits one.
`GET /wallets/{currency}/ledger` returns an empty list for the same reason -- the double-entry ledger
posts against internal settlement accounts, not user wallets. `/admin/treasury/*` reports **flow,
not balances**, which is why `treasury_management` is a permanent zero there rather than being
omitted.

**What you CAN build that screen on, today:**

| You want | Use |
|---|---|
| A live rate board, several pairs at once | `GET /exchange-rates?base=GHS&quotes=USD,EUR,NGN` |
| "Convert 500 GHS to CAD" with real, fee-inclusive figures | `POST /transactions/quote` -- returns `rate`, `fee`, `total_cost`, `receive_amount` |
| Actually moving that money | `POST /transactions/send`. It goes to a bank or mobile money account, not an in-app balance |

A conversion **calculator** works now and is a faithful screen. A conversion **button that moves
money between two balances you hold with us** cannot be built, and shipping something that looked
like one would be promising a product we are not licensed to run.

### Why a recipient does not see your transfer

**Reported on 2026-10-01: "the account I send money to, the transaction never reflects on their
end". This is by design, and the "they are unverified accounts" theory is a red herring -- a fully
verified Syka user would see nothing either.**

A payout recipient is a **rail, not an account**. When you send to a Ghanaian mobile-money number,
that number is a destination we hand to the payment provider; it is not linked to a Syka user even
if the same person happens to have one. The transfer carries exactly one user-linked party, the
SENDER, so it appears in the sender's history and nowhere else. The money arrives in the
recipient's mobile money or bank account -- not in the Syka app, where every balance is zero
anyway.

This is also why `direction` on a transaction is only ever `debit` today (except ONRAMP). It becomes
a real money-in-vs-money-out view only when inbound remittances to Syka users are modelled, which is
a product decision nobody has taken.

**What the recipient DOES get** is an out-of-band SMS or email when the payout settles, if the rail
carries a phone or email. That had a real bug -- the number we handed the gateway was not in E.164,
so nothing could be delivered -- which is fixed; see the change log. `GET /transactions/{reference}`
now reports `recipient_notification` so you can show the sender whether we reached them.
**Note:** no server has SMS credentials yet, so the SMS channel currently reads `skipped`.

### Does every payment go through compliance screening?

**Asked 2026-10-02 about the merchant app's "Screening Payment -- Awaiting compliance screening"
step. Yes, every payment is screened -- and there is nothing for the app to call or wait for.**

It is screened twice, automatically:
1. **By the payment provider (TransFi)** -- the licensed entity -- on every order it handles
   (sanctions, transaction monitoring). That is its regulatory duty and runs on its side. **Blinx does
   no screening of its own**, so on a route Blinx carries our screening is the only one: if it cannot
   run, the transfer is held for review rather than sent (since 2026-10-29).
2. **By us**, inside the same request that creates the payment (`POST /transactions/send`,
   `POST /merchant/payments`, the teller send): our internal watchlist and our monitoring rules
   (threshold, velocity, structuring, high-risk countries). It takes milliseconds and runs BEFORE any
   money moves -- no checkout link exists until it has passed.

So by the time the create call returns, screening is already done:
- **Passed** -> the payment proceeds; `compliance_screening.status` is `passed`.
- **Held** -> `status: ON_HOLD` (a merchant payment shows `compliance_held: true`),
  `compliance_screening.status: under_review`, no money is taken, and a compliance officer releases
  or rejects it from the admin app. `failure_reason` then only says the transfer is being reviewed --
  never why.

**For the UI:** draw "Screened" as a completed step from `compliance_screening` (or the
`screening_passed` timeline event), and "Under compliance review" only while the status is
`ON_HOLD`. Do not draw a waiting step. Today no monitoring rules are configured, so only the
watchlist (plus the provider's own screening) applies -- rules are set in the admin app
(`/admin/compliance/rules`; amounts are in USD).

**Three stages in that screenshot do not exist in this product:** "Debiting Customer Account" (we
never debit an account -- the customer pays through the provider's checkout), "Awaiting Blockchain
Confirmation" (we never observe a blockchain; the provider settles), and "Payment Method: Crypto"
(suppliers are paid in fiat to a bank or mobile-money account). The real stages are the `events` on
`GET /merchant/payments/{reference}`: created -> screened -> payment collection started/settled ->
payout to recipient started/settled -> completed.

### Paying a shared invoice: where the money goes

**Asked 2026-10-08: "If I create an invoice in Ghana to be paid to my MTN Mobile Money wallet and a
payer in Nigeria pays it from their bank account, is it guaranteed I get cedis in that MTN wallet?"**

**The destination is fixed -- yes.** Step by step:
1. The issuer creates the invoice in **GHS** with their payout rail: `payout_country: GH`,
   `payment_code: mtn`, `payment_type: local_wallet` and their number. It is validated against the
   provider's GHS mobile-money rules when saved, stored encrypted, and never shown to a payer.
2. The payer must be a **signed-in, verified Syka user** (there is no anonymous checkout). They open
   the link and quote with `POST /invoices/shared/{token}/quote`, choosing THEIR OWN currency and
   funding method -- e.g. `send_currency: NGN` with a bank deposit method from
   `GET /config/payment-methods?direction=deposit&currency=NGN`. The payer's rail and the issuer's rail
   are independent.
3. The price is **receive-anchored**: the issuer gets exactly the invoice amount in GHS; the payer pays
   that plus fees and exchange.
4. The payer pays (`POST /invoices/shared/{token}/pay`). The provider collects the naira, settles it as
   USDC into Syka's account, and only then creates the payout -- **in GHS, for the exact invoice
   amount, to `mtn`, to the number on the invoice.** Any exchange-rate move in between is absorbed by
   Syka, not the issuer.
5. When the payout completes, the invoice flips to `paid` with the transfer's `payment_ref`; the
   payer's transfer carries `invoice_number`.

**Not guaranteed:** MTN can refuse the credit (wallet limits, an inactive number, or a valid number
that is not the issuer's -- the format is checked, the owner's name is not), Syka's provider balance
can be short, or the provider can refuse the payout. Then the transfer goes `ON_HOLD` **with the
payer's money already collected**, until an administrator fixes the details and releases it or arranges
a refund. NGN collection and GHS payout were both enabled at TransFi, and four invoice payments
completed end to end in the 2026-10-03..08 log. (Since 2026-10-12 TransFi rejects Syka's credentials,
so this route is down on the sandbox until TransFi fixes them.)

### The Treasury page (asked a third time, 2026-10-08)

`GET /treasury/summary`, `GET /treasury/yield`, `GET /treasury/yield/history` and
`GET`/`PUT /treasury/yield/allocation` **cannot be built**, for the same two reasons as before:
- **There is no balance.** Syka holds no customer money -- a licensing decision (no, 2026-08-07) --
  so "total balance", "available cash" and "balance placed in yield" are always zero. See "Why there is
  no wallet-to-wallet conversion" above.
- **There is no yield product.** No earnings, no APY, no provider. A stored "allocation percentage"
  would be a switch that does nothing -- and if it did something, it would be investing customer money,
  which is a licence of its own.

**Smart alerts:** only RATE alerts are real. Use `GET`/`POST /rate-alerts` and `DELETE /rate-alerts/{id}` (now with `title`
and `note`) and list fired ones with `GET /notifications?type=rate_alert`. Balance and yield alerts
have nothing to watch. Offer the "rate" category only.

### Not built yet, but no third party needed

**Now built (2026-08-15):** the merchant/agent network admin surface, the commercial-partner CRM,
the applications pipeline and commissions -- see the change log. Revenue analytics shipped in
Wave 2.

Both items once listed here are built:
- **The merchant-facing app** -- live at `/api/v1/merchant/*` since 2026-08-29. See "Key flows".
- **Invoices** -- built 2026-09-12, and payable from their share link since 2026-10-01 (signed-in,
  verified payers only). See "Key flows".

---

## Two verifications, and why that keeps causing bugs

Read this once. It has now cost three separate rounds of debugging, and every symptom it produces
looks like a backend fault.

**A customer has to pass TWO unrelated verifications, run by two different parties.**

| | Syka's | The payment provider's |
|---|---|---|
| What | The OTP at registration (phone, then email) | Its own email/phone check on the person it is being asked to move money for |
| Where you see it | `users.phone_verified` / `email_verified`, the registration flow | `contact_verification` on `GET /kyc/status` and on the merchant customer reads |
| How the customer completes it | Types the OTP into our app | Opens a link the PROVIDER emails them, **valid ten minutes** |
| Can we resend it | Yes | **No.** There is no provider API for it and no documented trigger |

Neither one substitutes for the other, and **neither is KYC**. KYC is a third thing: the hosted
identity session behind `verify_url`.

**The symptoms this explains, all of which have been reported as backend bugs:**

- *"The customer verified their email but the KYC status didn't change."* Correct behaviour. They
  opened the PROVIDER's contact link. That is not KYC; it unblocks transfers, nothing else.
- *"The user is verified but the transfer fails with `CONTACT_NOT_VERIFIED`."* They are verified
  with **us**. The provider is still waiting. Read `error.details.how_to_resolve`.
- *"The link expired in ten minutes and there's no resend."* True, and only of the PROVIDER's email.
  The KYC session link is ours and **is** resumable -- `POST /kyc/tier1/initiate`, or
  `POST /merchant/customers/{id}/kyc/initiate`, returns a live one with `resumed: true`.

**What to build.** When `contact_verification.verified` is false, show
`contact_verification.note` verbatim and tell the customer to look for the provider's email NOW,
before it expires. `email_at` / `phone_at` are when it was sent; an `"initiated"` status with an old
timestamp means it was sent and never opened. Verifying **either** channel is enough.

Full field reference: the 2026-09-04 entry further down.

---

## API Change Log

Breaking or behaviour-changing updates the frontend teams must act on. Newest first.
(Additive/new endpoints are listed too, flagged **non-breaking**.)

### 2026-12-08 -- docs only (all apps): two corrections

**No API change.** Two lines in this guide could mislead:
- `GET /config/countries` described itself as the list "for corridor dropdowns". It is a fixed list in
  the code. It is not updated when a provider adds or drops a country, so it does not say which
  corridors work today. Its description now says so.
- The 2026-10-31 entry said "GH senders are unaffected (TransFi as before)". That holds only while
  routing sends Ghana senders to TransFi and TransFi is switched on. It is marked as corrected.

**What to change:**
- **All apps:** do not build a corridor picker from `GET /config/countries`. To find out whether a
  corridor works, quote it (`POST /transactions/quote`, or the merchant and teller quotes): a corridor
  that cannot be carried is refused with an error code.

### 2026-12-08 -- user and merchant apps: a verification the provider has declined (non-breaking)

`[a Nigerian test account on the sandbox read "Account is restricted" and kept offering "Resubmit verification"]`

| What | Before | Now |
|---|---|---|
| `POST /kyc/tier1/initiate` (and the other KYC/KYB starts) when the provider's screening refuses to create the person | `503 PROVIDER_ERROR` "Payment provider error: Account was declined." | `422 ACCOUNT_RESTRICTED`, with a message saying the verification partner declined the account and to contact support |
| The same call for a person the provider has already declined or blocked | `422 ACCOUNT_RESTRICTED` "Account is restricted. Please contact support." | the same code and status; the message now says the verification partner declined or blocked the account |
| `GET /kyc/status` (and the `kyc` block of `GET /merchant/customers/{id}` and `GET /merchant/customers/{id}/kyc/status`) for such an account | `next_action: resubmit_kyc`, and `can_retry` changed between `false` and `true` from one read to the next | `next_action: contact_support` (**new value**) and `can_retry: false` on every read |
| The in-app notice for a final KYC or KYB rejection (`kyc_rejected`, `kyb_rejected`) | "Please review your details and try again", opening verification | says the decision cannot be retried in the app and to contact support, opening the verification status (`action: view_kyc`) |
| `failure_reason` of a Blinx transfer whose collection or send failed with no reason from Blinx | empty | "The payment provider gave no reason." |

**Why:** the provider's own screening decides these, and once it has declined an account every new
attempt is refused. The app offered a button that could never work.

**What to change:**
- **User and merchant apps:** handle `next_action: contact_support`: show how to reach support
  instead of "Resubmit verification". Hide the resubmit button whenever `can_retry` is `false`.
- **Testers:** use realistic details for a test account: a new email, and a phone number that is not
  a well-known example number. The sandbox screening declined an account that used one.

### 2026-12-06 -- docs only (admin and merchant apps): sending through Blinx

**No API change.** On the sandbox, merchant NGN to NGN payments kept going to TransFi after Blinx's
priority was raised, and every quote answered `503 PROVIDER_UNAVAILABLE` once TransFi was switched
off. Both are the routing working as designed. The guide now says what must be true for Blinx to
carry a transfer: "Sending through Blinx: what must be true" (new, near the top) and "Nigeria: one
mapping per bank" (new, under "Blinx payouts").

**What to change:**
- **Admin app:** do not use the availability switch (`PUT /admin/partners/{name}/availability`) to
  choose a provider: it stops that provider on every corridor. To send one corridor through Blinx,
  add a pinned routing rule (`POST /admin/config/routing/rules`). Map Nigerian payouts bank by bank,
  each code to the same bank. When simulating, use the quote's own facts, above all the customer's
  registered country as `send_country`.
- **Merchant app:** Blinx collects only from customers registered in a country it serves (not
  Ghana), and within its limits (Nigeria: 2,500 to 30,000,000 NGN, bank only). Once the recipient is
  chosen, send `receive_country`, `receive_payment_code` and `receive_payment_type` on
  `POST /merchant/payments/quote`.
- **Testers:** pay a Blinx checkout with test account `1111111111` (settles) or `0000000000`
  (fails), under the sender's own name.

### 2026-11-27 -- BREAKING (admin app): staff must have two-factor authentication

`[owner decision for real money: admin roles can release holds, reverse transfers and change fees]`

Every role the admin app admits (SUPER_ADMIN, ADMIN, COMPLIANCE_OFFICER, FINANCE_ADMIN,
SUPPORT_AGENT) must have two-factor authentication **in production, always**. In the sandbox it stays
off until we switch it on there (`STAFF_2FA_REQUIRED=true`), so nothing changes for testers today.
Customer, teller and merchant sign-ins are unchanged.

| What | Before | Now (when required) |
|---|---|---|
| `POST /auth/login` (app_context `admin`) for a staff member without 2FA | tokens | NO tokens: `two_fa_setup_required: true` and a `setup_token` (valid 15 minutes) |
| `POST /auth/login/2fa-setup` | did not exist | **new**: with `setup_token`, returns the authenticator QR code (`qr_code`, a data URL), `secret` and `url` |
| `POST /auth/login/2fa-setup/confirm` | did not exist | **new**: with `setup_token` and a 6-digit `code` from the app, turns 2FA on and signs in: `auth` (the usual tokens) and `backup_codes` (8, shown only here) |
| `POST /auth/2fa/totp/disable` by such a staff member | allowed | `403 TWO_FA_REQUIRED` |
| `POST /auth/refresh` for a staff session opened without 2FA | new tokens | `401 TWO_FA_SETUP_REQUIRED`: sign in again, which starts the setup |
| `POST /auth/login/pin` by a staff member | tokens (it never asked for a second factor) | `403 PIN_LOGIN_NOT_ALLOWED` |

Staff WITH 2FA sign in exactly as before: `POST /auth/login`, then `POST /auth/login/2fa`.

**What the admin app must do:** when the login answer has `two_fa_setup_required`, show a setup
screen: call `/auth/login/2fa-setup`, show the QR code and the secret, ask for a code, call
`/auth/login/2fa-setup/confirm`, then show the backup codes and ask the person to store them before
continuing (`TOTP_SETUP_EXPIRED`: call `/auth/login/2fa-setup` again for a new code; the setup token
lasts 15 minutes). Treat `TWO_FA_SETUP_REQUIRED` on refresh as "sign in again". Hide "turn off 2FA"
for staff.

### 2026-11-27 -- new (admin app): refunds and the vault reconciliation (non-breaking)

`[the money Syka holds between the legs on Blinx routes]`

| What | Before | Now |
|---|---|---|
| A held transfer refunded at the provider (a Blinx send from the dashboard, a TransFi support refund) | stayed ON_HOLD forever | **new** `POST /admin/transactions/{reference}/refund` with `amount` (USDC that left the account, fees included), `provider_reference` and `note`: the transfer moves to REVERSED and the sender is notified. SUPER_ADMIN, FINANCE_ADMIN. Refused while a payout could still reach the recipient (`409 ALREADY_PAID_OUT`, `PAYOUT_IN_FLIGHT`, `PAYOUT_OUTCOME_UNKNOWN`) |
| `GET /admin/transactions/{reference}` | -- | gains `refund` (amount, currency, provider, provider_reference, note, recorded_by, recorded_at) when one is recorded |
| The Blinx vault | nothing compared it with our records | **new** `GET /admin/treasury/reconciliation?provider=blinx`: Blinx's balance against what our records say it should hold, with the transfers that need a person. SUPER_ADMIN, FINANCE_ADMIN, ADMIN |
| Money moved into or out of the vault by hand | not recorded | **new** `GET` and `POST /admin/treasury/vault-movements` (`opening_balance`, `top_up`, `withdrawal`; the POST is SUPER_ADMIN, FINANCE_ADMIN) |
| Admin alert preferences | -- | a new alert type `vault_low`: the vault fell below the threshold (in production by default 100 USDC) |

A customer sees a refunded transfer as REVERSED with `failure_reason` "Refunded to the sender."

### 2026-11-27 -- internal (no API change): recipient details are encrypted at rest

The recipient's payout details stored on each transfer (bank account numbers, mobile-money phones)
are now encrypted in the database, like saved recipients always were. Every API response is
unchanged.

### 2026-11-26 -- config (sandbox only): any web address may call the sandbox

`[owner decision; two web-app sends were refused on 22 and 23 Nov]`

| What | Before | Now |
|---|---|---|
| Browser calls to the sandbox (CORS) | only from `http://localhost:3000`, `http://localhost:5173`, `https://www.sykabank.com` and `https://sykabank.com` | from any address |
| `success_redirect_url` and `failure_redirect_url` on sends, `redirect_url` on KYC | only on those four sites, otherwise `400 INVALID_REDIRECT_URL`. The web app on `syka-web-app.vercel.app` was refused this way | any http or https address (**non-breaking**) |

Production will keep a fixed list of sites.

### 2026-11-26 -- fix (all apps): amounts in messages are rounded; /health reports no false outage

`[from a frontend screenshot and the sandbox logs]`

| What | Before | Now |
|---|---|---|
| Amounts inside texts: in-app notifications, the recipient's SMS and email, the PDF receipt's lines, merchant activity titles, admin search subtitles | the exact stored amount, e.g. "tester received 277.3490159077961 GHS" | rounded to the currency's decimals: "277.35 GHS". UGX, XOF, XAF, RWF and similar have none, and KWD, BHD and similar have three; crypto amounts are unchanged (**non-breaking**) |
| Amount fields in API responses (`send_amount`, `receive_amount`, ...) | exact | unchanged, still exact: format them in the app |
| `GET /health` when the caller hangs up before it answers | could answer 503 "degraded" with both databases fine | reports a database as down only when it is |

### 2026-11-26 -- fix (user app, admin app): profiles return their identifiers; no future registration date

`[reported by the frontend team, with a screenshot]`

| What | Before | Now |
|---|---|---|
| The company profile: `GET /users/me`, `GET` and `PUT /users/me/corporate`, `GET` and `PUT /admin/users/{user_id}` | no `registration_number` or `tax_id`, so the form came back empty after saving | both returned as saved (**non-breaking**) |
| The personal profile: `GET /users/me`, `PUT /users/me/profile` and the admin views | no `id_number` | returned as saved (**non-breaking**) |
| `PUT /users/me/corporate` (and a merchant registering a business customer) with a `registration_date` later than today | accepted, and sent on to TransFi as the incorporation date | `400 VALIDATION_ERROR`, "registration_date cannot be in the future", with `details.field = "registration_date"` |

**What to change:** fill the forms from these fields. Sending them back unchanged on the next save is
fine: an unchanged value is not an edit, also on a verified account. Stop the registration-date
picker at today.

### 2026-11-26 -- fix (user app, company accounts): bulk validation finds mobile-money payees

`[reported by the frontend team]`

| What | Before | Now |
|---|---|---|
| `POST /transactions/bulk/validate`, a row whose Account Number is a saved mobile-money beneficiary's phone number | `unmatched`: only bank account numbers were compared | `matched`, however the number is written: `0545707532`, `545707532`, `+233 54 570 7532` or `233545707532` |
| An Account Number starting with `+` | `invalid` ("5-34 letters, digits, spaces or hyphens") | accepted |
| A number that two saved beneficiaries share | silently matched to one of them | `unmatched`, with an `error` naming the duplicate and `suggested_action: "remove_duplicate_beneficiary"` (a new value) |

**What to change:** upload and validate again; uploads are kept for 24 hours, so the 21 Nov ones have
expired. Show `error` on unmatched rows as well as invalid ones, and handle the new
`suggested_action`.

### 2026-11-26 -- behaviour (user app, merchant app): a company's verification status updates; basic screening is not verification

`[bug fixes, from the sandbox logs of 2026-11-22 to 11-26]`

| What | Before | Now |
|---|---|---|
| `GET /kyc/status` for a company (and `GET /merchant/customers/{id}/kyc/status` for a business customer) | never updated from TransFi: we asked TransFi's personal endpoints about a company and were told "user not found" on every check | read from TransFi's business verification status. `contact_verification` now shows the company's own email and phone check |
| An account that has only passed TransFi's basic screening of the account (TransFi status `user_approved`, which comes before any KYC or KYB) | could be shown as verified (`kyc_status: "approved"` at tier 0) and allowed to send | stays `not_started` until the verification is actually completed |

**Two sandbox accounts** had been marked verified this way. They were reset to `not_started` on
2026-11-26, and each change is recorded. They need to complete verification to send.

**What to change:** nothing in the requests. A company's verification screen now moves on its own as
TransFi progresses, and `GET /kyc/status` shows `contact_verification` for companies too: show its
`note` when `verified` is false, as for people.

### 2026-11-22 -- behaviour (user app, merchant app): companies can register with TransFi; KYB start names what is missing

`[bug fix, from the sandbox logs of 2026-11-21]`

| What | Before | Now |
|---|---|---|
| Registering a company with TransFi. This happens when the company profile is saved (`PUT /users/me/corporate`, and the merchant app's `POST /merchant/customers` for a business) | TransFi refused every company: we sent the phone in the wrong format, without its country code, and no address | **works** once the registered address has a street or a city, and a postal code. TransFi's own screening then decides. On 2026-11-22 it declined each of our made-up test companies |
| `POST /kyb/standard/initiate` and `POST /kyb/advanced/initiate` for a company that TransFi does not know yet | `422 CORPORATE_PROFILE_REQUIRED`, "Please complete your corporate profile (company name and registration details)", even when the profile was complete | registers the company first, then starts KYB. If something is still missing: `422 CORPORATE_PROFILE_REQUIRED` with a message that names it, and `details.missing`, a list drawn from `company_name`, `registration_number`, `registration_country`, `registration_date`, `registered_address`, `email`, `phone` (**non-breaking**: the code is the same) |
| The same KYB start when TransFi has the company under review | (never reached) | `422 MANUAL_REVIEW`, "Your account is under review by the payment provider. Please try again in 24-48 hours.", the answer the KYC start already gives |

**What to change:**
1. User app, company profile form: collect the registered address (a street or city, plus a postal code)
   before offering business verification.
2. On `422 CORPORATE_PROFILE_REQUIRED`, use `details.missing` to highlight the missing fields.
3. A company that saved its profile before this fix does not need to save it again: starting
   verification registers it.
4. Handle `422 MANUAL_REVIEW` on the KYB start as on the KYC start ("under review, try again later").
   On the sandbox, expect it for made-up test companies: TransFi's screening declines them.

### 2026-11-22 -- behaviour (user app; every app for crashes): directors and owners before the company profile; a crash now answers in JSON

`[bug fix, from the sandbox logs of 2026-11-21]`

| What | Before | Now |
|---|---|---|
| `POST /users/me/corporate/directors`, `POST /users/me/corporate/ubos` and `PUT /users/me/corporate/directors/{director_id}` for a company that has not saved its company profile yet | the server crashed: a bare `500` with no body | **`404 NOT_FOUND`**, "corporate profile not found", `details.resource = "corporate_profile"`. This is the same 404 `GET /users/me/corporate` gives. Nothing is saved. |
| `PUT /users/me/corporate/directors/{director_id}` with an id that is not on the profile | `200`, with nothing changed | **`404 NOT_FOUND`**, "director not found", `details.resource = "director"` |
| One of the requests above from a verified company | could place a compliance review hold, pausing the company's sending, for a change that never happened | refused before any hold is placed |
| Any crash on any endpoint | a bare `500`: no body and no request id | `500` with the standard error envelope: `error.code = "INTERNAL_ERROR"`, `error.message = "An unexpected error occurred"`, plus `request_id` |
| The 404 from `GET /users/me/corporate` | no `details` | also carries `details.resource = "corporate_profile"` (**non-breaking**) |

**What to change:**
1. User app, company accounts: have the user save the company profile (`PUT /users/me/corporate`) before
   showing the directors and owners screens. On a `404` with `details.resource = "corporate_profile"`,
   send them to that profile form.
2. On a `404` with `details.resource = "director"`, reload the director list; it has changed elsewhere.
3. Every app: treat a `500` as "something went wrong" and put its `request_id` in bug reports. It finds
   the server's log line for that request.

### 2026-11-20 -- behaviour (all apps): TransFi works again; a clearer review error; new Blinx network ids

`[ops and the sandbox checks of 2026-11-20]`

| What | Before | Now |
|---|---|---|
| Anything through TransFi on the sandbox (prices, payment methods, KYC start, sends) | `503 PROVIDER_UNAVAILABLE` (TransFi rejected Syka's credentials) | **works** -- new sandbox credentials |
| `POST /kyc/tier1/initiate` (and the other KYC starts) for an account the provider is reviewing | `400 INVALID_REQUEST`, "Invalid request parameters." | **`422 MANUAL_REVIEW`**, "Your account is under review by the payment provider. Please try again in 24-48 hours." |
| Where the provider sends the browser after identity verification | a placeholder address | `https://www.sykabank.com/` |
| Allowed browser origins (`ALLOWED_ORIGINS`) on the sandbox | `http://localhost:3000`, `http://localhost:5173` | also `https://www.sykabank.com` and `https://sykabank.com`. A `success_redirect_url` / `failure_redirect_url` on those sites is accepted. |
| Blinx payout network ids (`GET /admin/partners/blinx/networks`) | UUIDs; M-PESA was "Mobile Wallet (M-PESA)" | `net_...` strings; M-PESA is "M-PESA". Blinx changed its list; no sandbox mappings existed, so nothing needs re-mapping. |

**Webhooks:** Blinx's reach the sandbox and pass the signature check. TransFi's do not arrive yet; the
server asks TransFi for the state of anything unfinished, so transfers and verifications still advance.

**Known limit:** the public rate board (`GET /exchange-rates`) prices 1,000 units by default. For a
currency where that is below the provider's minimum (1,000 NGN is about 0.70 USD) the corridor answers
`INVALID_REQUEST`. Pass a realistic `amount` (for example `?base=NGN&quotes=GHS&amount=50000`).

**What to change:**
1. Handle `422 MANUAL_REVIEW` on the KYC start screens like the send screens already do: "under review,
   try again later". Match on the code.
2. Admin app: always take `network_id` from the live network list; never store or hard-code one.
3. Rate board: send `amount` for NGN and other low-value currencies.

### 2026-11-13 -- ACTION (all apps): the sandbox has an HTTPS address, and works again

**Who must act: every app pointed at the sandbox.** `[ops, 2026-11-13]`

**Why.** From 2026-10-11 until 2026-11-13 the sandbox ran a misconfigured build: it ran in production
mode on the sandbox's data, and it sent its payment-provider calls to itself. Every price and
payment-method lookup failed, sign-up codes were hidden, and new sign-ups could not finish. It was
redeployed on 2026-11-13 with the current code.

| | Before (2026-10-11 to 2026-11-13) | Now |
|---|---|---|
| Base URL | `http://35.174.111.204:9000/api/v1` | **`https://sandbox.35-174-111-204.sslip.io/api/v1`** (preferred). The HTTP address still works: same server, same data. |
| `dev_otp` on sign-up and email steps | missing | returned again |
| Swagger UI and `/swagger-doc.json` | missing | back |
| Calls through TransFi | failed (the server called itself) | reach TransFi, which still rejects Syka's credentials: `503 PROVIDER_UNAVAILABLE` until TransFi fixes them. **Fixed 2026-11-20** (see that entry). |
| Blinx | off | on (sandbox) |
| `GET /health` | old build | reports `environment: sandbox` and both providers |

Production is **not** running. The 2026-10-12 entry announced it at `:9001`, but it never started. It
will start at `https://api.35-174-111-204.sslip.io/api/v1`, and that will get its own entry here.

**What to change:**
1. Point sandbox builds at the HTTPS base URL.
2. Test sign-up again: the codes are back in `data.dev_otp`.
3. Treat `503 PROVIDER_UNAVAILABLE` as "try again later" (see the 2026-10-31 entry). It is what most
   TransFi corridors answer until TransFi fixes Syka's credentials.

### 2026-11-13 -- non-breaking (all apps): the guide lists every endpoint; corrections

**What.** This guide now ends with an **Endpoint reference** generated from the code: every one of the
393 endpoints, grouped by app, with its parameters, request fields and response codes. It is also
published as a web page, regenerated after every API change. The numbered "Part 1-19" walkthrough
became "Key flows", rewritten against the code.

Ten endpoints were live but missing from Swagger (and so from code generators). They are documented
now, unchanged:
- `GET`, `POST /admin/config/kyc-providers`, `PUT`, `DELETE /admin/config/kyc-providers/{id}`;
- `GET /admin/reports/users`, `/admin/reports/revenue`, `/admin/reports/kyc`,
  `/admin/reports/partner-settlement`;
- `GET /offramp/{reference}/status` (switched off with the rest of offramp);
- `POST /webhooks/blinx` (server to server).

**Corrections to what this guide or Swagger said before:**

| Topic | It said | Correct |
|---|---|---|
| `INVALID_PAYOUT_DETAILS` (2026-11-09 entry) | 422 | **400**, as the 2026-09-20 entry says. Also on `POST /admin/transactions/{reference}/release`. |
| Teller send, `quote_id` and `security_token` | optional (Swagger) | **required** since 2026-09-13: `400 QUOTE_REQUIRED`, `403 STEP_UP_REQUIRED` |
| Sign-up | six steps | seven: `POST /auth/register/verify-email` follows personal-info, which needs `email` |
| `INSUFFICIENT_BALANCE` | "the user's balance; show a top-up prompt" | Syka's own balance at the payment provider. Users have no balance; never offer a top-up. |
| Quote method | `GET /transactions/quote` | `POST /transactions/quote` |
| Admin identity review | `GET /admin/kyc/pending`, `PUT .../approve` | `GET /admin/kyc/applications`, `POST /admin/kyc/{id}/approve` and `/reject` |
| Merchant approval of an old payment | `422 QUOTE_TOO_STALE` | approving re-prices (`requote_confirmation_required`); past the approval window `422 APPROVAL_EXPIRED` |
| `POST /auth/login` `app_context` (Swagger) | `user`, `teller`, `admin` | also `merchant` |
| "Coming soon" | sending, saved recipients, cancel, admin identity review | all live |

**What to change:** nothing, unless your code relied on one of the corrected statements: the status of
`INVALID_PAYOUT_DETAILS`, or the teller send fields.

### 2026-11-09 -- behaviour (every app that sends): Blinx can now pay out

**What.** Blinx can now pay recipients (from Syka's USDC vault at Blinx), not only collect. It
does so ONLY where an administrator has mapped the recipient's payment method -- a country plus the
`payment_code` saved on the beneficiary -- to one of Blinx's banks or mobile-money networks (admin
entry below). With no mappings, nothing changes: TransFi pays out as before. Provider names never
appear in your payloads.

New answers from `POST /transactions/send` (also `/teller/transactions/create`, merchant payments,
scheduled and bulk), only on routes Blinx pays out:
- `409 ROUTE_CHANGED`, message "This recipient cannot be paid on the route this quote was priced
  for. Please request a new quote with receive_payment_code set ...": the quote was priced for Blinx
  without the recipient's payment code, and this recipient's code is not mapped. Re-quote with the
  recipient's `receive_payment_code` (and `receive_payment_type`, `receive_country`): the new quote
  is routed to a provider that can pay them.
- `400 INVALID_PAYOUT_DETAILS` with `details.field` (this entry first said 422; corrected
  2026-11-13): the recipient's details cannot be put in the
  form Blinx's network needs -- for mobile money, the number is not a valid MOBILE number for the
  recipient's country (a landline, a wrong country, too short); for a bank, there is no account
  number. Ask the sender to fix the beneficiary.

Also: the 2026-10-31 note that `422 VERIFICATION_REQUIRED` happens on EVERY route is no longer
true. Where verification is optional, a route Blinx carries end to end (it collects AND pays out,
with the recipient's rail mapped) can complete for an unverified sender, within the caps.

A Blinx payout may deliver a slightly different amount than quoted (Blinx's price moves between our
quote and the payout). Senders see nothing new; staff are alerted (admin entry below).

**What to change:** on `POST /transactions/quote`, send `receive_payment_code` and
`receive_payment_type` (and `receive_country`) whenever the recipient is already chosen. On
`409 ROUTE_CHANGED`, re-quote with them. Scheduled and bulk sends already do this themselves.

### 2026-11-09 -- non-breaking (admin app): payout networks, rail mappings, delivered amount

| Endpoint | What it does |
|---|---|
| `GET /admin/partners/{name}/networks?country=KE&payment_code=mpesa` | Blinx's banks and mobile-money operators in a country, live. Each row: `network_id`, `name`, `channel` (`bank` or `momo`), `country`, `mapped_codes` (our payment codes already pointing at it), `suggested` (its name resembles `payment_code`; listed first; a hint only). `422 PROVIDER_HAS_NO_NETWORKS` for TransFi. Any admin role. |
| `GET /admin/config/payout-rails?provider=blinx&country=KE` | The mappings: `{id, provider, country, payment_code, network_id, network_name, channel, active, reason, updated_by, updated_at}`. Any admin role. |
| `PUT /admin/config/payout-rails` | Create, change or switch off one mapping: `{provider, country, payment_code, network_id, active?, reason}`. `network_id` must be in the live list (`422 UNKNOWN_NETWORK`); name and channel are taken from that list. `active: false` switches it off (kept). One payment code maps to exactly one network. ADMIN, SUPER_ADMIN or FINANCE_ADMIN. |

Other additions:
- `GET /admin/transactions/{reference}` (and the list) gain `delivered_amount` (what Blinx reports
  the recipient was paid, in `receive_currency`), `delivery_discrepancy` (true when it differs from
  `receive_amount`) and `payout_network` `{provider, network_id, network_name, channel}`. Absent on
  TransFi transfers.
- Admin alert preferences gain `payout_amount_differs` (in-app and email by default): a Blinx payout
  delivered a different amount than promised. The transfer is complete; reconcile the difference.
- `POST /admin/config/routing/simulate` accepts `payout_code` (the recipient's payment code); a new
  rejection reason is `rail_not_mapped`.
- `GET /admin/partners` `routing.capabilities` for Blinx now include `payout`, `order_by_reference`,
  `payout_networks` and `delivered_amount`.

**What to change:** admin app: a "Payout networks" screen -- pick a country, list Blinx's networks,
and map each of our payment codes to one (with a reason). Show `delivered_amount` and a warning
badge for `delivery_discrepancy` on the transaction detail.

### 2026-10-31 -- NEW (admin app; user app reads it): verification is set per country

`[question 9 of 2026-10-31: "transactions without KYC where allowed, KYC per country by config"]`

**What.** Administrators now decide, per country and account type, whether a sender must be verified
(KYC for a person, KYB for a business) before sending, and which verification company does it.
**Out of the box nothing changes:** every country is "required, via transfi".

| Endpoint | What it does |
|---|---|
| `GET /admin/config/verification/policy` | The policy: `default` plus `rules[]` of `{country, account_type?, requirement: required or not_required, provider?, unverified_daily_usd?, unverified_monthly_usd?, reason?}`, and `version`. Any admin role. |
| `PUT /admin/config/verification/policy` | Replaces it. Send back the `version` you read (stale: `409 VERSION_CONFLICT`) and a `reason` (required). SUPER_ADMIN or COMPLIANCE_OFFICER. Unknown company: `422 UNKNOWN_PROVIDER`. Caps may not exceed tier 1 ($500 a day, $2,000 a month). |
| `GET /admin/config/verification/providers` | The companies a policy may name: `transfi` (built in) plus any vendor deployed later. |
| `POST /webhooks/kyc/{vendor}` | For a future verification company's own notifications. Not used today. |

`GET /kyc/status` gains three fields (non-breaking):
- `verification_required` (bool): does this person's country require verification before sending;
- `verification_provider`: the company that verifies them (`transfi` today);
- `unverified_limits` `{daily_usd, monthly_usd}`: present only where verification is NOT required.

New send-path errors, only where an admin made verification optional:
- `422 VERIFICATION_REQUIRED`: verification is optional in this country, but no payment provider on
  this route serves unverified senders. Today that is EVERY route (the only provider that can pay out,
  TransFi, needs a verified customer). Show "Verify your identity to send on this route".
  **Superseded 2026-11-09:** a route Blinx carries end to end can now serve an unverified sender.
- `422 UNVERIFIED_LIMIT_EXCEEDED` `{window, limit_usd, used_usd}`: an unverified sender went past the
  caps. Show "Verify your identity to send more".

**What to change:** admin app: a "Verification" settings screen on the two policy endpoints. User app:
if `verification_required` is false, you may let the person continue to the send screen without
verifying, and handle the two 422s above. Nothing else changes.

### 2026-10-31 -- non-breaking (all apps): Blinx, the second payment provider

> **Superseded in part.** Since 2026-11-09 Blinx also pays out, where an administrator has mapped the
> recipient's payment method ("Blinx payouts" near the top of this guide). It is switched on on the
> sandbox since 2026-11-13.

**What.** Blinx can now be switched on as a provider that COLLECTS money (it cannot pay out). Nothing
is live yet: Blinx still has to set up our account. When it is on:
- A send routed to Blinx returns a `checkout_url` on `app.sandbox.blinx.xyz` (production:
  `app.blinx.xyz`). Open it exactly like a TransFi checkout. The payer chooses mobile money or bank
  on Blinx's page.
- **Payer check:** if the person who pays on that page is not the verified sender (different or no
  name), the transfer goes `ON_HOLD` before anything is paid out, with the usual review notice.
- Simulating a Blinx payment (`POST /transactions/{reference}/simulate`) is `422
  SIMULATION_NOT_SUPPORTED`. In the Blinx sandbox, pay on the checkout page with test account
  `1111111111` (settles) or `0000000000` (fails).
- Ghana is not served by our Blinx account. GH senders are unaffected (TransFi as before).
  *(Corrected 2026-12-08: this holds only while routing sends Ghana senders to TransFi and TransFi
  is switched on. With TransFi switched off, a Ghana sender's quote is refused with
  `503 PROVIDER_UNAVAILABLE`.)*

**What to change:** nothing required. Testers: use the test accounts above.

### 2026-10-31 -- non-breaking (admin app): small admin fixes

- `PUT /admin/users/{user_id}/kyc-tier` now accepts `kyc_tier: 0` (it was refused). The `reason` is
  now stored in the change log (it was required and then thrown away).
- `POST /admin/kyc/{id}/reject` (and approve) now stores the reviewer and the reason on the
  application. `GET /admin/kyc/applications` rows gain `decided_by`, `decision_reason`,
  `decided_at`. The reason is never shown to the user.
- `GET /admin/partners` rows gain `environment` (sandbox or production) and `float`
  `{currency, available}` (live provider balance, best-effort; `float.error` on a timeout).
- Approving a queued merchant payment now refuses a customer whose verified identity is under review
  (`422 IDENTITY_REVIEW_REQUIRED`), like every other send.

### 2026-10-31 -- behaviour (all apps): a provider password problem is a 503, never a 401

`[found 2026-10-29 while TransFi was refusing our credentials]`

**Why.** When TransFi refuses OUR credentials (it has since 2026-10-12), the server answered quotes,
sends and verification starts with **401 "Invalid or missing credentials"**. An app reads a 401 as
"your login expired", so some apps logged the user out for a problem that was ours.

| Endpoint | Before | Now |
|---|---|---|
| Anything that calls the payment provider: quotes, send, payment methods, KYC start, teller and merchant sends | 401 `UNAUTHORIZED` | **503 `PROVIDER_UNAVAILABLE`**, "The payment provider is not accepting requests right now. Please try again later." |
| A provider refusal about the customer's own account (`ACCOUNT_RESTRICTED`) | 403 | **422**, same code `ACCOUNT_RESTRICTED` and message |

The server also counts these failures towards the provider's circuit breaker, so admins with the
`partner_down` alert on are told, once per outage.

**What to change:**
1. Treat `503 PROVIDER_UNAVAILABLE` as "try again later". Do not log the user out.
2. Only our own session errors mean "log in again": a 401 with error code `UNAUTHORIZED` (missing,
   expired or revoked token). No payment-provider problem uses 401 any more.
3. If you show `ACCOUNT_RESTRICTED`, match on the code, not the status. It is now 422.

### 2026-10-29 -- !! BREAKING (every app that sends): KYC tier limits are now enforced

**Who must act: mobile, web, merchant and teller apps.** `[Blinx plan P2, 2026-10-29]`

**Why.** The tier limits in `GET /admin/config/limits` were display-only. The payment provider's own
limits were the only check, and a second provider will not apply them. Syka now refuses a transfer
that would take an individual past their tier's daily or monthly limit, on every send path.

| Tier | Daily (rolling 24 hours) | Monthly (calendar month, UTC) |
|---|---|---|
| 0 | 100 USD | 300 USD |
| 1 | 500 USD | 2,000 USD |
| 2 | 3,000 USD | 15,000 USD |
| 3 | 10,000 USD | 50,000 USD |
| 4 | not enforced (custom limits are not configurable yet) | not enforced |

- **Who:** individual accounts only. Business (corporate) accounts are not limited by this table.
- **What counts:** the settlement value (USDC, treated 1:1 as USD) of every transfer started in the
  window and not cancelled, failed or reversed. **A checkout the sender opened but never paid counts
  until it is cancelled** (`POST /transactions/{reference}/cancel`). Otherwise a sender could open a
  dozen checkouts at the limit and then pay them all.

| Endpoint | Before | Now |
|---|---|---|
| `POST /transactions/send` (and invoice payment), `POST /merchant/payments`, `POST /teller/transactions/create` | no Syka limit | **422 `TIER_LIMIT_EXCEEDED`** with `details`: `period` (`daily` or `monthly`), `kyc_tier`, `limit_usd`, `used_usd`, `remaining_usd`, `amount_usd`. Nothing is written. **503 `LIMIT_CHECK_UNAVAILABLE`** (retryable) if usage could not be read. |
| `POST /transactions/scheduled`, `POST /transactions/bulk` | no Syka limit | each run or item is checked the same way. A refused run notifies the sender; a refused item is reported in the batch. |
| `GET /admin/users/{id}/financial-summary` | `limits.enforced: false`; usage counted only PROCESSING and COMPLETED | `limits.enforced: true` for an individual on tiers 0-3. `used_24h_usdc` / `used_month_usdc` are now exactly the figures the send path checks. `limits.note` explains when it is false. |

**What to change:**
1. On `TIER_LIMIT_EXCEEDED`, show the message. Offer `remaining_usd` as the most that can be sent
   now, and suggest raising the verification level (KYC tier) for more.
2. Mobile and web: a list of "awaiting payment" transfers with a Cancel button is now how a sender
   frees headroom.
3. Teller: the refusal comes before anything is written, so no drawer entry was made; do not take the
   cash. Your step-up token was used, so confirm again for a smaller amount.

### 2026-10-29 -- behaviour (every app that sends): routing, and new errors to handle

`[Blinx plan P2, 2026-10-29]`

**Why.** The backend now decides, per transfer, which payment provider carries each leg, from rules
an administrator controls. Today TransFi carries everything, so nothing changes in practice yet, but
the errors below can now occur and should be handled. (Superseded: Blinx collects since 2026-10-31 and
pays out since 2026-11-09.)

| Endpoint | Change |
|---|---|
| `POST /transactions/quote` (and `POST /merchant/payments/quote`) | **non-breaking:** new optional `receive_country` (ISO alpha-2). Send it whenever you know the recipient's country, and always for a currency several countries share (XOF, XAF, EUR, USD). Without it only currency-level rules apply. New refusals: **503 `PROVIDER_UNAVAILABLE`** (no provider can carry this route right now; retry later), **422 `UNSUPPORTED_CORRIDOR`**, **422 `CORRIDOR_BLOCKED`** (an administrator blocked it). |
| `POST /transactions/send`, `POST /merchant/payments`, `POST /teller/transactions/create` | **409 `ROUTE_CHANGED`**: the route the quote was priced on can no longer be used (a provider was taken out of service), or the recipient is in another country and that country's rules do not allow it. **Request a new quote** (with `receive_country`) and show the new price; nothing was created. Also **422 `CORRIDOR_BLOCKED`**: a block added after the quote also refuses quotes already issued. |
| same | **503 `PAYOUT_FLOAT_LOW`**: when the payout comes out of a provider's float (always at the counter; on the app only when one provider collects and another pays out), and that float cannot cover it. Retry later. Teller: do not take the cash. Also returned by `POST /teller/quote`, so the teller learns before any cash changes hands. |
| `POST /transactions/send`, `POST /merchant/payments` | **400 `INVALID_QUOTE`** for a quote made at a counter. `POST /teller/transactions/create` returns it for a quote made in an app. A counter quote has no collection leg, and an app quote priced one the counter never makes. |
| `POST /transactions/scheduled`, `POST /transactions/bulk` | **non-breaking:** a run or item whose route changed between its quote and its send is quoted once more automatically. |
| `checkout_url` | unchanged today. Once a second provider is live, it may point at that provider's domain: allow it in web views and poll `GET /transactions/{reference}` after checkout. This will get its own entry (it did: 2026-10-31). |

Provider names never appear in app-facing responses; the admin app sees them (next entry).

### 2026-10-29 -- NEW (admin app): routing controls, provider status, a partner-down alert

`[Blinx plan P2, 2026-10-29]`

**Routing configuration** (read: all five admin roles; write: ADMIN and SUPER_ADMIN):

| Endpoint | What it does |
|---|---|
| `GET` / `PUT /admin/config/routing/policy` | `split_mode` (`when_needed`, the default, keeps one provider end to end when one can serve both legs; `never` refuses rather than split; `by_rules` takes each leg on its own) and, per provider, `priority` (the default order; higher first) and the declared `collect_countries` / `payout_countries`. Send the `version` you read: an older one is **409 `POLICY_CONFLICT`**. Saving never changes an availability switch. |
| `GET` / `POST /admin/config/routing/rules`, `PUT` / `DELETE /admin/config/routing/rules/{id}` | Rules: `name`, `kind` (`rule`, or `override` = the global switch, **SUPER_ADMIN only**, else 403 `OVERRIDE_REQUIRES_SUPER_ADMIN`), `leg` (`collect` / `payout` / `both`), `match` (`channel`, `user_type`, `send_country`, `send_currency`, `receive_country`, `receive_currency`, `send_rail`, `payout_rail`; empty matches anything), `providers` (order of preference), `pinned` (those providers only), `blocked` (refuse), `priority`, `canary` (`user_ids`, `percent`), `active`, `valid_until`, `reason` (required). Precedence: a block, then the most specific override, then the most specific rule, then the default order. Errors: 422 `UNKNOWN_PROVIDER`, 409 `RULE_CONFLICT` (same match and priority as another active rule), 404 `RULE_NOT_FOUND`. A rule applies to the next quote; a **block** also refuses quotes already issued. |
| `POST /admin/config/routing/simulate` | Where would this transfer go, and why: every candidate with the reason it was or was not chosen, even when the transfer would be refused (`refused: true`, `error`). |
| `PUT /admin/partners/{name}/availability` | The kill switch: `state` `down` / `maintenance` (out of service for NEW transfers only; transfers already at the provider keep being tracked), `up` (in service whatever its health), `auto` (follow health); `reason` required; optional `until`. Unknown name: 404 `PARTNER_NOT_FOUND`. |

**Provider status:**

| Endpoint | Before | Now |
|---|---|---|
| `GET /admin/partners` | `name`, `corridors` | **non-breaking:** a `routing` block per provider: `capabilities`, `can_collect`, `can_payout`, `priority`, `availability` (as it applies now), the declared countries, `breaker` (`collect` / `payout`: `closed` or `open`). Absent if the routing configuration could not be read. |
| `GET /admin/partners/{name}/balance` | -- | **NEW.** The float a provider's payouts draw on, per currency (`?currency=USDC`). 422 `CAPABILITY_UNSUPPORTED` if the provider does not report one. `GET /admin/transfi/balance` stays as an alias. |
| `GET /admin/transactions` | -- | **non-breaking:** `?provider=transfi` (either leg; transfers from before providers were recorded count as transfi), and `payin_provider` / `payout_provider` on each row (no `payin_provider` on a teller send). |
| `GET /health` | `provider` | **non-breaking:** also `providers[]` (`name`, `status`, `checked_at`), one per registered provider. `provider` is unchanged. |

**Alerts.** When a provider stops answering (3 failures in 5 minutes on a leg), its circuit breaker
opens for 2 minutes and new transfers are routed elsewhere where the rules allow it. Admins who have
the **`partner_down`** alert on (it is on by default) get an in-app notification and an email. They
get one per outage for each provider and leg: the next only after the provider has answered again,
or after 24 hours. This is the first alert type that is actually sent; the others are still stored
only.

**Deprecated, never read by routing:**
- `/admin/config/corridors`: marked deprecated in Swagger; use routing rules.
- The financial rows of `/admin/config/partner-matrix`.
- `/admin/config/financial-partners`, which is descriptive only.

All of these keep working, so existing screens are unaffected. Stale rows can never start moving
money.

**What to change:** build the routing screens on the endpoints above, and show the `routing` block on
the partner list. The policy editor must send back the `version` it read.

### 2026-10-24 -- !! BREAKING (admin app) + status changes every app should handle

`[backend hardening before a second provider, 2026-10-24]`

**Why.** Before a second payment provider goes live, the backend now refuses to move a transfer's
state backwards, and no longer loses a payment made after the sender cancelled.

**1. BREAKING (admin app): corridor writes need ADMIN or SUPER_ADMIN.**

| Endpoint | Before | Now |
|---|---|---|
| `POST /admin/config/corridors`, `PUT` and `DELETE /admin/config/corridors/{id}` | any admin role, support agents included | **ADMIN or SUPER_ADMIN only.** COMPLIANCE_OFFICER, FINANCE_ADMIN and SUPPORT_AGENT get **403**. `GET` is unchanged. |

**What to change:** hide the corridor edit and delete controls for those three roles.

**2. Every app: a CANCELLED or FAILED transfer can now become ON_HOLD.**

| Situation | Before | Now |
|---|---|---|
| The sender cancelled, but then paid the checkout anyway (it was still live at the provider) | the payment was paid out, or never noticed | the transfer moves to **ON_HOLD** and nothing is paid out. Notification title: "Payment received after this transfer was closed". An admin releases it (it pays out) or arranges a refund. |
| The recipient was paid on a transfer marked FAILED | the transfer could flip to COMPLETED | **ON_HOLD**, for an admin to reconcile |
| A late or repeated settlement on a REVERSED transfer | could flip it back to COMPLETED and re-send "Transfer completed" | stays **REVERSED** |
| A payout failure reported after the payin had settled | the transfer could become FAILED ("could not be completed") while its payout was in flight | ignored; the transfer keeps moving |

**What to change:** do not treat CANCELLED or FAILED as final in a cached view. Refresh the transfer
when a notification arrives, and show ON_HOLD as "payment received, under review".

**3. Non-breaking: a provider outage no longer uses up a scheduled transfer.** A run that hits a
temporary provider problem is retried hourly, up to 6 times. Only then is the sender sent
"Scheduled transfer needs attention".

**4. Non-breaking: provider credential problems no longer put transfers under review.** When the
payment provider rejects our credentials, nothing was created there:
- a payout waiting for it is retried automatically, and the sender is not told "under review";
- at the counter, the teller send fails at once, so the cash can go back, as before.

### 2026-10-24 -- non-breaking (no app action): groundwork for a second payment provider

`[owner, 2026-10-24: Blinx to become the default provider, TransFi kept]`

**Why.** Syka is adding a second money-movement provider, Blinx, beside TransFi. This first step makes
the backend provider-neutral and changes nothing a frontend calls:
- every transfer and leg now records which provider carries it;
- webhooks are routed and de-duplicated per provider;
- order statuses are translated by the provider that issued them.

| Endpoint | Before | Now |
|---|---|---|
| `POST /admin/transfi/prefund` response | prefund record | **non-breaking:** also `provider` (`"transfi"`) |
| `GET /admin/partners/health`, `POST /admin/partners/{name}/test` | `status` up / degraded / down | **non-breaking:** may also be `unknown` for a provider that has no health probe (none today) |
| `POST /api/v1/webhooks/transfi` | provider-only endpoint | unchanged path and signature. Bodies over 1 MB are now refused with 400. |

**What to change:** nothing. Routing, the admin provider controls and the new error codes landed on
2026-10-29 (the three entries above).

### 2026-10-12 -- ACTION (all apps): production is a separate server; the sandbox stays where it is

**Who must act: every app, before any build points at production.** `[ops, 2026-10-12]`

> **Superseded in part (2026-11-13).** Production never started on `:9001`. It will start at
> `https://api.35-174-111-204.sslip.io/api/v1`, announced in its own entry. The sandbox also has an
> HTTPS address now: see the 2026-11-13 entry. The rest of this entry (two servers, `dev_otp` never in
> production, separate accounts) still holds.

**Why.** Production was switched on by reconfiguring the one server, which took the sandbox away from
everyone testing on it and pointed production at the sandbox's data. Now both run side by side and
never share data.

| | Before | Now |
|---|---|---|
| Sandbox | `:9000` (sometimes switched to production) | **`:9000`, unchanged** -- same data, `dev_otp`, Swagger, simulation |
| Production | the same `:9000`, reconfigured | **`http://35.174.111.204:9001/api/v1`** -- new, empty databases |
| `GET /health` | `status`, `mongodb`, `redis` | **non-breaking:** also `environment`, `provider_env`, `version`, `started_at`, `provider{name,status,checked_at}` |

**What to change:**
1. Make the base URL a build setting with two values (sandbox, production), not a constant.
2. A production build must never read `dev_otp`: the field is absent there, and the code arrives by
   SMS or email only.
3. Hide sandbox-only controls (the "simulate" button) when `/health` says `"environment": "production"`.
4. Logins do not cross over: the servers sign tokens with different keys and hold different users, so
   a sandbox token is a 401 on production. Accounts must be created on production itself.
5. Production is plain HTTP on a port for now. It moves to HTTPS on a domain before launch -- another
   base-URL change, which will be announced here.

### 2026-10-08 -- !! BREAKING (mobile + web): setting a PIN no longer overwrites one

**Who must act: every app with a PIN screen.** `[frontend, 2026-10-08]`

**Why.** `POST /auth/pin/set` replaced an existing PIN without asking for the old one, so anyone holding
an unlocked session could change the owner's PIN. The log shows the app using it as "change PIN".

| Endpoint | Before | Now |
|---|---|---|
| `POST /auth/pin/set` `{pin}` | Always 200, overwrote any PIN | **First PIN only.** An account that has one gets **409 `PIN_ALREADY_SET`** |
| `PUT /auth/pin/change` `{current_pin, new_pin}` | Wrong PIN = **401** | Wrong PIN = **403 `WRONG_PIN`** with `details.attempts_remaining` (a 401 made clients log the user out for a typo) |
| `POST /auth/pin/reset` `{password, new_pin}` | -- | **NEW.** Forgotten or locked PIN. Wrong password = 403 `WRONG_PASSWORD` |
| `POST /auth/login/pin` | Unlimited guesses | Wrong PIN = 401 `WRONG_PIN` + `details.attempts_remaining` |

**Five consecutive wrong PINs** (login and change count together) lock the PIN: **403 `PIN_LOCKED`** on
both endpoints until the user signs in with their password and calls `POST /auth/pin/reset`. Wrong PINs
from an untrusted device are not counted, so a stranger cannot lock someone else's PIN. Change and
reset are limited to 3 attempts per 10 minutes each.

**What to change:** read `pin_set` (and `pin_locked`) from `GET /users/me`. `pin_set: false` -> "Set
PIN" (`/pin/set`). `pin_set: true` -> "Change PIN" (`/pin/change`, ask for the current PIN) plus a
"Forgot PIN?" link (`/pin/reset`, ask for the password). `pin_locked: true` -> skip the PIN pad and go
straight to reset.

### 2026-10-08 -- !! BREAKING (admin app): onboarding refuses a manager email or phone that already has an account

`[frontend, 2026-10-05: "merchant onboarding on superadmin side does not return a password"]`

**Why.** `POST /admin/merchants/applications/{id}/onboard` created the merchant and THEN tried to
create the manager login. When the email or phone already belonged to a Syka account (one login per
email and per phone), the login failed, the call still answered success, and the only trace was a
"NOTE:" at the end of `message`. That is what happened twice on 2026-10-04 -- two merchants went live
with nobody able to sign in.

**Now the manager's email and phone are checked BEFORE anything is written:**
- **409 `MANAGER_LOGIN_CONFLICT`**, `details.field` = `manager_email` or `manager_phone` -- that value
  already has an account. Nothing was created. Onboard again passing a different `manager_email` /
  `manager_phone` (a manager who is also a Syka customer needs a different pair here).
- **400 `INVALID_PHONE`** (`details.field: manager_phone`) and **400 `MANAGER_EMAIL_REQUIRED`**.

**The response gains `manager_login`** (always present):
`{ created, user_id, email, temp_password, reason_code, reason, next_step }`. Read
`manager_login.created`; never assume a password was issued. `created: false` after the partner was
created (a race or an outage -- rare now) comes with `next_step`. The old top-level `temp_password`,
`manager_user_id` and `manager_email` still work.

**To rescue the two merchants from 2026-10-04:** `POST /admin/merchants/{id}/staff` with
`"manager": true` and an email and phone no account uses. That now also records them as the
merchant's manager (`manager_user_id`), as onboarding would have.

### 2026-10-08 -- behaviour (all apps): backup codes -- a clearer error, a remaining count, their own rate limit

`[frontend, 2026-10-08: "do backup codes have lifetimes or a number of times they can be used?"]`

**How backup codes work** (unchanged, now written down):
- **8 per set. Each works ONCE. They never expire.**
- The **whole set is replaced** -- every earlier code stops working -- when 2FA is set up again
  (`/2fa/totp/confirm`, `/2fa/sms/confirm`) or regenerated (`/2fa/backup-codes/regenerate`), and
  deleted when 2FA is disabled. Codes saved from an earlier setup are dead.

**What changed:**
- A backup code that is not in the current set is **401 `INVALID_BACKUP_CODE`** (was the generic
  `INVALID_2FA_CODE` "2FA code is incorrect or expired" -- the word "expired" was TOTP wording and
  made it look like codes expire). TOTP and SMS keep `INVALID_2FA_CODE`.
- Codes are matched ignoring case, spaces and hyphens (`af884-71c6d` works).
- **`GET /users/me` gains `two_fa_method` and `backup_codes_remaining`.** Show "N backup codes left"
  and prompt a regenerate when it runs low.
- Using one code twice at the same moment can no longer log in twice (it is now consumed atomically).
- **`POST /auth/login/2fa` has its own rate-limit bucket** (5 per 15 minutes per IP). It used to share
  the login bucket, so on 2026-10-04 a mistyped password plus a PIN attempt used up the 2FA tries
  (429 on the third code).

**The account that reported "all of them fail" (2026-10-08):** it has **2 unused codes** left. The
codes tried had already been used. Sign in with the authenticator app (or one of the 2 remaining
codes) and regenerate a fresh set. If someone has neither, see the next entry.

### 2026-10-08 -- NEW (admin app): reset a user's two-factor authentication

**`POST /admin/users/{user_id}/2fa/reset`** `{ "reason": "..." }` (10-500 characters). ADMIN and
SUPER_ADMIN. The recovery path for a user who has lost their authenticator AND every backup code --
until now there was none.

It turns 2FA off (clears the method, secret and all backup codes), signs the user out everywhere,
emails them, and writes the reason to the immutable change log. The user then signs in with their
password and sets 2FA up again. Refusals: your own account (403 `SAME_ACTOR`); an ADMIN or SUPER_ADMIN
target unless you are SUPER_ADMIN (403); 2FA not enabled (409 `2FA_NOT_ENABLED`). **Verify the
person's identity out of band first** -- it leaves the account protected by the password alone until
they re-enrol.

### 2026-10-08 -- behaviour (all apps): compliance hold reasons are hidden outside the admin app; screening is now visible

`[frontend, 2026-10-02: "Every payment goes through compliance screening before approved!"]`

**1. `failure_reason` no longer names the rule that held a transfer** -- in the mobile, web, merchant
and teller apps. While OUR compliance review holds a transfer it reads **"This transfer is being
reviewed and will be processed once the review is complete."**; after release it is empty. Telling a
customer (or a merchant or teller who would pass it on) "watchlist match" or "threshold exceeded" is
tipping off. **Admin views are unchanged** and keep the real reason (`GET /admin/transactions`,
`/admin/transactions/{reference}`). A provider's reason (e.g. a refused payout) is still shown as-is.

**2. NEW field `compliance_screening`** on transaction responses:
`{ "status": "passed" | "under_review" | "cleared", "at": "..." }`. Absent on transfers created before
this change. Admin views also carry `compliance_screening_record` (raw; may say `unavailable` when our
rules could not run and the provider's screening alone applied).

**3. The tracking timeline gains real screening lines:** `screening_passed` "Compliance screening
passed", `screening_held` "Held for compliance review", `screening_cleared` "Cleared by compliance
review". While a transfer is held by screening the separate `ON_HOLD` line is not repeated.

**4. (admin app) Monitoring rules' `amount_threshold` is now in USD**, compared with the transfer's
USDC value. It used to be compared with the SEND amount in the sender's own currency, so "10000"
tripped at 10,000 GHS, 10,000 NGN and $10,000 alike. No rules are configured today, so nothing
existing changes meaning.

See "Does every payment go through compliance screening?" near the top of this guide.

### 2026-10-08 -- NEW (all apps): payment references and invoice attachments on transfers

`[frontend, 2026-10-05: "attach a copy of the invoice and/or the invoice id to the transaction receipt"]`

**1. `payment_reference`** -- the sender's own reference (an invoice or PO number). Optional, at most
140 characters, no line breaks (400 `INVALID_PAYMENT_REFERENCE`). Accepted on:
`POST /transactions/send`, `POST /merchant/payments`, `POST /transactions/scheduled` (copied onto
every run), and each `items[]` line of `POST /transactions/bulk`. **The bulk spreadsheet's
"Description" column now becomes each row's reference** -- it was parsed and then silently dropped.

It is shown on the transfer (`payment_reference`), on `GET .../receipt` and its PDF, and in the
**recipient's email** ("Reference from the sender"). Not in the recipient's SMS: sender-written text
inside our "you've received money" SMS would be an easy phishing line.

**2. Paying a shared invoice** now sets `payment_reference` to the invoice number and adds
`invoice_number` to the transfer and its receipt -- both sides see the same number.

**3. Attach the invoice itself:**

| Endpoint | Who |
|---|---|
| `POST /transactions/{reference}/documents` | the sender |
| `GET /transactions/{reference}/documents` | the sender (or the teller who processed it) |
| `POST /merchant/payments/{reference}/documents` | the merchant's staff |
| `GET /merchant/payments/{reference}/documents` | the merchant's staff |
| `GET /admin/transactions/{reference}/documents` | any admin role |

Upload is `multipart/form-data`: `file` (PDF, JPEG, PNG, WebP, Word, Excel; at most 10 MB), `doc_type`
(**required**: `invoice` | `purchase_order` | `contract` | `proof_of_payment` | `other` -- unknown is
400 `INVALID_DOCUMENT_TYPE`), optional `name`. At most 5 per transfer (422 `TOO_MANY_DOCUMENTS`). Any
status, including after completion. Each document comes back with a signed `url` valid 15 minutes
(list again for a fresh one) and `uploaded_via` (`sender` | `merchant`); a merchant's upload is visible
to the customer on their own transfer. The receipt lists the names under `attachments`. 503 when
storage is not configured. Merchant app: 49 -> 51 routes.

### 2026-10-08 -- non-breaking (merchant app): `GET /merchant/payments/{reference}` is now the full payment record

`[frontend, 2026-10-05: "return full payment record as on the teller app"]`

It returned only `reference`, `type`, `status` and `events`. Those four are unchanged; the response
now also carries everything on a customer's own transfer view -- amounts, `fee`, `total_cost`, `rate`,
`recipient` (masked account, institution, country, payout method), `purpose_code`/`category`, how the
customer paid, `payment_reference`/`invoice_number`, `failure_reason`, `compliance_screening`,
`recipient_notification` -- plus `settle_amount`/`settle_currency` (the USD value), `customer`
(`id`, `name`, `account_type`), `branch_id`, `merchant_staff_id`, `compliance_held`,
`approval_status` and `updated_at`.

**Deliberately NOT the teller's view:** the teller app gets provider order ids, which never go to a
channel partner. Nothing a payment screen needs is missing.

### 2026-10-08 -- CHANGED: an unsupported currency is a 422, not a 400

`GET /config/payment-methods?direction=deposit&currency=INR` returned **400 `INVALID_REQUEST`**
"Invalid or missing field(s): currency." -- which reads as a malformed request. The provider simply
does not offer INR collection. It is now **422 `UNSUPPORTED_CURRENCY`** with `details.currency` and
`details.direction`, the same answer GBP payouts already got. Not enabled today, from the logs and a
live check: **KES and ZAR deposit, GBP and INR withdraw, INR deposit.** Offer only what this endpoint
returns.

### 2026-10-08 -- non-breaking: rate alerts take a title and note; notifications filter by type

`[frontend, Treasury page custom alerts]`

- `POST /rate-alerts` accepts optional `title` (max 60) and `note` (max 280); both come back on
  `GET /rate-alerts`. The title becomes the notification's title when the alert fires.
- A fired alert is now notification type **`rate_alert`** (was `system`). Alerts fired before today
  stay `system`.
- **`GET /notifications?type=`** -- `transaction` | `kyc` | `security` | `system` | `rate_alert`. An
  unknown type is 400 `INVALID_TYPE`, never an unfiltered list.
- Trigger fields for the RATE category: `send_currency`, `receive_currency`, `target_rate`,
  `direction` (`above` | `below`). Balance and yield categories cannot be offered -- see "The Treasury
  page" near the top of this guide.
- A corridor the provider cannot price is now retried with a growing backoff (5 minutes doubling to 6
  hours). A GHS -> INR alert exists today and **can never fire**: INR payouts are not enabled for us.

### 2026-10-08 -- ACTION (web app): one token refresh at a time, or the session is revoked

**The web app logged one user out three times** (2026-10-03 16:15, 10-04 20:36, 10-08 16:00). Same
shape each time: one part of the app refreshed, then 15-30 seconds later another part -- still holding
the OLD refresh token -- refreshed with it. Reusing a rotated refresh token outside the 10-second grace
window is how token theft looks, so the whole session family was revoked. The 10-08 one forced the
re-login where the backup codes then failed.

**What to change:** one refresh at a time for the whole app (a single shared promise / lock, across
tabs and across your Node server and the browser if both hold tokens); store the NEW refresh token
before any other request uses it; on `409 REFRESH_TOKEN_RACE` re-read the stored token and retry with
it. Never refresh with a token older than the latest rotation.

### 2026-10-07 -- BREAKING (teller app): a payout whose outcome is unknown is PENDING, not FAILED

**Who must act: the teller app (breaking), the admin app (new endpoint, new errors). Mobile, web and
merchant apps: two new error codes worth handling, nothing breaking.**

**Why.** A payout can be created at the provider even when the call to create it times out. On
2026-09-21 that happened to TX-211D50644B8F4298A3: the provider paid the recipient while our side
recorded nothing. Every create path treated "no answer" as "refused". On the teller path that was
dangerous: a FAILED send frees its `Idempotency-Key`, so a retry minted a new transfer and could pay the
recipient twice.

**1. `POST /teller/transactions/create` (BREAKING behaviour).**

| Provider's answer | Before | Now |
|---|---|---|
| Created the payout | 201, `PROCESSING` | 201, `PROCESSING` (unchanged) |
| Refused it | error, transfer `FAILED` | error, transfer `FAILED` (unchanged) -- hand the cash back |
| No answer / timeout / "already exists" | error, transfer `FAILED` | **201, status `PENDING`** -- the payout is being confirmed |

What the teller app must do:
- **`PENDING` means "confirming -- do NOT return the cash".** Show it that way. The backend finds the
  provider's order automatically, usually within ten minutes, and the transfer moves to `PROCESSING`
  then `COMPLETED`. Poll `GET /transactions/{reference}`.
- **On a network error or timeout, retry with the SAME `Idempotency-Key` before handing any cash back.**
  The server may finish the send after your request gave up (a create can take up to 45s; the
  connection closes at 30s). The retry replays the real outcome. Only a response that says the
  transfer `FAILED` means the cash goes back.
- Never mint a new key to "try again" for the same customer and the same cash.

**2. NEW (non-breaking): `POST /admin/transactions/{reference}/adopt-payout`** -- SUPER_ADMIN,
FINANCE_ADMIN. Body `{ "provider_order_id": "OR-..." }`. Attaches a payout order an operator has found
at the provider to a transfer whose payout could not be matched automatically. It is checked, not
trusted: the order must be an unclaimed payout of the same sender in the transfer's currency, otherwise
`422 ADOPTION_REFUSED` with `details.eligible_orders` listing the ones that qualify.
`409 PAYOUT_BUSY` means the background resolver is working on it right now -- retry in a few minutes.

**3. `POST /admin/transactions/{reference}/release` -- new answers, no request change.** For a transfer
whose payout leg exists, release now LOOKS FOR the provider's order before re-sending, and attaches it
if it finds exactly one. New errors:
- `409 PAYOUT_AMBIGUOUS` -- several candidate orders; the message names them. Use `adopt-payout`.
- `503 PAYOUT_LOOKUP_FAILED` -- the provider could not be asked. Nothing was sent; try again shortly.

A released, compliance-held teller send now actually pays out (it used to sit at `PENDING` forever).

**4. `GET /admin/transactions/{reference}` -- new field `payout_create_state` (non-breaking).**
`pending | unknown | created | refused`. `unknown` = the provider's answer never arrived and the
backend is confirming it; do not release or re-send by hand. Detail view only.

**5. `POST /transactions/{reference}/cancel` refuses once a payout exists** (`422 CANNOT_CANCEL`). A
transfer whose payout is being confirmed must not be cancelled.

**6. `POST /transactions/{reference}/simulate` (sandbox) -- new `422 PAYOUT_OUTCOME_UNKNOWN`.** The payout
was requested but the provider's answer never arrived; it is confirmed automatically, usually within ten
minutes. Do not release or retry; poll the transfer.

**7. New retryable error on quotes and sends: `503 PRICING_TIMEOUT`** (non-breaking). Pricing ran out of
time. Show "Pricing took too long -- try again" and let the user retry. Before, a slow quote could come
back with a platform fee of 0 instead of failing.

**8. `Idempotency-Key` is now scoped per user and endpoint** (non-breaking). Two users -- or one user on
two different endpoints -- sending the same key no longer collide. Nothing to change: keep one fresh
UUID per send attempt, reused only to retry that same attempt. Replays cached before this deploy stop
replaying from the cache; the durable duplicate check on sends is unchanged.

**9. `GET /exchange-rates?base=&quotes=` (rate board)** (non-breaking): a pair that failed may be served
its error from a short cache -- 10 minutes for "corridor not enabled", 60 seconds for a provider error.
The board loads faster; a failing pair stays failed for that long.

### 2026-10-01 -- NEW: merchant self-registration and onboarding `[merchant endpoints, 14 Sept]`

**15 new endpoints, all additive. Nothing existing changes.**

This is the whole of `merchant-endpoints-needed-14sept.pdf`. You were right that none of it
existed: the admin application pipeline was there, but every route into it needed an admin token,
and documents could only be attached to a partner that did not exist until onboarding.

**Public, on the website -- NO authentication.** `/api/v1/merchant-applications/*`

| Route | What it does |
|---|---|
| `GET /merchant-applications/requirements` | The form's reference data: required documents, business types, target-audience types |
| `POST /merchant-applications` | Step 1. Returns `tracking_token` + `status_url_path` |
| `GET /merchant-applications/{token}` | Steps 2-3 and the status page |
| `PUT /merchant-applications/{token}` | Amend a draft (the Back button) |
| `POST /merchant-applications/{token}/documents` | Step 2, multipart |
| `POST /merchant-applications/{token}/submit` | Step 3 |
| `POST /merchant-applications/recover` | Email a 6-digit code |
| `POST /merchant-applications/recover/verify` | Exchange it for the tracking token |

**Five things to build against:**

1. **There is no password and no account.** The UI has no password field, and we did not invent
   one. An unguessable `tracking_token` addresses the application instead. Keep it; it is also
   emailed. If it is lost, `recover` -> `recover/verify` gets it back by proving control of the
   mailbox.
2. **Step 1 creates a DRAFT, not a submission.** A draft is invisible to administrators, so an
   abandoned form never reaches the review queue. `POST .../submit` is what files it.
3. **Render the form from `/requirements`, do not hardcode it.** The same document list decides
   whether an application may be submitted, so a hardcoded copy goes out of step with the rule the
   first time compliance asks for another document. `code` is what you send as `document_type`.
4. **Check `can_submit` before enabling the button.** Submitting with a document missing returns
   `422 MISSING_DOCUMENTS` and `details.missing_documents` names each one.
5. **`recover` ALWAYS returns 202 with the same body**, whether or not an application exists for
   that address. That is deliberate -- otherwise the endpoint tells anybody who asks which
   businesses have applied.

Re-uploading the same `document_type` REPLACES the previous file, which is how a blurred photo is
corrected. `409 APPLICATION_EXISTS` means an application for that email is already in progress; a
rejected one does not block a new attempt. Uploaded documents are listed back by name and type with
**no download links** -- holding the status token must not become a way to read identity documents.

**Merchant app -- 6 new endpoints under `/api/v1/merchant/*`** (43 -> 49 routes)

| Route | Notes |
|---|---|
| `GET /merchant/onboarding` | Setup checklist with `completed` per step |
| `GET /merchant/profile` | The merchant's own organisation record |
| `GET /merchant/settings/controls` | Approval thresholds in force + the range they may be set in |
| `PUT /merchant/settings/controls` | **Manager-only** |
| `GET /merchant/roles` | The two roles and what each may do |
| `POST /merchant/staff` | **Manager-only.** Invite a team member |

- **`PUT /merchant/settings/controls` is the first thing that has ever written these.** Until now
  every merchant ran on platform defaults with no way to change them, which is what "approval
  authority config" means. `approval_threshold` is the amount above which a payment waits for a
  manager; `security_check_threshold` the amount above which the sender re-enters their password;
  `block_threshold` refuses outright and has no default. Amounts are decimal STRINGS in USDC.
  The block threshold must be HIGHER than the approval threshold (`422 INVALID_CONTROLS`), or every
  payment that would have queued is refused before a manager can see it. The ranges are in `limits`
  on the GET; above a maximum is `422 CONTROL_ABOVE_PLATFORM_MAXIMUM`.
- **`configured: false`** means nobody has ever set them and the values shown are our defaults, not
  somebody's choice. The onboarding checklist's `approval_controls` step keys off exactly this.
- **On `GET /merchant/onboarding`, read `can_transact`, not just `completed`.** A merchant can
  finish every step and still be unable to send payments if Syka has not activated the
  organisation; `note` says so when that is the case. `completed` counts the REQUIRED steps,
  `percent` counts them all, so a single-location merchant with no branches is not stuck below 100%.
- **`POST /merchant/staff` returns the temporary password ONCE** and also emails it. The employer
  comes from your session, never the request.

**Admin:** `GET /admin/merchants/applications/{id}/documents` returns an applicant's uploads with
15-minute presigned links -- without it a self-registered application cannot be reviewed at all.
And **`POST /admin/merchants/applications/{id}/onboard` now honours the tier and commission set at
approval.** It previously dropped both and every onboarded merchant started on the default
commission whatever the approver had agreed; you can still override either on the onboard call.

**`422 INVALID_STATE_TRANSITION` now names the next step.** A freshly submitted application cannot
be approved directly -- a background check has to be recorded first -- and the refusal now carries
`details.allowed_next` and `details.next_steps`, each with the endpoint to call.

---

### 2026-10-01 -- NEW: paying a shared invoice `[frontend, 2026-10-01]`

**2 new endpoints, additive.** You reported that a recipient opening a share link cannot check out.
**That was correct and it was our gap**: this guide already said invoices paid through Syka carry a
`payment_ref`, and nothing could produce one. The settle function existed with no caller.

| Route | What it does |
|---|---|
| `POST /invoices/shared/{token}/quote` | Prices the payment for the signed-in payer |
| `POST /invoices/shared/{token}/pay` | Sends it. Needs `Idempotency-Key` and `quote_id` |

**The issuer now says how they want to be paid.** `POST /invoices` and `PUT /invoices/{id}` take an
optional `payout_rail`:

```jsonc
"payout_rail": {
  "payout_country": "GH",
  "payment_code":   "mtn",            // from GET /config/payment-methods?direction=withdraw&currency=GHS
  "payment_type":   "local_wallet",
  "payout_details": { "phone": "0545707532", "phoneCode": "+233" }
}
```

It is validated at save, exactly like a beneficiary, so a badly formatted number is a correction the
issuer makes now rather than an error a stranger hits later. Stored encrypted.

**Five things to build against:**

1. **Still no anonymous checkout.** The payer must be a signed-in Syka user. Every payin our
   provider collects carries a registered, verified account; a link a stranger can pay does not
   exist and cannot be built on what we have.
2. **The money does NOT land in a Syka balance.** It is an ordinary transfer to the issuer's mobile
   money or bank account. Syka holds no customer funds and every wallet reads zero -- see "Why there
   is no wallet-to-wallet conversion" above.
3. **`GET /invoices/shared/{token}` now carries `payable`, `not_payable_reason` and
   `payment_label`.** Gate the Pay button on `payable`. `payment_label` ("mtn (local_wallet), GH")
   names the rail WITHOUT the account number -- holding the link must not expose the issuer's bank
   details, so you click pay and the server builds the transfer.
4. **The first payer claims it.** A second person on the same link gets `409
   INVOICE_ALREADY_CLAIMED`, so one bill cannot be paid twice. A payment that fails before reaching
   the provider releases the claim, so a genuine retry is never blocked.
5. **The invoice reads `paid` only when the transfer COMPLETES**, not when it starts -- an abandoned
   checkout is not a payment. It then carries `payment_ref`; one recorded with `mark-paid` still
   does not, which is what distinguishes a payment we can verify from the issuer's word.

The quote is priced RECEIVE-anchored, so the issuer gets exactly the invoice amount and the payer
pays that plus the fee. `quantity` defaults to `min_qty`. `422 INVOICE_NOT_PAYABLE` means the issuer
never nominated a rail -- pay them directly and ask them to use `mark-paid`.

---

### 2026-10-01 -- CHANGED: "Currency Not Configured" is now a 422, not a 503 `[from the logs]`

`GET /config/payment-methods` for a currency we do not have enabled returned
**503 "Payment provider is unreachable. Please try again."** On 2026-09-29 somebody asked for GBP
withdrawals **seven times in twenty-three seconds**, which is exactly what that message invites.

The provider was reachable the whole time. Its answer -- GBP payout is not enabled on our merchant
account -- is final until somebody enables it, and no amount of retrying changes it.

**Now `422 UNSUPPORTED_CURRENCY`,** with `details.currency` and `details.direction`, and a message
that does not promise a retry. Treat it as "this corridor is not available", the same as
`UNSUPPORTED_CORRIDOR`. **Action:** stop retrying on it, and show a corridor-unavailable state.

---

### 2026-10-01 -- FIXED: the recipient's SMS was never deliverable `[frontend, 2026-10-01]`

You reported that the account you send money to never sees the transaction. **Most of that is by
design** (see "Why a recipient does not see your transfer" above) -- but the one thing that *should*
have reached them was broken.

The payout details hold the recipient's number in the shape the PROVIDER wants: the national number
with the country code in a separate field (`"545707532"` + `"+233"`). We handed that bare national
number to the SMS gateway, which only accepts E.164. **No recipient SMS could ever have been
delivered.** It went unnoticed because SMS is unconfigured in production, so the call never left the
box.

`GET /transactions/{reference}` now carries **`recipient_notification`**:

```jsonc
"recipient_notification": {
  "status":   "sent",              // sent | skipped | failed
  "channels": ["sms", "email"],
  "reason":   "",                  // e.g. "no contact on file for this recipient"
  "at":       "2026-10-01T..."
}
```

`skipped` with "no contact on file" is normal for a payout rail that carries no phone or email, and
is not a failure of the transfer. Use it to tell the sender whether the recipient was told.
**Note:** SMS credentials are still unset in production, so nothing is actually delivered yet -- the
field will read `skipped`. That is an ops action, not a code one.

---

### 2026-09-27 -- !! BREAKING (all apps): names are checked against the provider's rule

**Endpoints:** `POST /auth/register/personal-info`, `PUT /users/me/profile`,
`PUT /admin/users/{user_id}`, `POST /teller/customers`, `PUT /teller/customers/{id}`,
`POST /merchant/customers`, `PUT /merchant/customers/{id}` (the `first_name` / `last_name`
fields), and `POST /kyc/tier1/initiate` (plus teller/merchant customer KYC initiate).

**Why.** You reported `POST /kyc/tier1/initiate` returning `400 INVALID_REQUEST "Invalid request
parameters."` (request `09245b57-...`, and five more attempts that morning). It was the payment
provider refusing to register the user: **"Last name cannot contain numeric or special
characters"** -- the tester's last name contained two digits. The provider sends no field name
with that refusal, so we passed on a generic message, and nothing had checked the name at
registration. We probed the provider's sandbox to find its exact rule rather than guess:

- **accepted:** letters from any alphabet (accents, Greek, Vietnamese, Akan open-o all fine),
  spaces, hyphens `-`, the straight apostrophe `'`, full stops `.`
- **refused:** digits, `,` `_` `/` `&` `(` `)` and other symbols

**What changed.**

1. **`first_name` / `last_name` failing that rule are now `400` at the form** on every endpoint
   above (validation tag `person_name`), so a user can no longer register a name the provider
   will refuse. Staff/teller/admin account names are not checked -- they never reach the provider.
2. **The curly apostrophe is fine.** iPhones and Macs type U+2019 for an apostrophe, and the
   provider refuses it -- so we accept it and convert it to `'` when registering the user with the
   provider. Nothing for you to do; do not strip it client-side.
3. **`POST /kyc/tier1/initiate`: `400 INVALID_REQUEST` -> `422 NAME_NOT_ACCEPTED`** when the
   provider refuses a name already stored (accounts registered before this change).
   `error.details.field` is `first_name` or `last_name`, `error.details.allowed` states the rule.
4. **`PUT /users/me/profile` now accepts `first_name` / `last_name`** (**non-breaking**) so the user
   can fix it themselves. It is refused with `422 IDENTITY_LOCKED` once verification is approved or
   under review, and with `422 NAME_HELD_BY_PROVIDER` once the user is already registered with the
   provider -- in both cases the user must contact support. Re-sending the stored name unchanged is
   never refused, so sending the whole form is fine.

**What the frontend must do.** Show the `400` validation message on the name fields. On
`422 NAME_NOT_ACCEPTED` from KYC initiate, send the user to their profile with
`error.details.field` highlighted, let them correct it (`PUT /users/me/profile`), then retry
verification. **The tester who hit this can do exactly that now** -- their account has not been
registered with the provider yet, so the self-service correction is allowed.

### 2026-09-27 -- bug fix (mobile): notification preferences now stay saved

**Endpoints:** `GET`/`PUT /notifications/preferences` (and `GET`/`PUT /admin/notification-preferences`,
the `channels` part).

**Why.** You reported PUT returning all four toggles `true` and the next GET returning all four
`false` (requests `1917f5ef-...` then `7b0a9a73-...`). **It was our bug**, not the app: the value
WAS saved, but the server could not read the saved document back and fell to all-`false`. The
same broken read was used when sending notifications, so **any user who had saved preferences
once was silently getting no in-app, email or SMS notifications at all.** Three accounts were
affected; yours is one, and its saved values (all four on) are intact.

**What changed.** GET returns what was saved. The PUT response is now read back from storage, so
it is exactly what the next GET returns. A PUT carrying only some toggles changes only those (it
used to reset the others).

**What the frontend must do.** Nothing.

### 2026-09-27 -- behaviour (web app especially): a refresh token re-sent seconds later is a 409, not a log-out

**Endpoint:** `POST /auth/refresh`.

**Why.** Ten times last week a user was logged out of every session by our token-theft
protection, and every case was the web app itself: it refreshed successfully, then about **two
seconds later sent the refresh token it had just exchanged**. Re-using a spent refresh token is
what a stolen token looks like, so the whole token family was revoked.

**What changed.** A spent token sent again **within 10 seconds** of being exchanged now gets
`409 REFRESH_TOKEN_RACE` -- the same response two simultaneous refreshes already got -- and
**nothing is issued and nothing is revoked**. After 10 seconds, reuse still revokes the family
(`401 TOKEN_FAMILY_REVOKED`), as before.

**What the frontend must do (web team).** This softens the symptom; the fix is on your side:
1. Make refresh **single-flight**: one refresh in progress at a time; everything else waits for
   its result.
2. **Persist the new refresh token before sending any other request** (this includes a server-side
   render and the browser both refreshing from the same cookie).
3. On `409 REFRESH_TOKEN_RACE`: do **not** refresh again and do **not** log out. Re-read the
   tokens the successful refresh stored and retry the original request with them.

### 2026-09-27 -- **non-breaking**: OTP rate limits are per endpoint

**Endpoints:** `POST /auth/register/initiate`, `/auth/register/verify-otp`,
`/auth/register/verify-email`, `POST /users/me/email/verify`, `/users/me/email/confirm`,
`POST /merchant/payments/security-check`, `POST /teller/transactions/step-up`.

**Why.** Every OTP endpoint shared ONE budget of 3 requests per 10 minutes per IP. Signup alone
makes three OTP calls, so a signup with a single resend was locked out of the next step for up to
ten minutes -- both `429`s in last week's log were that.

**What changed.** Each endpoint has its own 3 per 10 minutes. The limit on guessing any one code
is unchanged. Nothing for you to do; a `429` now really means that step was retried too often.

### 2026-09-20 -- !! ACTION REQUIRED: recipient details are validated BEFORE payment

**Endpoints:** `POST`/`PUT /beneficiaries`, `POST /beneficiaries/{id}/verify`,
`POST /transactions/send`, `POST /teller/transactions/create`, `POST /merchant/payments`,
and `GET /config/payment-methods`.

**Why.** Three GHS transfers on 2026-09-15 collected the customer's money and then failed: the
payout was rejected with `destination.additionalPaymentDetails.phone`. **The provider wants a
Ghanaian mobile-money number as exactly 9 digits** (`^\d{9}$`), with the country code sent
separately as `phoneCode: "+233"`. Every recipient had been saved as `0XXXXXXXXX`. Nothing checked
until the payout, which happens AFTER the payin settles -- so each transfer ended up held with the
money taken and the recipient unpaid.

**What changed.**

1. **`GET /config/payment-methods` now returns each field's format rules.** `fields[]` gains
   `pattern`, `length`, `min_length` and `max_length` where the provider sets them. They were being
   dropped, which is why you were told `phone` was just a string. **Build the form from these** --
   they differ per corridor (NGN account numbers are 6-16 digits, EUR IBAN has its own pattern).
2. **Bad details are refused at SAVE and at SEND, with `400 INVALID_PAYOUT_DETAILS`**, naming the
   field and the rule in `error.details` (`field`, `rule`, `pattern`/`length`, `payment_code`).
   Nothing is collected from the customer.
3. **Local phone formats are normalised for you, not rejected.** `0545707532`, `+233545707532` and
   `233545707532` are all saved and sent as `phone: "545707532"`, `phoneCode: "+233"`. Beneficiaries
   you saved earlier are normalised on their next send, so they start working with no migration.
   A number that is genuinely wrong -- 11 digits -- is refused, never "corrected".

**What the frontend must do.** Render `error.details.field` and `rule` on the recipient form.
Ideally use `pattern`/`length` from `/config/payment-methods` so the user is told before they
submit. Nothing else changes: `payout_details` keeps its shape.

### 2026-09-20 -- simulate waits for the provider, and a retry no longer errors

**Endpoint:** `POST /transactions/{reference}/simulate`.

**Why.** You reported "it says the transaction is still pending, then when I try again I get an
error and the transaction moves to hold". All three parts were real:
- the provider applies a simulation **asynchronously** (it reports `fund_processing` first, then
  settles 3-18 seconds later), and we read the status back immediately, so the response showed the
  OLD status;
- the retry then asked for a status the order had already reached, which the provider refuses;
- the hold was the payout failing for the phone-format reason above.

**From -> to.**
- The call now **waits up to about 12 seconds** for the provider to apply the change.
- **200** with `simulation.applied: true` once it has; **202** with `applied: false` if it is still
  applying -- then poll `GET /transactions/{reference}` instead of simulating again.
- A retry for a status the order already has **succeeds** instead of erroring.
- The response **embeds the transaction exactly as before** and adds:

```jsonc
"simulation": {
  "leg": "payin", "requested_status": "fund_settled",
  "provider_status": "fund_settled", "applied": true,
  "next_step": "The payin settled and the payout is at the provider. Simulate {\"leg\":\"payout\",\"status\":\"fund_settled\"} to complete the transfer."
},
"legs": [ {"type":"payin","status":"settled","has_provider_order":true},
          {"type":"payout","status":"initiated","has_provider_order":true} ]
```

**A REMITTANCE TAKES TWO SIMULATE CALLS.** `fund_settled` on the **payin** collects the money and
moves the transfer to PROCESSING; `fund_settled` on the **payout** completes it. The old copy said a
payin "completes the transfer", which is what made PROCESSING look like a failure. **Drive off
`simulation.next_step`** -- it names the exact next call.

**What the frontend must do.** Accept **202** as success-in-progress, not an error. Stop treating
PROCESSING as a failed simulation. Show `next_step`.

### 2026-09-20 -- !! BREAKING (admin app): identity changes need a `reason`

**Endpoint:** `PUT /admin/users/{user_id}`.

**From -> to:** any field could be changed with no justification -> changing an **identity** field
now requires `reason` (5-500 chars) or the call is refused with **`400 REASON_REQUIRED`**, whose
`details.identity_fields` lists what triggered it.

Identity fields are: `first_name`, `last_name`, `dob`, `gender`, `country`, the new
`id_type`/`id_number`/`id_expiry`/`id_country`/`nationality`/`place_of_birth`, and a company's
`company_name`, `registration_number`, `registration_country`, `registration_date`,
`business_type`, `tax_id`. **Contact and address edits need no reason** and are unaffected.

**Also new on this endpoint:** the document identity fields above. Before, an admin could not change
them at all -- which matters now that self-service cannot either.

**What the admin app must do.** Add a required "reason for change" field, shown only when an
identity field is being edited. Re-sending a field unchanged does not count as a change.

### 2026-09-20 -- !! BREAKING (all apps): a verified identity can no longer be edited in place

**Endpoints:** `PUT /users/me/profile`, `PUT /users/me/corporate`, `PUT /teller/customers/{id}`,
`PUT /merchant/customers/{id}`.

**Why.** A verified user could rewrite their own ID number and nationality; a teller or merchant
could rewrite a verified customer's legal name and date of birth. None of it ever reached the
verification provider, so our record silently stopped matching the identity that was verified.

**From -> to:** once `kyc_status` is `approved` **or** `pending_review`, a CHANGE to a locked field
returns **`422 IDENTITY_LOCKED`** with `details.locked_fields`, `kyc_status` and `how_to_change`.

- **Re-sending a field unchanged is fine.** You can keep PUTting the whole form; only an actual
  change is refused. A verified user can still edit occupation, employer, source of funds, address,
  email and phone.
- `id_expiry` may move to a **later** date (a renewed document) but not earlier.
- `pep` may go **false -> true** but never back.
- `kyc_status: in_progress` is NOT locked -- someone who just started verification can still fix a typo.

**New on every user/customer read** (`GET /users/me`, admin user detail, teller and merchant
customer detail): `identity_locked` (bool) and `locked_fields` (array). **Grey those fields out**
instead of letting the user type into them and hit a 422.

**Corrections go through Syka support**, who use the admin endpoint above.

### 2026-09-20 -- **non-breaking**: identity review pauses sending, and how it is cleared

**New endpoint:** `POST /admin/users/{user_id}/identity-review/clear` (compliance officer or
super-admin), body `{"note": "..."}`.

When an administrator changes a **verified** identity, the account gets an identity review:
`identity_review: {required, fields, reason, requested_by, requested_at}` appears on the user
record, and **every send path refuses with `422 IDENTITY_REVIEW_REQUIRED`** until it is cleared.
Existing transfers are unaffected.

The officer clearing it **may not be the person who made the change** (`403 SAME_REVIEWER`).

**Why a review and not a re-verification:** the provider holds the identity it verified and we have
no way to update its copy, so a local reset would simply be undone by the next status check. The
hold is the honest mechanism: the change is recorded, money stops moving, a human confirms.

**What the apps must do.** The user app should show a clear "your details are being reviewed"
state on `422 IDENTITY_REVIEW_REQUIRED` rather than a generic failure. The admin app needs the
clear action on a user whose `identity_review.required` is true.

### 2026-09-20 -- behaviour: a cancelled request is no longer reported as a 500

**Endpoints:** all.

**From -> to:** a request the CLIENT abandoned (navigating away, logging out, an aborted search)
could surface as **500** -- seen on `GET /merchant/dashboard/manager` on 2026-09-17 -- because the
handler wrapped the resulting "context canceled" as a server fault. It is now **499** and is not
logged as an error. Our own timeouts are unaffected and still return 503.

**What the frontend must do.** Nothing, but do not treat 499 as a failure worth showing: the
request was cancelled on purpose. Do not log the user out on it.


### 2026-09-15 -- **non-breaking**: two new merchant endpoints for a customer's verification

**Endpoints:** `GET /merchant/customers/{id}/kyc/status` and
`POST /merchant/customers/{id}/kyc/initiate`. Both new; nothing existing changed shape.

**Why.** You reported that a new merchant customer's verification "doesn't update the KYC status"
and that there is "no option to resend the link". Both were accurate, and the cause was worse than
it looked: **nothing ever asked the provider about a merchant-registered customer.** The only thing
that polls is `GET /kyc/status`, which is mounted on the **user** app context -- so it runs when the
CUSTOMER opens the Syka consumer app, which a merchant's walk-in customer never does. Combined with
zero inbound provider webhooks reaching us across 2026-09-13..15, their status was frozen at
whatever registration wrote.

**What the frontend gets.**

- `GET .../kyc/status` asks the provider, adopts the real answer, and returns `kyc_status`,
  `kyc_tier`, `resume_url` (a still-valid link when one exists), `can_retry`, and
  `contact_verification`. Throttled server-side to one provider call per customer per 20s, so it is
  safe to poll.
- `POST .../kyc/initiate` returns a working `verify_url`. It does **not** always mint a new session:
  when an unfinished one is live it returns that same URL with `resumed: true`. Body is optional --
  `{"level": 1-4, "redirect_url": "..."}`. Business customers are refused with `USE_KYB_FLOW`.
- `GET /merchant/customers/{id}` now reconciles too, and its `kyc` / `kyb` block carries the same
  `resume_url`, `can_retry` and `contact_verification` fields.

**THERE ARE TWO VERIFICATIONS, AND THIS IS THE ONE THAT KEEPS BITING.** See the section
"Two verifications" below. `contact_verification` is the provider's own email/phone check --
entirely separate from the Syka OTP the customer completed at registration. When it reads
`{"email": "initiated", "verified": false}` with an old `email_at`, the provider emailed the
customer a link, it lived for **ten minutes**, and nobody opened it. We cannot resend that one.
Render `contact_verification.note` verbatim -- it is written for the end user.

### 2026-09-15 -- **non-breaking**: `POST /merchant/customers` takes `redirect_url`

**From -> to:** the field did not exist -> optional `redirect_url` on the registration body, and on
`POST /merchant/customers/{id}/kyc/initiate`.

**Why.** Every merchant-registered customer was returned to the Syka **consumer** app after
verifying (`https://app.syka.io/kyc/complete`), which is not where they came from and, for a
walk-in, not an app they have.

**What the frontend must do.** Nothing, unless you want the customer back on your own page -- then
send `redirect_url`. It is validated against `ALLOWED_ORIGINS` (the same list CORS uses). An origin
that is not on the list is a **400 `INVALID_REDIRECT_URL`** naming the rejected origin, and the
customer is not created at all -- deliberately, rather than silently sending them somewhere they did
not ask for. Ask backend to add your origin. KYB (business) takes no redirect: the provider's
business flow does not accept one.

### 2026-09-15 -- **non-breaking**: `GET /admin/kyc/applications` takes `status`

**From -> to:** always returned `manual_review` only -> `?status=pending|manual_review|approved|rejected`,
**defaulting to `manual_review`**, so existing callers are unchanged.

**Why.** A customer stuck at `in_progress` holds a `pending` application, which never becomes
`manual_review` -- so they appeared in no admin queue and there was genuinely no way to find the
record. That is the other half of "I am not able to change status".

**What the frontend must do.** Add a status filter to the KYC review screen and default it to
`pending` when hunting a stuck customer. To actually clear one, use
`POST /admin/kyc/users/{user_id}/reset` (keyed by **user**, not application) -- approve/reject act on
an application id and only make sense for one awaiting a decision.

### 2026-09-15 -- **non-breaking**: `POST /merchant/customers/{id}/kyc-renewal-reminder` now carries a link

**From -> to:** a fixed sentence with no link in it -> the customer's live verification link when one
can be resumed, plus a warning about the provider's separate ten-minute email.

**Why.** You said it "simply sends an email with text reminding the user to do KYC". Correct -- and a
customer who has lost their link was being told to finish something they had no way to reach.

**What the frontend must do.** Nothing; the response shape (`sent` / `skipped` / `failed` /
`details`) is unchanged. Note that when no session is live there is nothing to resume and the
message says so -- use `POST .../kyc/initiate` to start one.

### 2026-09-15 -- behaviour: a failed database read no longer reads as an auth error

**Endpoints:** every `/merchant/*` and the `/teller/supervisor/*` routes.

**From -> to:** a lookup that failed for infrastructure reasons returned **401 "Invalid session."**
or **403 "This account's merchant could not be found. Contact support."** -> it now returns
**503 `MERCHANT_UNAVAILABLE`** (retryable) or, when the CLIENT cancelled the request, **499**.

**Why.** Seen in production on 2026-09-14: a merchant typing in the customer search box got a 403
telling them their merchant did not exist, with the same token returning 200 for the next keystroke
1.5 seconds later. Nothing was wrong with the account -- one database read did not complete, and the
code could not tell that apart from "no such partner".

**What the frontend must do.** **Do not log the user out on 503 or 499.** Treat 503 as retryable and
499 (the request you cancelled) as nothing at all. 401 now means only what it says.

### 2026-09-09 -- BREAKING (mobile): `/onramp/*` and `/offramp/*` are now OFF by default

**Endpoints:** `GET|POST /onramp/{options,quote,initiate,{ref}/status}` and the eight
`/offramp/*` equivalents -- all of Part 18.

**From -> to:** mounted unconditionally -> mounted only when `ONRAMP_ENABLED=true`, which
**defaults to false**. With the flag off they return **404**, not 403 and not a friendly error.

**Why.** These endpoints let a user buy or sell crypto against their own external wallet address.
We tell TransFi, and would tell a regulator, that Syka is a remittance platform and that end users
never buy, sell or hold crypto. That statement was not true of the running build while these routes
were mounted. PRD Sec.11 always listed crypto trading as out of scope for v1.0; the code and the
PRD had drifted apart. Turning the ramps on is now an explicit product and compliance decision
rather than a side effect of deployment.

**What the frontend must do.** Remove or feature-flag any Buy/Sell Crypto entry point in the
launch build -- do not ship a screen that 404s. Nothing else changes: the remittance, teller and
merchant paths are untouched, and no request or response shape was altered. If you need the ramps
in a dev environment, set `ONRAMP_ENABLED=true`; the module is still fully built and tested.

### 2026-09-13 -- !! BREAKING: teller sends now require a quote and a step-up `[Vincent, 2026-08-28]`

**`POST /teller/transactions/create` now requires two new fields.** Nothing is live on the teller
app yet (there is no teller traffic in any server log), so this breaks no running client -- but the
call sequence has changed and it is now three calls, not one.

**The sequence:**

```
1. POST /teller/quote              -> quote_id          (valid 5 minutes)
2. POST /teller/transactions/step-up  -> security_token (valid 5 minutes, single use)
3. POST /teller/transactions/create   with both
```

**Why the quote (items 9, 10).** `POST /teller/quote` used to be a preview: nothing stored, no
`quote_id`, and `expires_at` serialised as `0001-01-01`. The send then re-priced the corridor
independently -- so **the figure a teller read to a customer and the figure the customer was charged
were two separate calls that could disagree.** The quote is now real and spendable: send `quote_id`
and the customer is charged exactly what they were quoted. It also now takes `customer_user_id`
(the quote is minted against the customer) and accepts `receive_amount` as an alternative to
`send_amount`.

**Validity is 5 minutes, not the 90 seconds an app quote gets.** A counter transaction is quote ->
explain -> agree -> count cash -> submit, and 90 seconds would expire on most real ones. `expires_at`
is the authority; an expired quote is `422 QUOTE_EXPIRED` and you re-quote.

**Why the step-up (item 1).** A counter workstation can be left unlocked, and whoever sits down at
it could otherwise move a customer's money with nothing but the open tab. The token is bound to
(teller, customer, quote), so it cannot be replayed onto a different customer or a different price --
and because a quote fixes the amount, both currencies and the recipient's rail, **re-quoting
invalidates the token by design**. It is consumed on first use, succeed or fail. Rate limited to 3
attempts per 10 minutes.

**Also new on the send:**

- `counter_payment_method` -- `cash` | `direct_debit` | `collected` (item 2). This is how the
  customer settled **with the teller**, and is deliberately NOT `send_payment_code`/`send_payment_type`:
  those are the payment provider's funding rail for a payin order, and a teller send has no payin leg
  at all. It is returned on the transaction as `counter_payment_method`.
- **Flagged sends now go to review** (item 3). Teller-assisted transfers were the only money-moving
  path on the platform that was never screened -- walk-in customers, the hardest to verify, got the
  least scrutiny. A flagged send now returns status `ON_HOLD` with no funds disbursed, exactly as an
  app send does. Show it as "referred for review", not as a failure.

### 2026-09-13 -- NEW: teller office, office roster, and richer filters `[Vincent, 2026-08-28]`

- **`GET /teller/office`** (new, item 2) -- the branch the signed-in teller is assigned to.
  **It does not return a manager, and will not until that data is captured**: the offices collection
  has no manager field and a teller's supervisor link is never written by anything. A teller not yet
  assigned gets `422 NO_OFFICE_ASSIGNED`, which is a real state, not an error.
- **`GET /admin/offices/{id}/tellers`** (new, item 3) -- who works at a branch. Assignment was
  writable but never readable back, so there was no way to confirm it had worked.
- **`GET /teller/transactions` now takes the full filter set** (item 11) -- `type`, `currency`,
  `direction`, `category`, `search`, `from`, `to`, not just `status`. It was passing one filter while
  `GET /transactions` over the same data passed seven.
- **`status` accepts several, comma-separated** (item 11): `?status=PENDING,PROCESSING`. Works on
  every transaction list -- user, teller, supervisor and merchant payments. **An unknown status is now
  a 400** rather than an empty page; it was not validated at all before, so a typo returned zero rows
  and looked like an answer.
- **`settle_currency`** is returned beside `settle_amount` on teller and admin transaction views
  (item 7). Nothing in that payload previously said the settle figure was USDC.
- **`GET /admin/users/{id}` returns an `office` block** for teller accounts (item 12) -- id, code,
  name and city, not a bare id.

**Already existed, no new route:** a downloadable commission statement is
`POST /admin/merchants/{id}/report`, which returns a branded "Partner Commission Statement" PDF.

### 2026-09-13 -- NEW: branch-supervisor views `[Vincent, 2026-08-28]`

Items 13-21 asked for office-scoped versions of `/admin/dashboard`, `/admin/revenue/*`,
`/admin/reports` and `/admin/users`. **They are served at `/teller/supervisor/*` instead**, and the
reason matters: `TELLER_SUPERVISOR` is not an admin role and cannot obtain an admin-context token at
all. Admitting it to `/admin/*` would have widened four admin route trees at once and given a branch
role reach over platform-wide data. The figures are the same; the path and the token are the teller
app's.

| Route | Replaces |
|---|---|
| `GET /teller/supervisor/dashboard?days=` | branch-scoped `/admin/dashboard` + `/admin/revenue/summary` |
| `GET /teller/supervisor/team?days=` | branch staff roster, team size and per-teller rank |
| `GET /teller/supervisor/transactions` | every transfer the branch keyed in, full filters |

**Read this before building screens on it.** "Your branch's figures" means **transfers keyed in by
your office's tellers**. A customer sending from the mobile app belongs to no office, so a branch
total is a strict subset of the platform total and the two are not comparable. That is the
definition, not a gap.

Figures are matched on the office **snapshotted onto each transaction when it was created**, so
moving a teller between branches never rewrites history -- last quarter's branch report stays what it
was.

`days` defaults to 30, max 365. A supervisor with no office assigned gets `403 NO_OFFICE_ASSIGNED`.
Another branch's data is unreachable: the office filter is built from the caller's own record and a
query parameter cannot widen or redirect it.

**Not built, deliberately: branch-scoped compliance alerts (items 18-19).** A compliance case carries
no office, teller or branch, so scoping needs a three-hop join or a schema change at case-raise time.
There is also a policy question underneath -- a case raised against a customer who happened to walk
into a branch is arguably not branch data, and putting the compliance queue in front of branch staff
is a decision rather than a filter. Recorded in `otherThings/third-party-blocked-endpoints.md`.

### 2026-09-12 -- NEW: invoices `[Theo, 2026-09-10]` + `[Vincent, early Aug]`

The invoice page now has a backend. **9 endpoints, all non-breaking additions.** This is the same
feature as Web App 12-16 on the original list, so it closes both requests.

| Route | What it does |
|---|---|
| `GET /invoices?status=&page=&limit=` | your invoices, newest first |
| `POST /invoices` | issue one |
| `GET /invoices/{id}` | detail |
| `PUT /invoices/{id}` | edit, while unpaid |
| `DELETE /invoices/{id}` | withdraw (a status change, not a delete) |
| `POST /invoices/{id}/duplicate` | the copy action |
| `POST /invoices/{id}/share` | mint the share link |
| `GET /invoices/shared/{token}` | what a recipient sees |
| `POST /invoices/{id}/mark-paid` | record a payment made outside Syka |

**Three things to build against:**

1. **`amount` is a decimal STRING, never a JSON number.** `"1200.80"`, not `1200.80`. It is the
   UNIT price; `min_qty`/`max_qty` bound how many units may be paid for and both default to 1. Each
   row also carries `total` (amount x max_qty) so you do not have to multiply decimal strings.
2. **`overdue` is DERIVED, not stored.** An invoice reads `overdue` when it is still active and past
   `due_date`. It becomes overdue at the **end** of the due day, not the start, and an invoice with
   no `due_date` is never overdue. You can filter on `?status=overdue` and it does the right thing.
3. **`share_url_path` is a PATH, not a full URL** (`/invoices/shared/<token>`). The API is reached
   on a different host per environment and the server cannot know which one you came through --
   prefix it with your own base URL. Re-sharing returns the SAME token, so a link already sent keeps
   working.

**What this deliberately is NOT: a link a stranger can pay.** Every payment our provider collects is
attached to a registered, KYC-verified user, so there is no such thing as an anonymous checkout on
our side today. A recipient opening a share link must be signed in. An invoice paid any other way is
recorded with `mark-paid`, and those carry **no `payment_ref`** while ones paid through Syka do --
deliberately distinguishable, because one is verifiable and the other is the issuer's word.

> **SUPERSEDED in part (2026-10-01).** When this shipped there was no way at all to pay a shared
> invoice through Syka, so the `payment_ref` promised above could never be produced. There is now:
> the issuer nominates a payout rail on the invoice and a signed-in recipient pays it with
> `POST /invoices/shared/{token}/quote` then `/pay`. See the change-log entry at the top of this
> file. The "no anonymous checkout" half is unchanged and always will be.

### 2026-09-12 -- Transaction details: `rate`, how the customer paid, and the receiver's account `[Theo, 2026-09-10]`

Three additions to `GET /transactions/{reference}` and every transaction list row. All non-breaking.

**`rate`** -- the exchange rate. You were right that it was missing and that deriving it from the
amounts is wrong: that quotient is the EFFECTIVE ratio net of fees, a different and smaller number
than the rate the customer was quoted, and the gap widens with the fee. The quoted rate is now
snapshotted onto the transaction and returned.

**The same bug was on the receipt**, which divided the amounts too. It now uses the quoted rate.
Transactions created before today have no snapshot and fall back to the old derivation -- so `rate`
may be slightly off on historical rows, and is exact from here on.

**`send_payment_code` / `send_payment_type`** -- how the SENDER paid (their funding rail, not the
recipient's payout rail). Stored since August, never serialised. This also answers
`[Vincent, 2026-08-28] #8`.

**`recipient`** -- a block naming where the money went:

```jsonc
"recipient": {
  "name": "Ama Serwaa",
  "institution": "Column N.A.",       // bank / mobile-money operator
  "account_masked": "****3065",
  "account_label": "account number",  // or "IBAN", "phone number", "wallet address"
  "payment_code": "ach",
  "payment_type": "bank_transfer"
}
```

**The account is MASKED and always will be.** Last four only. A transaction list is one of the
broadest read surfaces in the API, and the full identifier is not something to spread across it --
the last four confirms the account to whoever already knows it, which is the job on that screen.
`account_label` says WHAT is masked, because the answer differs by rail.

### 2026-09-12 -- Notifications carry deep links `[Theo, 2026-09-10]`

Notifications now say what they are ABOUT, so tapping one can open it instead of only marking it
read. Three new optional fields:

```jsonc
{ "type": "transaction", "title": "Transfer failed", "body": "...",
  "resource_type": "transaction",
  "resource_ref": "TX-9BDADD6ED0C3407388",
  "action": "view_transaction" }
```

**A resource reference, not a URL** -- deliberately. Three apps consume this feed (user, teller,
merchant) and the server knows none of their routing tables; a URL built here would be wrong for at
least two of them and would rot the moment one changed its paths. Map `{resource_type, action}` to
your own screen and use `resource_ref` as the argument -- it is the same reference the rest of the
API uses.

Current values: `resource_type` is `transaction` or `kyc`; `action` is `view_transaction`,
`resume_kyc` or `view_kyc`. **KYC notifications carry no `resource_ref`** -- verification is the
caller's own and there is one per user, so the action carries the meaning: `resume_kyc` is an
outcome the user must act on, `view_kyc` one they only need to see.

**All three fields are absent on notifications created before today, and on admin broadcasts**,
which are about nothing in particular. Handle absence.

### 2026-09-12 -- FIXED: `/transactions/{ref}/simulate` returned a confusing 400 `[Theo, 2026-09-09]`

Reported: `{"status":"fund_settled","leg":"payin"}` came back with

```json
{"code":"INVALID_REQUEST","message":"Invalid or missing field(s): status."}
```

**Your payload was fine.** That error was TransFi's, not ours, and our error mapping flattened it
into a field-validation message -- so a valid status word looked like it had been rejected by name.

**What was actually wrong:** the transfer being simulated (`TX-E3E172C1B2F04319B9`) had already
failed days earlier with `BEHAVIORAL_CHECK_FAILED`. **The provider will not move an order out of a
terminal state**, and we were forwarding the request instead of saying so.

Three things changed:

1. **A terminal leg is now refused by us, immediately**, with `422 LEG_ALREADY_TERMINAL` naming the
   leg and its state. No provider round-trip, and the message says what to do: start a new transfer.
2. **The provider's own refusals now map to specific errors** --
   `422 SIMULATION_TRANSITION_REFUSED` (valid status, wrong state) and
   `400 SIMULATION_STATUS_UNSUPPORTED` (status not valid for this kind of order) -- instead of
   collapsing into "Invalid or missing field(s)".
3. **`initiated` was removed from the documented status list.** The provider answers "Status cannot
   be updated to initiated", so we should never have offered it.

**Which statuses actually work, verified live against the provider on 2026-09-12.** TransFi
validates per ORDER TYPE, and for a **payin** it accepts only:

| Status | Effect |
|---|---|
| `fund_settled` | the transfer completes |
| `fund_failed` | the transfer fails |
| `expired` | the order expired unpaid |
| `manual_review` | provider-side review; no change our side |

Every `asset_*` status is refused on a payin with `SIMULATION_STATUS_UNSUPPORTED`. They remain in
the allow-list because they are valid for other order types, but **do not use them on a remittance
payin**.

**Simulate a transfer you have just created, not one that already finished.**

**SUPERSEDED 2026-09-20 in one respect:** a remittance takes TWO calls, not one --
send -> simulate `fund_settled` (payin, -> PROCESSING) -> simulate
`{"leg":"payout","status":"fund_settled"}` (-> COMPLETED), after which receipts, tracking and the
ledger populate. The call also waits for the provider now and answers 202 while it is still
applying. See the 2026-09-20 entries at the top.

### 2026-09-12 -- FIXED: `/health` returned 403 from a browser `[found in the server log]`

`GET /health` answered **403 with no body** to a developer's browser. CORS was applied to it, so any
`Origin` not in `ALLOWED_ORIGINS` was rejected before the handler ran. `/health` is now exempt and
always answers.

**Worth knowing, because it is the same cause with a worse symptom:** if you run a frontend on a
port nobody has allowlisted, **every** endpoint returns that same bodyless 403, which looks exactly
like an auth failure. If you are getting blanket 403s, check `/health` first -- it now answers
regardless of origin, so a working `/health` plus 403s everywhere else means your origin needs
adding to `ALLOWED_ORIGINS`, not a new token.

### 2026-09-08 -- NOT A BUG: `dev_otp` IS in the payload, at `data.dev_otp`

Reported twice as "the OTP isn't in the payload so I can't create an account". It is being returned.
The server log for 2026-09-05 -> 09-07 shows four registration OTPs and three email OTPs generated,
and they are printed from the *same* branch that populates the field -- if one happened, so did the
other.

**Two things trip people up.**

**1. It is inside the envelope.** Every response is wrapped. `dev_otp` is at `data.dev_otp`, not at
the top level:

```jsonc
POST /api/v1/auth/register/initiate
{ "phone": "+233201356871", "country_code": "GH" }

200 {
  "success": true,
  "data": {
    "registration_token": "a3f2...",
    "dev_otp": "616888",          // <-- HERE, not response.dev_otp
    "message": "OTP sent to +2332****871"
  },
  "message": "OTP sent",
  "request_id": "...",
  "timestamp": "..."
}
```

**2. There are TWO different OTPs, at two different steps.** Reading the wrong response gets you
nothing:

| Step | Returns | Verify it with |
|---|---|---|
| `POST /auth/register/initiate` | the **phone** OTP | `POST /auth/register/verify-otp` |
| `POST /auth/register/personal-info` | the **email** OTP | `POST /auth/register/verify-email` |

Full order: `initiate` -> `verify-otp` -> `set-password` -> `personal-info` -> `verify-email` ->
`account-type` -> `complete`.

**It is absent only in production** (`APP_ENV=production`), which is intended -- never ship a client
that depends on it. If it is missing in dev, check the status code first: a **`409`** carries no OTP
because no registration was started. `409 PHONE_TAKEN` means that number already completed
registration -- sign in, or use forgot-password.

### 2026-09-08 -- NEW: simulate a transfer's status in sandbox (this unblocks testing)

**`POST /transactions/{reference}/simulate`** -- drive YOUR OWN transfer to any provider order
status, without going through the hosted checkout. No admin token needed.

This exists because the checkout's biometric/device check has been failing every sandbox attempt
(see the entry below), which made everything after payment -- COMPLETED status, receipts, tracking,
ledger, notifications -- impossible to test.

```jsonc
POST /api/v1/transactions/TX-9BDADD6ED0C3407388/simulate
{ "status": "fund_settled" }              // payin -> PROCESSING (then simulate the payout)
{ "status": "fund_failed",                // -> the transfer fails
  "error_code": "BEHAVIORAL_CHECK_FAILED" }
{ "status": "fund_settled", "leg": "payout" }   // pick a leg explicitly
```

`status` is one of: `asset_deposited`, `asset_settled`, `asset_settle_failed`, `expired`,
`fund_deposit_failed`, `fund_deposited`, `fund_failed`, `fund_settled`, `manual_review`. Anything
else is a `400`. (**Corrected:** `initiated` was listed here and is NOT settable -- the provider
answers "Status cannot be updated to initiated".)

- `fund_settled` on the **payin** collects the money and moves the transfer to **PROCESSING**,
  creating the payout; `fund_settled` on the **payout** is what COMPLETES it. This entry used to
  say a payin "completes" the transfer, which is wrong for a remittance -- see 2026-09-20.
- `fund_failed` / `expired` fail the transfer. (A failed **payout** goes `ON_HOLD` instead, because
  funds were already collected -- that is correct, not a bug.)
- The `initiated` / `*_deposited` states are recorded by the provider but change nothing our side,
  so you can walk a realistic lifecycle rather than jumping straight to settled.

`leg` is optional and defaults to the first leg not already settled or failed -- the payin, then the
payout. The response is the updated transfer plus a `simulation` block (`applied`, `provider_status`,
`next_step`) and a `legs` array; see the 2026-09-20 entry.

**Sandbox only.** In production the payment partner refuses the call and nothing changes -- the
endpoint never sets a status itself, it asks the provider to move the order and then reads the
provider's real state back. A transfer you did not send returns `404`.

The admin route `POST /admin/transfi/simulate-order` is unchanged; it stays SUPER_ADMIN and takes a
provider order id.

### 2026-09-08 -- FIXED: parallel refreshes returned 500 (and could log the user out)

Firing several API calls at once, having them all get `401` on an expired access token, and letting
each kick off its own `POST /auth/refresh` produced a **500** for every request but the winner. It
happened three times in production on 2026-09-06/07, all within 8ms of each other.

It is now a **`409 REFRESH_TOKEN_RACE`**. Deliberately not a `401`: your session is fine -- the
refresh that won minted a valid token -- and a `401` would send most clients straight to their
log-out path and boot a user whose credentials were never in question.

**What to do on your side:** single-flight your refresh. Queue concurrent 401s behind one refresh
call and replay them with the token it returns. On a `409`, retry the original request with the
token the concurrent refresh already gave you; do not sign the user out.

Genuine token reuse is unchanged and still revokes the token family
(`401 TOKEN_FAMILY_REVOKED`) -- that is the theft signal and it stays aggressive.

### 2026-09-05 -- ACTION FOR YOU: show `failure_reason`; the "biometric error" is already explained

The two failed transfers reported on 2026-09-04 are diagnosed. **Neither failed on our side.** Both
were accepted (`201`), reached TransFi's hosted checkout, and were declined there:

```
TX-CDCDFB0DCC1943048C   3000 GHS   BEHAVIORAL_CHECK_FAILED
TX-DA48FC5EA4124083B6    200 GHS   BEHAVIORAL_CHECK_FAILED
"Biometric check of users device has failed."
```

The biometric step is TransFi's own device check, on their domain (`sandbox-pay-widget.transfi.com`).
We neither send nor control it, and it is not configurable from our side.

**The message was already in the API the whole time.** `GET /transactions/{reference}` returns
`failure_reason`, and for both of these it already read *"Biometric check of users device has
failed."* -- put there by the provider reconciliation that shipped in the previous build.

So: **render `failure_reason` on your failed-transfer screen.** A user who sees "Biometric check of
your device has failed" knows to retry on a different device or payment method; one who sees
"Transaction failed" files a support ticket. No API change is needed -- the field is already there.

### 2026-09-05 -- NEW (non-breaking): merchants can register INDIVIDUAL customers

`POST /merchant/customers` previously registered businesses only. It now takes a `customer_type` of
`"individual"` or `"corporate"`.

**Nothing you have already written changes.** `customer_type` is OPTIONAL and defaults to
`"corporate"`, which is exactly what the endpoint did before, so existing calls keep working
untouched.

**Individual body** -- `contact`, `compliance` and `registered_address` as before, plus:

```jsonc
{
  "customer_type": "individual",
  "individual": {
    "country_code": "GH",
    "dob": "1990-01-31"          // YYYY-MM-DD
  },
  "registered_address": { ... }, // the person's RESIDENTIAL address
  "contact":  { ... },           // the customer themselves; "role" is ignored
  "compliance": { ... }
}
```

`country_code` and `dob` are both REQUIRED for an individual: the payment provider will not verify a
person without them, and the endpoint opens a verification session immediately. The customer must be
at least 18 (`422 UNDERAGE`).

**Do not mix the two shapes.** Sending `business`, `directors` or `ubos` on an individual -- or an
`individual` block on a corporate -- is a `400 CUSTOMER_TYPE_MISMATCH` naming the offending field.
Fields are never silently ignored, because a merchant who filled in directors and then found they had
registered a person was misled by their own form.

**Response**: unchanged except that `customer_type` is echoed back, and the verification state is
filed under `kyb` for a business or **`kyc` for an individual** -- exactly one of the two, same shape.
`GET /merchant/customers/{id}` does the same. `blocked_provider_registration` applies to businesses
only; an individual has no provider account until verification starts, so its absence there is
normal, not a fault.

`start_verification` replaces `start_kyb` as the flag's name. `start_kyb` is still accepted.

### 2026-09-04 -- !! FIXED: KYC could complete at the provider and stay "not started" here

**This is the bug in your issues document, and it was ours.** A customer who finished verification
could sit at `kyc_status: "not_started"`, tier 0, permanently -- while the provider held a completed,
successful verification for the same account.

**What happened.** Our status poll asks the provider, and the provider answers `kyc_initiated`
whenever a session exists but nothing has been submitted yet. We map that to `not_started` on
purpose -- it is what lets someone who closed the verification tab start again. But the poll only ran
for accounts already marked `in_progress`, so the moment it wrote `not_started` it disqualified the
account from ever being polled again. With the provider's webhooks not reaching us, nothing else
could correct it.

Fixed: an account with a provider record is now polled whatever its local status, unless it is
already approved. Approving through the poll also sets the KYC **tier**, which it previously did not
-- so an account could otherwise have gone "approved" with no limits attached.

**Nothing to change on your side.** Affected accounts self-correct on the next
`GET /kyc/status` call.

### 2026-09-04 -- New: `contact_verification` on `GET /kyc/status`

**This answers the other half of your document** -- *"we don't have any useful message to tell the
user they need to check their mailbox"*.

`GET /kyc/status` now returns a `contact_verification` block whenever we checked the provider on
that call:

```jsonc
"contact_verification": {
  "email":    "verified",      // or "initiated" = link sent, never opened
  "phone":    "initiated",
  "email_at": "2026-09-03T05:18:55.061Z",
  "phone_at": "2026-09-03T05:17:23.908Z",
  "verified": true,
  "note":     "..."            // present ONLY when verified is false
}
```

**Show `note` verbatim when `verified` is false.** It tells the user to look for the email from
TransFi and open it promptly, and that this is separate from the Syka verification they already
completed -- which is the exact confusion that made "verification in progress" so misleading.

`email_at` / `phone_at` are when each was last initiated. **The link is valid for ten minutes from
that timestamp**, so an old `at` on an `"initiated"` status means it has expired and the user needs
a fresh one. Verifying **either** the email or the phone is enough; both are not required.

The `POST /kyc/tier1/initiate` response message now warns about the email at the moment the link is
issued, so you can show it before the user gets stuck rather than after.

### 2026-09-04 -- Clearer refusals in two places that cost real time

- **`PUT /admin/merchants/{id}/status`** now names the legal next statuses in both the message and
  `details.allowed`. A pending merchant cannot go straight to active -- it has to be approved first
  -- and the old message said only what was forbidden. Show `details.allowed` as the options.
- **`403 PARTNER_NOT_ACTIVE`** on `/merchant/*` now names the merchant's actual status and what has
  to happen. The usual cause is not a permissions problem: the merchant is still `pending` and an
  administrator has to approve and then activate it.

### 2026-09-04 -- `POST /auth/refresh` no longer returns 500 for a dead token

A refresh token whose user no longer exists returned **500**, so clients retried a token that could
never work. It now returns **401 `INVALID_REFRESH_TOKEN`** -- re-authenticate. Genuine server faults
still return 500, and they are now logged with their cause and your `request_id`, so if you report
one we can trace it to a line.

### 2026-09-02 -- !! ACTION NEEDED: send `success_redirect_url` on every payment

**The server deliberately has no default checkout redirect, so you must send one per request or
the customer lands on the provider's page instead of yours.**

`TRANSFI_SUCCESS_REDIRECT_URL` and `TRANSFI_FAILURE_REDIRECT_URL` are intentionally blank on the
dev server. One backend serves the web app, mobile deep links and several developers' localhosts, so
a single configured value would be wrong for most of you. Blank means "fall back to whatever is set
in the provider's dashboard", which is `syka.com` -- the behaviour you reported.

**What to do.** Add both to `POST /transactions/send` (and `POST /merchant/payments`):

```jsonc
{
  "quote_id": "QT-...",
  "send_payment_type": "local_wallet",
  "beneficiary_id": "...",
  "success_redirect_url": "http://localhost:3000/transfer/done",
  "failure_redirect_url": "http://localhost:3000/transfer/failed"
}
```

**They are validated against the server's `ALLOWED_ORIGINS`**, which is the same list that governs
CORS -- so if your origin already works for API calls, your redirect will be accepted. Today that is
`http://localhost:3000` and `http://localhost:5173`. A URL on any other host is refused with
`400 INVALID_REDIRECT_URL` and the payment is not created. That is deliberate: an unvalidated
post-payment redirect is a phishing hand-off at the moment the user most trusts the page, so we
refuse rather than quietly sending them somewhere they did not ask for.

**If you deploy to a new origin, tell us** -- it is one config change on our side (`ALLOWED_ORIGINS`),
and until it is made your redirects will 400.

Both fields are optional in the schema, so nothing breaks if you omit them; you just keep the old
behaviour.

### 2026-09-02 -- A teller-assisted send that fails is now reported as a failure

**`POST /teller/transactions/create` could report a failed transfer as a success.** If a send was
rejected by the provider and the teller retried with the **same `Idempotency-Key`**, the response
was `201` carrying the original transaction -- which was `FAILED`, with no payout order. The teller
was told the money had gone while it had not, and had already taken the customer's cash.

Fixed: a teller send that failed before any payout order existed releases its key, so a retry is a
genuine fresh attempt. Once an order might exist at the provider we still replay, so one intent can
never become two payouts.

**Check `status` on the response**, not just the HTTP code. A replay is still a legitimate `201`;
`status: "FAILED"` with `failure_reason` set means the transfer did not happen.

Same change: the shift cash total is now recorded once per transfer reference, so a double submit no
longer inflates the drawer and produces a phantom shortfall at close.

### 2026-09-02 -- Slow quotes now fail fast instead of hanging

Pricing calls the provider twice, and those calls were unbounded, so a slow provider could hold a
request open past twenty seconds until your client gave up -- you saw a dead connection or a bare
503. Pricing is now bounded at 15 seconds and returns `503 PROVIDER_ERROR` with a real message you
can show and retry on. Healthy quotes take 1-2 seconds, so this should never fire in normal use.

### 2026-08-30 -- `CONTACT_NOT_VERIFIED` is satisfiable after all (non-breaking)

**We told you this could not be fixed by the user. That was wrong, and here is what is actually
happening.**

TransFi emails the customer a verification link -- sender "TransFi Verification", subject-less,
with a **Verify Now** button pointing at `sandbox-pay-widget.transfi.com/verify?type=email&...`.
**The link is valid for TEN MINUTES.** A developer forwarded one after opening it four hours later,
by which time it was long dead, and every send he tried kept failing.

**There are two separate verifications and they have nothing to do with each other.** Ours is the
email and SMS OTP a user completes during registration. TransFi runs its own, on its own side, and
completing ours does nothing for theirs. That is why "but I'm recorded as a verified user" and this
error are both true at the same time -- and why the old message telling people to contact support
meant nobody connected the email to the failure.

**Same error code, same 422, and the message now says what to do:** check your email for a message
from TransFi and open the link promptly, because it expires ten minutes after it is sent. The
`details` gained `how_to_resolve`, `link_valid_for` and `separate_from_syka_verification: true`
alongside the existing `provider_code`, `contact` and `satisfied_by`.

**What you can do in the app.** If a customer hits this, tell them to look for the TransFi email --
including in spam -- and open it straight away. If it has expired there is currently no way to ask
for another from our side.

**Still open with TransFi**, and asked of them in `docs/RUNBOOKS.md`: what triggers the email, how
to resend it, and how to query whether a customer has completed it. Their published error table
does not document either of the two codes we receive. Our leading theory is that the rejected
payment attempt itself triggers the email -- every occurrence we have logged is at order creation,
never at registration or verification -- which would mean the customer gets the link right after
the failure they just saw.

### 2026-08-30 -- !! Tellers: transaction lookup by reference is now scoped

**`GET /teller/transactions/{reference}` used to return ANY transaction on the platform to ANY
teller.** It is now scoped to the teller who processed the transfer; a reference this teller did
not handle returns 404.

**What to change:** for "a customer is asking about their transfer", go customer-first.
`GET /teller/customers?q=` is still open to every individual customer, so find them and read
`GET /teller/customers/{id}/transactions` (which now also accepts `?status=`). The 404 message says
this too. Looking up by reference still works normally for transfers taken at this counter --
receipts and same-day queries are unaffected.

**Also scoped, and these had NO check at all before:** `PUT /teller/customers/{id}`,
`POST /teller/customers/{id}/beneficiaries`, `POST /teller/customers/{id}/kyc/initiate` and
`POST /teller/transactions/create` are limited to customers registered at a Syka office. A customer
who signed up on the mobile app owns their own record and gets `403 CUSTOMER_NOT_EDITABLE`. The
edit restriction is not new -- it now covers the other three as well, which is why this is flagged.

**New field to build against:** `GET /teller/customers/{id}` now returns **`editable`**. Use it to
hide the edit form rather than letting a teller fill it in and discover a 403 on submit.

**Unchanged:** the customer directory, every shift endpoint, quote preview, and reading a customer's
details, KYC status, transactions or beneficiaries. A teller can still see any walk-in.

### 2026-08-30 -- Merchant approvals re-price on approval (breaking for the approve endpoint)

**`POST /merchant/approvals/{id}/approve` now returns a union. Read `action`.**

A payment released at the price it was quoted at hours earlier commits us to a rate the provider
will no longer transact at. Approving now re-prices at the live rate first.

| `action` | What it means |
|---|---|
| `approved` | Released at the current price. `approval` carries the updated record. |
| `requote_confirmation_required` | **Nothing was decided.** The price moved more than the merchant's tolerance. `requote` has the old and new figures plus a `quote_id`; show them, then call again with `accept_quote_id` to release at exactly those figures. |
| `security_check_required` | Re-pricing pushed the amount at or above the merchant's security threshold, which it was below at submission. Confirm the password at `/merchant/payments/security-check`, then approve again. |

The re-quote **expires in 90 seconds**. If it does, approve again and you get fresh figures -- which
is correct, because the price genuinely moved again. Within the tolerance (0.5% by default) the
payment approves straight through with no second call, so most approvals are unchanged.

**The merchant's gates are re-run against the NEW amount**, so approving can now return
`422 AMOUNT_BLOCKED` or `422 LIMIT_EXCEEDED` even though submission did not. That is deliberate: a
re-price can genuinely push a payment past a ceiling it was under before, and releasing it would
mean processing a payment the merchant is not permitted to make.

**`422 QUOTE_TOO_STALE` is gone. Handle `422 APPROVAL_EXPIRED` instead.** Re-pricing makes the price
honest, but it cannot make a week-old instruction current -- so the merchant's approval window now
bounds the *intent* rather than the rate. `stale` on the approval detail means the same thing.

**`GET /merchant/approvals/{id}` additions:** `requoted_at`, `previous_settle_amount` and
`requote_count`, so a payment released at a different price from the one it was submitted at says so.

### 2026-08-29 -- Merchant app is live: 41 endpoints at `/api/v1/merchant/*` (non-breaking)

**New app context.** `MERCHANT_STAFF` and `MERCHANT_MANAGER` accounts log in with
`app_context: "merchant"` and reach `/api/v1/merchant/*`. They cannot reach `/teller/*` or
`/admin/*`, and admin/teller/user tokens cannot reach `/merchant/*` -- 403 either way. Nothing in
the user, teller or admin apps changes.

**Everything is scoped to the caller's own merchant, always.** A customer, payment, branch, staff
member, approval or report belonging to another merchant returns **404, not 403** -- deliberately, so
ids cannot be probed by watching status codes. There is no "all merchants" view in this app.

**The three things worth reading before you build against it:**

1. **`POST /merchant/payments` returns a UNION -- always read `action`, never just the status code.**

   | `action` | HTTP | What happened |
   |---|---|---|
   | `processed` | 201 | Payment created. `payment.checkout_url` is the customer's checkout. |
   | `queued_for_approval` | 202 | Waiting on a merchant manager. **No funds collected, no checkout exists yet.** |
   | `security_check_required` | 200 | **Nothing was written.** Confirm your password at `POST /merchant/payments/security-check`, then resubmit the *identical* request with the returned `security_token`. |

   An amount at or above the merchant's block threshold is **not** in this union -- it is
   `422 AMOUNT_BLOCKED`, so a client that ignores `action` cannot read a refusal as a success.
   `422 LIMIT_EXCEEDED` (customer's own limits) and `403 CUSTOMER_BLOCKED` are checked *before* any
   of the threshold routing.

2. **Approving is not always immediate.** `GET /merchant/approvals/{id}` returns two fields your UI
   must handle. `blocked_by: ["compliance"]` means Syka is *also* holding the payment -- approving
   records the decision but the payment stays `ON_HOLD` until Syka's review clears it, so the button
   will appear to do nothing unless you say why. `stale: true` means the locked exchange rate has
   aged past the merchant's approval window; approving will return `422 QUOTE_TOO_STALE` and the
   staff member must submit the payment again at the current rate.

3. **`?risk=` on `GET /merchant/customers` filters the returned PAGE only.** Risk ratings live in a
   separate compliance database and cannot be joined in the query, so the pagination total still
   counts the unfiltered set. Use it to skim, not to count. Every other filter is a real query.

**Endpoints** (41). All require `Authorization: Bearer <merchant token>`.

| Area | Endpoints |
|---|---|
| Customers | `GET /customers` * `POST /customers` (6-step KYB) * `GET /customers/export` * `GET`/`PUT /customers/{id}` * `POST /customers/{id}/block` **(manager)** * `PUT /customers/{id}/limits` **(manager)** * `GET /customers/{id}/transactions` * `GET /customers/{id}/activity` * `GET`/`POST /customers/{id}/notes` * `GET`/`POST /customers/{id}/documents` * `GET /customers/{id}/documents/{doc_id}/download` * `POST /customers/{id}/kyc-renewal-reminder` |
| Payments | `POST /payments/quote` * `POST /payments` * `POST /payments/security-check` * `GET /payments` * `GET /payments/{reference}` * `GET /payments/{reference}/receipt` |
| Approvals | `GET /approvals` * `GET /approvals/{id}` * `POST /approvals/{id}/approve` **(manager)** * `POST /approvals/{id}/reject` **(manager)** * `POST /approvals/{id}/request-info` **(manager)** |
| Reports | `GET /reports/{transaction-summary,customer-activity,performance,revenue,trend-analysis,compliance}` * `GET /reports/branch-performance` **(manager)** * `GET /reports/{type}/export` * `POST /reports/custom/generate` * `POST /reports/custom/schedule` * `GET`/`POST /reports/templates` |
| Organisation | `GET /branches` * `GET /staff` * `GET /dashboard/manager` **(manager)** |

**Manager-only** endpoints return 403 for `MERCHANT_STAFF`. That is the maker-checker rule: the
person who submits a payment cannot approve it.

**Custom reports are built from a closed catalogue.** `GET /merchant/reports/templates` returns the
exact metrics, groupings and filters `POST /merchant/reports/custom/generate` accepts, plus the
limits (max 2 groupings, 6 metrics, 5,000 rows, 366-day window). Build your picker from that
response and it cannot offer something the server rejects. An unrecognised name is a **400**, never
ignored -- silently dropping a filter would return *more* than you asked for.

**`POST /merchant/customers` returns the temporary password ONCE.** It is not retrievable
afterwards. Non-fatal problems (a director that did not save, a wallet that was not created) come
back in `warnings[]` rather than failing the registration and losing that password. If the payment
provider was unreachable during registration, `GET /merchant/customers/{id}` reports
`kyb.status: "blocked_provider_registration"` -- that customer cannot transact until it is retried.

**New admin endpoints** to support it (`/admin/merchants/{id}/...`): `GET`/`POST /branches`,
`PUT /branches/{branch_id}`, `POST /staff`. Branches are created by Syka, not by merchants, because
a branch id is snapshotted onto every customer and payment. Assigning `branch_id` when provisioning
a staff account is what makes branch reporting work -- without it, that person's payments report as
"unattributed".

### 2026-08-29 -- tellers can read the transfers they processed (bug fix, non-breaking)

**`GET /transactions/{reference}`, `/tracking` and `/receipt` returned 404 to the teller who
processed the transfer.** Those endpoints checked only the *sender*, and a teller-assisted send's
sender of record is the walk-in **customer**. A teller could see the transfer at
`GET /teller/transactions/{reference}` but got 404 on tracking, which also meant they could not
trigger the provider reconciliation that advances a stuck transfer.

Fixed: the sender **or** the teller of record may read it. No request change; these calls simply
work now. `POST /transactions/{reference}/cancel` is unchanged and stays sender-only.

### 2026-08-29 -- clearer `CONTACT_NOT_VERIFIED` message (non-breaking)

Same error code, same 422, better wording. The payment provider sends its phone and email
verification failures **together** and its own rule is that *either one* satisfies it -- our message
named a single channel and told the user to fix that one, which was wrong twice over. The message
now says either will do, and the details carry `satisfied_by`. The underlying block is still the
provider's and is unresolved with them; nothing a user does in Syka clears it.

### 2026-08-27 -- release retry + no more duplicate rate alerts (non-breaking)

**`POST /admin/transactions/{reference}/release`** -- two fixes, no request change.

- A release that failed at the payment provider used to leave a dead collection leg behind, and
  every later release then **skipped the resume entirely** and parked the transaction in `PENDING`
  with no order and no `checkout_url` -- permanently, while reporting success. Releases are now
  retryable: a leg that never reached the provider is reused, and a transaction that genuinely has
  an order is left alone (never a second payable checkout for one transfer).
- New `422 CANNOT_RESUME`. Show the message. It means the transfer cannot be restarted -- either the
  sender is no longer eligible, or the transfer was created before `send_payment_type` existed and
  has no payment method stored, in which case the sender must start a new transfer. (At the time of
  writing there are **zero** such transactions in the database, so this should not appear in
  practice.)

**Rate alerts** -- no API change. `GET`/`POST`/`DELETE /rate-alerts` behave identically. Internally,
firing an alert is now an atomic claim, so a user can no longer receive the same one-shot alert
once per running backend instance.

### 2026-08-27 -- !! BREAKING: sends now require the SENDER's payment method

**Every `POST /transactions/send` has been failing.** Our collection order to the payment
provider omitted `source.paymentType`, which the provider requires, so it answered
`400 PAYMENT_TYPE_REQUIRED` and you saw:

```json
{ "success": false,
  "error": { "code": "INVALID_REQUEST",
             "message": "Invalid or missing field(s): source.paymentType.",
             "details": { "invalid_fields": ["source.paymentType"] } } }
```

The cause: our API had **no field for how the SENDER pays**. `beneficiary.payment_code` /
`beneficiary.payment_type` are the *recipient's payout* rail -- a different thing. There are two
rails in every transfer and we only ever modelled one.

**What you must change -- `POST /transactions/send`:**

| | from -> to |
|---|---|
| `send_payment_type` | **new, REQUIRED** -- how the sender funds the transfer |
| `send_payment_code` | new, optional (recommended) -- the specific rail |

Get both from an endpoint you already call, with `direction=deposit`:

```
GET /config/payment-methods?direction=deposit&currency=<send_currency>
     -> [{ "code": "mtn", "type": "local_wallet", "name": "MTN" }, ...]
        code -> send_payment_code        type -> send_payment_type
```

For GHS today that is `airtel` / `mtn` / `vodafone`, all `local_wallet`. Do **not** hardcode the
list -- it is per corridor and changes as the provider enables rails.

```jsonc
POST /transactions/send          // Idempotency-Key header as before
{
  "quote_id": "QT-...",
  "purpose_code": "company_expenses",
  "send_payment_type": "local_wallet",   // NEW -- how the SENDER pays
  "send_payment_code": "mtn",            // NEW -- optional
  "beneficiary": { "payment_type": "local_wallet", ... }   // unchanged: how the RECIPIENT is paid
}
```

**Also accepted on `POST /transactions/quote` (optional, non-breaking, but recommended).** The
rail changes the fee and the rate, so passing `send_payment_type` / `send_payment_code` there
prices the collection leg on the rail actually charged. Doing so **locks the quote to that rail**:
send inherits it (you may then omit both on send), and sending on a *different* rail returns
`422 QUOTE_METHOD_MISMATCH` -- request a new quote instead. If you quote without a rail, nothing
is locked and send decides.

**New error codes on send:** `400 MISSING_PAYMENT_METHOD` (no rail anywhere),
`400 INVALID_PAYMENT_METHOD` (not offered for that currency),
`422 QUOTE_METHOD_MISMATCH` (above).

**Also breaking -- same field, same reason:**
- `POST /transactions/bulk` -- `send_payment_type` required, batch-level (every child send uses it).
- `POST /transactions/scheduled` -- `send_payment_type` required. **Existing schedules have no rail
  stored and can no longer run**; cancel and recreate them. A failing run now says so explicitly in
  its notification.

**Behaviour change -- retrying a failed send.** Previously, retrying with the same `Idempotency-Key`
after a failure returned `201` with the original **FAILED** transaction and no `checkout_url`, so a
dead transfer looked like a success (this is what the four "successful" sends in our logs actually
were). Now, if the earlier attempt failed *before any payment order existed* -- no funds collected,
nothing at the provider -- the retry creates a **fresh attempt**. Genuine replays are unaffected:
once a payment order exists, the same key still returns the original transaction.

**Better error, non-breaking.** The provider's order-time contact checks now map to
`422 CONTACT_NOT_VERIFIED` ("Please verify your email address or phone number before sending
money.") instead of a generic "Invalid request parameters." -- expect it if a user's email/phone
isn't verified at the provider.

### 2026-08-27 -- `POST /admin/users/tellers` accepts a role (non-breaking)

You could create a `TELLER` but not a `TELLER_SUPERVISOR`: the role was hardcoded. It now takes an
optional `role`:

```jsonc
POST /admin/users/tellers
{ "first_name": "Ama", "...": "...", "role": "TELLER_SUPERVISOR" }   // optional; default "TELLER"
```

Only `TELLER` and `TELLER_SUPERVISOR` are accepted (anything else -> `400`); the guard is unchanged
(ADMIN or SUPER_ADMIN). The response now also echoes `role`.

!! **`TELLER_SUPERVISOR` currently grants exactly the same access as `TELLER`.** Every route guard
treats the two identically, so promoting someone changes a label and nothing else. Supervisor-only
behaviour (e.g. reviewing another teller's shift variance) does not exist yet -- don't build a UI
that implies it does. Existing tellers can still be promoted with
`PUT /admin/users/{user_id}/role` (SUPER_ADMIN), which force-logs them out.

### 2026-08-29 (frontend-reported fixes: checkout redirect, stuck transactions, contact error)

Three issues were reported against the dev backend. Two were real bugs on our side.

**FIXED -- the checkout no longer returns to the wrong site. Action needed (all apps).**
Nothing ever sent a redirect URL to the payment provider, so after paying, users were returned
to whatever is configured in the provider's dashboard (syka.com) regardless of which app started
the transfer. `POST /transactions/send` now accepts optional **`success_redirect_url`** and
**`failure_redirect_url`** -- pass your own (`http://localhost:3000/payment/complete` in dev, a
deep link on mobile) and the sender comes back to you. Omit them and the new server defaults
(`TRANSFI_SUCCESS_REDIRECT_URL` / `TRANSFI_FAILURE_REDIRECT_URL`) apply; with those unset,
behaviour is exactly as before.
!! **The URL must be on an origin in the deployment's `ALLOWED_ORIGINS` list** -- the same list
that governs CORS. Anything else is rejected with **`400 INVALID_REDIRECT_URL`**, and the
response names the offending origin. An unvalidated post-payment redirect would be a phishing
hand-off at the moment a user is most likely to trust the page, so this is deliberate: ask for
your origin to be added rather than expecting arbitrary URLs to work.
!! The values are snapshotted onto the transaction, so a transfer released from a compliance hold
returns to the destination it was created with, not whatever is configured later.

**FIXED -- transactions no longer stick on PENDING. No action needed.**
Transaction state used to advance *only* on an inbound webhook. A webhook cannot reach
`localhost`, so a paid transfer in local development stayed PENDING forever; in production any
lost or delayed webhook did the same. `GET /transactions/{reference}` and
`GET /transactions/{reference}/tracking` now **ask the provider for the real state** before
responding and apply whatever it reports -- so polling the transaction after paying advances it
with no webhook at all. A background sweeper also picks up transfers nobody is looking at.
!! The check is throttled to roughly once per 20 seconds per transaction, so polling faster than
that returns the last known state. It is best-effort: an unreachable provider returns the
current state rather than an error.

**Changed: `CONTACT_NOT_VERIFIED` now says whose verification is missing.**
This error is the **payment provider's** contact check, not Syka's -- a user who is
`email_verified: true` and `phone_verified: true` with us can still hit it. The old message told
them to verify an email they had already verified, which sent them in circles. The message now
names the provider, and the error `details` carry `provider_code`, `contact` (`email`/`phone`)
and `verified_by: "provider"` so support can see exactly what was rejected.
!! **SUPERSEDED 2026-08-30.** This section said the state was unsatisfiable. It is not -- TransFi
emails the customer a verification link that is valid for ten minutes. See the entry at the top of
this file.

**Fixed: KYC approved at tier 0.** A `kyc_success` arriving with no matching pending application
approved the status but left `kyc_tier` at 0 (visible on at least one live account). The tier now
falls back to the level of the user's most recent application. Where there is genuinely no
application on record the tier is still left alone -- guessing would grant limits with no evidence
-- and an admin can set it via `PUT /admin/users/{user_id}/kyc-tier`.

### 2026-08-15 (Wave 3 -- merchant / channel-partner network, 43 new endpoints)

The whole referral-network product surface: merchants, the commercial-partner CRM,
the onboarding pipeline, and commissions.

**Before you build against these, understand attribution.** Nothing linked a customer to
the merchant that referred them, so this wave added it. A customer gets a
`channel_partner_id` either by entering a partner's **referral code** or via
`PUT /admin/users/{user_id}/channel-partner`. That attribution is then **copied onto every
transaction at creation time**. It is a snapshot, not a live lookup -- so reassigning a
customer, or ending a partner relationship, never rewrites commission already earned or a
statement already issued. Expect all the per-partner views to be empty until customers are
attributed.

**New (non-breaking): merchants -- `/admin/merchants/*` (15).**
`GET`/`POST ""`, `GET /{id}`, `GET /{id}/{clients,transactions,commission,performance,training}`,
`PUT /{id}/{status,commission-rate,tier}`, `POST /{id}/{commission/pay,message,checkin,report}`.
!! Merchants and commercial partners share ONE collection discriminated by `kind`, so a
commercial partner's id **404s** on `/admin/merchants/*` and vice versa. Use the right tree.
!! A merchant is created `pending` and **earns nothing** until moved to approved or active --
so a mistyped commission rate cannot start paying out. Status moves are guarded
(422 `INVALID_STATE_TRANSITION`); terminated is final.
!! `tier` is a commercial label for reporting. It does **not** change what a merchant earns --
that comes from `/commission-rate`. Change both if a tier is meant to carry a different rate.

**New (non-breaking): applications -- `/admin/merchants/applications/*` (11).**
`GET ""`, `GET /stats`, `GET /{id}`, `POST ""`, `PUT /{id}/{background-check,interview}`,
`POST /{id}/{interview/schedule,documents/request,toolkit,approve,reject,onboard}`.
Stage flow: `submitted -> background_check -> interview -> documents -> approved -> onboarded`,
with `rejected` reachable from any live stage. Skipping ahead is a 422.
!! **The background check is manually recorded, not automated.** `pep`, `sanctions` and
`adverse_media` record what a *reviewer* checked -- we have no screening vendor connected.
Do not present these as system-verified.
!! **Approve != onboard.** Approving marks the decision; `POST /onboard` creates the partner,
issues credentials and schedules the first check-in. `onboard` returns a **one-time**
`temp_password` that is never retrievable again.
!! `PUT /background-check` is a partial update -- omitted checks keep their existing result.
`PUT /interview` **replaces** the checklist, so send the whole list.
!! `POST /toolkit` deliberately does not move the stage.

**New (non-breaking): commercial partner CRM -- `/admin/channel-partners/*` (11).**
`GET`/`POST ""`, `GET /onboarding`, `GET /{id}`, `GET /{id}/{customers,transactions,payments,performance}`,
`GET`+`POST /{id}/documents`, `PUT /{id}/status`.
!! **This is NOT `GET /admin/partners`.** That path already exists and means the *technical*
registry of payment providers we integrate with. This is the commercial relationship CRM.
!! Document downloads are **presigned URLs valid 15 minutes** -- the bucket is private, so do
not cache or share them. Uploads accept PDF/JPEG/PNG/Word/Excel only, max 10 MB.

**New (non-breaking): commissions -- `/admin/commissions/*` (4).**
`GET ""`, `GET /summary`, `POST /{id}/mark-paid`, `POST /statement`.
!! **Named commissions, not payouts.** "Payout" already means the money-movement leg of a
remittance in this API; overloading it would be a production misunderstanding.
!! **Commission is a share of OUR platform fee**, never of the transfer amount and never of
the provider's fee. Rates are decimal fractions -- `"0.20"` is 20% *of our fee*.
!! `mark-paid` **records** that finance sent money; it does not move money. It is idempotent,
and only a `pending` payout can be settled.
!! Paying a merchant claims their outstanding accruals **atomically**, so two admins clicking
at once cannot double-pay -- the second gets 422 `NOTHING_TO_PAY`.
!! `total_outstanding` should match the commission-payable balance in the ledger. A persistent
divergence means an accrual posted without its ledger pair, and is worth investigating.

**New (non-breaking): attribution -- `PUT /admin/users/{user_id}/channel-partner` (1).**
Links or clears a customer's referring partner. Send an empty `channel_partner_id` to clear.
!! Affects **future transactions only**, per the snapshot rule above.

**New (non-breaking): `?channel_partner_id=` on `GET /admin/transactions`** -- the same data as
`/admin/merchants/{id}/transactions`.

**New: merchant app context.** `app_context: "merchant"` with roles `MERCHANT_STAFF` and
`MERCHANT_MANAGER` now exist, and `POST /login` accepts `"merchant"`. Onboarding provisions a
manager account.
!! ~~**These accounts can authenticate but reach no routes**~~ -- **SUPERSEDED (2026-08-29).**
`/api/v1/merchant/*` IS built and mounted: 41 endpoints, see Part 19. A merchant login screen is
safe to ship. (The text above is kept as a dated record of what was true on 2026-08-15.)
!! `GET /admin/config/roles` now includes both merchant roles with an **empty** permission list,
which is accurate: they have no reachable routes yet.

### 2026-08-15 (KYC recovery fix + Wave 2 analytics -- 11 new endpoints)

**FIXED -- interrupted KYC no longer strands the user. Action needed (user app).**
Reported by the mobile team: start verification, close the tab, and you could never
start again. Confirmed and fixed. The cause: `kyc_status` was set to `in_progress` the
moment we handed you the verification link -- before the user had done anything -- and was
only ever cleared by a completion webhook. Abandon the flow and no webhook ever fires, so
the account stayed `in_progress` forever: re-initiating returned `409
KYC_ALREADY_IN_PROGRESS` and `POST /kyc/resubmit` returned `422 NOTHING_TO_RESUBMIT`.
The same one-way door explains the *"completed but still showing in progress"* reports --
nothing ever asked the provider, so a lost or delayed webhook was indistinguishable
from an abandoned session.

`POST /kyc/tier{N}/initiate` and `POST /kyb/*/initiate` now **resume instead of refusing**:
- **A live session returns `200` with the SAME `verify_url` and `"resumed": true`.** No new
  provider session is created -- just reopen the link. *Handle this: it is now a normal
  success, not an error.*
- If the session looks stale we ask the provider for the real state and adopt it, then
  start a fresh session if the provider says a retry is allowed.
- Only genuinely final states refuse: `422 KYC_NOT_RETRYABLE` (declined, with
  `details.reject_labels` explaining why) and `409 KYC_UNDER_REVIEW` (documents submitted,
  a human is deciding). **`409 KYC_ALREADY_IN_PROGRESS` is gone** -- delete any handling for it.

`POST /kyc/resubmit` no longer requires a rejected verification; it accepts any
non-final state and delegates to the same logic. `422 NOTHING_TO_RESUBMIT` is gone.

**Changed (non-breaking): `GET /kyc/status` reconciles and gained four fields.**
When we still believe a verification is running, this endpoint now asks the provider for
the truth (throttled to once per 20s, best-effort -- an unreachable provider never breaks
the screen). New fields:
- `resume_url` -- the still-valid link when a session was started but not finished. **Use
  this to offer "continue verification"** instead of a dead-end status screen.
- `can_retry` -- whether starting a new verification is allowed right now.
- `provider_status` -- the provider's own state. Diagnostic; drive UI off `kyc_status`.
- `reject_reasons` -- e.g. `BAD_SELFIE`, `AGE_REQUIREMENT_MISMATCH`, so you can tell the
  user what to fix.

**New (non-breaking, admin): `POST /admin/kyc/users/{user_id}/reset`.** Manual escape hatch
for a wedged verification. Refuses with `422 KYC_ALREADY_APPROVED` for a verified user.
Rarely needed now that the user-facing flow self-recovers.

**New (non-breaking, admin): revenue analytics.** `GET /admin/revenue/{summary,by-source,trend,by-country,by-partner,top-customers}`.
All accept `period=today|week|month|90d|year|all` (default `month`) or explicit `from`/`to`;
`trend` also takes `granularity=day|week|month`.
!! **Read the revenue model before wiring these up.** `gross_revenue` is our platform fee
(explicit fee + FX markup). `provider_cost` is what the payment provider charges **us** --
in `by-source` it is flagged `is_cost: true` and must be **subtracted**, never summed with
the other lines. `net_revenue` is already computed for you. `treasury_management` is always
zero (we hold no customer balances, so there is no treasury product to earn on). Only
COMPLETED transactions count. All amounts are decimal **strings** in USDC.
!! `by-partner` returns exactly one row today -- all traffic routes through a single partner.
!! `trend` **omits empty buckets**; plot against the returned dates, don't assume a
contiguous range.

**New (non-breaking, admin): treasury analytics.** `GET /admin/treasury/{fx-activity,cash-flow,transactions}`.
!! These show **flow, not balances**. Per-chain stablecoin balances and per-partner-bank
fiat balances need custody and partner data we don't hold -- see "Needs a third-party
provider". The live provider float remains at `GET /admin/transfi/balance`.
!! **`cash-flow` net will be ~0 and that is correct**, not a bug: every completed transfer
passes value straight through, so inflow and outflow track each other and the margin
appears under revenue. A persistently non-zero net means stranded value worth investigating.
!! `fx-activity`'s `spread_captured` counts only rate-haircut pricing, so it never
double-counts an explicit fee already reported under revenue.

**New (non-breaking, user app): `GET /analytics/spending?month=YYYY-MM`.** The signed-in
user's completed transfers for a month, grouped into spending categories with each
category's share, largest first. Categories come from the same purpose-code mapping as the
transaction list and `GET /config/purpose-codes`, so a badge and this breakdown cannot
disagree. Defaults to the current month.
!! Amounts are in the **settlement currency (USDC)**, not the send currency -- a month may
mix several send currencies, which cannot be added together.

**Changed (admin UI menus): `/admin/users/*` role guards were re-tiered.**
- **FINANCE_ADMIN can now reach** the user list, user detail, notes (read), activity,
  financial summary, teller shifts and teller transactions. It previously got `403` on all
  of them -- including the finance-facing financial summary -- while still being able to
  export every user's PII via `GET /admin/reports/users` and see them in `GET /admin/search`.
  That was an inconsistency, not a boundary.
- **SUPPORT_AGENT no longer reads** `/screening` or `/reviews` -- compliance case data. Both
  shipped on 2026-08-07, so nothing should depend on them yet. Support **keeps** the status
  change (freezing an account on a fraud report stays a tier-1 action).
- `GET /admin/config/roles`: `users.notes` split into **`users.notes.read`** and
  **`users.notes.write`** (they now differ by role), and **`users.screening`** added.
  That endpoint also shipped on 2026-08-07, so no client should be pinned to the old codes.

### 2026-08-07 (Wave 1 from the "Missing Endpoints" list -- 22 new endpoints)

> **Read [Endpoints You Already Have](#endpoints-you-already-have) first.** Of the 142 endpoints in
> `Syka Missing Endpoint.pdf`, **~23 already exist** under paths you may not know about, **~26 need a
> third-party provider** we have not selected, and the rest need a new product model. This release
> ships the 22 that extend what already existed.

**Changed: `GET /transactions` now actually applies `status` for every role -- action needed if you pass it.**
`status` was accepted and then **silently ignored** for non-teller callers, so a request that sent it
got *everything* back. It now filters. If your client was passing `status` and relying on getting the
full list, either drop the param or pass it deliberately. No change for teller callers (already
honoured). *Behaviour-changing, not breaking.*

**New (non-breaking): `GET /transactions` filtering.** Added `type`, `currency` (matches send **or**
receive), `direction`, `category`, `start_date`, `end_date`, `search` (reference or recipient name,
max 64 chars). Dates accept `YYYY-MM-DD` or RFC3339; a bare `end_date` covers the whole day. Bad
values are a `400`, not an empty list.

**New (non-breaking): extra fields on every transaction object.** `fee` (our platform fee, send
currency), `total_cost`, `purpose_code`, `category`, `direction`, `recipient_name`. History rows can
now show what a transfer cost without a second call.
!! **`direction` caveat -- do not build a money-in/money-out chart on it yet.** A transaction has one
user-linked party (the sender); the recipient is an encrypted snapshot, not a Syka user. So today
`ONRAMP` is the only `credit` and everything else is a `debit`. It becomes meaningful when inbound
remittances to Syka users are modelled.

**New (non-breaking): `category` on `GET /config/purpose-codes`.** Twelve stable buckets
(`family_support`, `business`, `bills_utilities`, `education`, `healthcare`, `travel`, `housing`,
`investment`, `taxes_government`, `gaming`, `financial_services`, `other`). Same mapping powers the
transaction `category` field, so the dropdown and the badge cannot disagree.

**New (non-breaking): `GET /exchange-rates` rate-board mode.** Pass `base` + `quotes=USD,EUR,GBP`
(max 8) + optional `amount` (default 1000) to price several corridors at once. Returns
`{base_currency, amount, rates[], as_of}`. **The single-pair contract is untouched** -- keep sending
`send_currency`/`send_amount`/`receive_currency` and nothing changes.
!! In board mode **each entry may carry its own `error` object instead of amounts** while the others
succeed. Always check per entry: corridors with no payment methods configured (most of them today)
return `NO_PAYMENT_METHODS_AVAILABLE` there rather than failing the whole response.

**New (non-breaking): post-login email verification.**
`POST /users/me/email/verify` sends a 6-digit code to the signed-in user's address (this is also the
**resend** path -- there wasn't one) and `POST /users/me/email/confirm {otp}` confirms it, flipping
`email_verified` on `GET /users/me`. `422 EMAIL_ALREADY_VERIFIED` / `422 EMAIL_NOT_SET`.
!! OTP endpoints share **one bucket of 3 per 10 minutes** per IP+user across the whole API, so a user
who just did SMS-2FA or a password reset may hit `429` here.

**New (non-breaking): spreadsheet bulk payments.** Four-step flow, all corporate-only:
1. `GET /transactions/bulk/template?format=xlsx|csv` -- download the template (a **file**, not JSON).
2. `POST /transactions/bulk/upload` -- multipart `file` (.xlsx/.csv, <=2 MB, <=200 rows) -> `upload_id`
   plus parsed rows with their real spreadsheet row numbers. Nothing is sent.
3. `POST /transactions/bulk/validate {upload_id}` -- each row comes back `matched` (has a
   `beneficiary_id`), `unmatched` or `invalid` (with a specific `error`).
4. `POST /transactions/bulk {upload_id, send_currency, receive_currency, purpose_code,
   send_payment_type}` -- the **existing** send endpoint, now accepting `upload_id` instead of
   `items`. `send_payment_type` is required and applies to the whole batch (see the 2026-08-27
   change-log entry).

!! **Account names always come back `name_verification: "unverified_name"`.** Confirming a name
against the bank needs a third-party verification service that is not connected -- we will not claim a
name was verified when it wasn't.
!! **Unmatched rows are not auto-created as beneficiaries** (an unverified account number silently
becoming a saved payee is a fraud vector). Save them with `POST /beneficiaries`, then re-validate.
Submitting an upload with any unresolved row returns `422 UNRESOLVED_ROWS` listing the row numbers --
a payee is never silently dropped from a payroll run.
!! Uploads are held **24 hours** and are scoped to the uploading user; after that, upload again.
`POST /transactions/bulk` still accepts `items` exactly as before.

**New (non-breaking): PDF output.** `GET /transactions/{reference}/receipt?format=pdf` returns a
branded PDF (file download, not the JSON envelope); default is still JSON. The five
`/admin/reports/*` streams and `POST /admin/reports/generate` also accept `format=pdf`.
!! PDF is for printing, not bulk data: over 5,000 rows returns `422 REPORT_TOO_LARGE_FOR_PDF` -- use
`xlsx`. PDFs use Latin-1 core fonts, so characters outside that range render as `?`.

**New (non-breaking, admin): per-user 360 views.** All under `/admin/users/{user_id}` -- note the param
is **`user_id`**, matching the existing routes in that group:
- `GET .../financial-summary` -- counts by status, volume and fees **per currency** (send amounts are
  denominated in their own currency and are never summed across currencies), plus
  `lifetime_volume_settle` in USDC, and tier limits with 24h/month usage.
  !! `limits.enforced` is `false`: tier limits are **display-only**, nothing on the send path checks
  them. Do not present them as enforced.
- `GET .../activity` -- the admin view of the user's activity feed.
- `GET .../reviews` + `POST .../reviews` -- periodic compliance reviews, with `next_scheduled_date`
  and a `review_due` flag (a never-reviewed user reports as due). POST is ADMIN / SUPER_ADMIN /
  COMPLIANCE_OFFICER.
- `GET .../teller-shifts` and `GET .../teller-transactions` -- admin visibility into a teller's work.
  `422 NOT_A_TELLER` for non-teller accounts.
- `GET .../screening` -- persisted internal-watchlist screening history.
  !! Internal watchlist **only** -- regulated sanctions/PEP screening is TransFi's and is not mirrored
  here. !! Teller-assisted sends do not run the compliance hook, so walk-in customers show only
  manual screens.

**New (non-breaking, admin): staff & RBAC.**
- `GET /admin/config/roles` -- every role by app context, with label, description and permissions,
  plus a `permission_catalogue` legend. !! `permissions` is **advisory**: route-level role guards are
  the only enforcement.
- `POST /admin/users/staff` (SUPER_ADMIN) -- create ADMIN / COMPLIANCE_OFFICER / FINANCE_ADMIN /
  SUPPORT_AGENT. Returns a **one-time** `temp_password`. SUPER_ADMIN cannot be created here.
  To **list** staff, use the existing `GET /admin/users?account_type=admin`.
- `PUT /admin/users/{user_id}/role` (SUPER_ADMIN) -- `{role, reason}`. !! **Every session and refresh
  token for that user is revoked immediately** and their current access token stops working on the
  next request; they must sign in again. Refusals: `403 CANNOT_MODIFY_SELF`,
  `422 ROLE_CONTEXT_MISMATCH` (cross-app-context moves are not supported), `422 LAST_SUPER_ADMIN`,
  `422 ROLE_UNCHANGED`.

**New (non-breaking, admin): alerts & search.**
- `GET`/`PUT /admin/notification-preferences` -- the signed-in admin's own event-alert toggles. The
  GET ships a `catalogue` so you render labels from the API, never hardcoded. PUT is **partial**:
  omitted channels/alerts/fields are untouched. !! Stored and returned, but **no alert emitters exist
  yet** -- toggling one has no delivery effect today.
- `GET /admin/search?q=` -- cross-entity search (users, transactions by reference, beneficiaries,
  compliance cases). Min 2 chars, `limit` per section (default 5, max 20). !! A section that fails or
  times out returns an **empty array and is named in `sections_failed`** -- that is not the same as
  "no matches". `sections_omitted` names sections your role cannot see (compliance cases are hidden
  from SUPPORT_AGENT and FINANCE_ADMIN). Bank details are not searchable (payout details are
  encrypted).

**New (non-breaking, admin): `?teller_id=` on `GET /admin/transactions`** -- same data as
`/admin/users/{user_id}/teller-transactions`.

**Fixed: user search no longer 500s on punctuation.** `GET /admin/users?search=` put the raw term
into a regex, so a `(` was a `500` and a crafted pattern was a denial-of-service. Search input is now
escaped everywhere.

### 2026-07-11 (typed payout_details, teller transaction list, CAD corridor error)

**Changed: `payout_details` fields are now TYPED -- action needed (teller + user apps, bank payout corridors).**
`payout_details` (on `POST /teller/transactions/create` and `POST /transactions/send` / beneficiaries) is
no longer a flat string->string map. Some corridors require **non-string** fields, and the provider rejects
a wrong type. Concretely for **US bank payout (`ach`, `wire`)**:
- `bankAddress` must be an **object** -- `{ "street1": "...", "street2": "...", "city": "...", "state": "...",
  "postalCode": "...", "country": "US" }` (was a string -> `400 INVALID_REQUEST`,
  `invalid_fields: [destination.additionalPaymentDetails.bankAddress]`).
- `invoiceIds` must be an **array of strings** -- `["1"]` (was `"1"` -> same 400).
- All other US fields (`accountNumber`, `routingNumber`, `accountType` = `checking|savings`, `bankName`,
  `firstName`, `lastName`, `city`, `state`, `postalCode`, `street`, `email`) stay strings.
**How to build the form correctly:** `GET /config/payment-methods` now returns a typed **`fields`** array
alongside `required_fields`. Each entry has `name`, `type` (`string|number|boolean|array|object`), optional
`enum` (allowed values, e.g. `accountType`), `items` (element type when `array`), and `fields` (sub-fields
when `object`, e.g. `bankAddress`). Drive the beneficiary form and the JSON types you submit from this -- do
not hardcode. **Migration:** if you previously sent `bankAddress`/`invoiceIds` as strings, switch to
object/array; string-only corridors (Interac email, mobile money, IBAN) are unaffected.

**Changed: `GET /transactions` is role-aware for tellers -- non-breaking (fixes empty list).**
For a **TELLER / TELLER_SUPERVISOR**, `GET /transactions` now returns the transactions the teller
**processed** (teller-assisted sends, `teller_id` scope), newest first, and accepts an optional `status`
filter. Previously it was sender-scoped and always empty for a teller (the customer is the sender of
record). No change for user/mobile callers (still their own sends).

**New (non-breaking, teller app): `GET /teller/transactions`.**
Explicit teller-scoped list of the transactions this teller processed (same data as the role-aware
`GET /transactions` above). Query: `page`, `limit`, optional `status`. Prefer this in the teller app.

**Changed: unsupported payout corridor now returns 422, not 503 -- non-breaking (better UX).**
`GET /config/payment-methods?direction=withdraw&currency=<X>` for a currency the provider has **no payout
methods** configured for (e.g. **CAD** today) now returns **`422 UNSUPPORTED_CORRIDOR`** (was `503
PROVIDER_ERROR`). Show a "this destination isn't available yet" state on 422. (CAD specifically is pending
provider-side enablement -- a config action, not a code fix.)

### 2026-07-09 (amount basis send/receive, honest provider fee, prefunding admin ops)

**Changed: quotes/teller-send can now be priced by SEND or RECEIVE amount -- action needed (user + teller apps).**
- **User quote (`POST /transactions/quote`):** now takes **exactly one** of `send_amount` OR
  `receive_amount` (both are optional individually; sending neither or both -> `400 INVALID_AMOUNT`).
  `receive_amount` prices so the recipient receives exactly that (reverse FX). `send_amount` behaves as
  before. **If you always sent `send_amount`, nothing breaks** -- just keep sending it.
- **Teller assisted-send (`POST /teller/transactions/create`):** new fields **`amount` + `amount_type`**
  (`"send"` = cash collected in `send_currency`; `"receive"` = what the recipient gets, in
  `receive_currency`). The old **`amount_received` is DEPRECATED** but still accepted (always treated as a
  SEND amount) -- migrate to `amount` + `amount_type`. NOTE: `amount_received` was always a *send* amount
  despite its name; if your UI labelled it "recipient receives", switch to `amount_type: "receive"`.

**Changed: `provider_fee` on a quote is now the honest TOTAL (both legs) -- non-breaking but read the note.**
`provider_fee` previously showed only the payout-leg fee; it now covers **payin + payout**, expressed in
the **send currency**. New fields: `provider_fee_payin` (send ccy) and `provider_fee_payout` (receive ccy).
`fee`/`platform_fee` (our fee) are unchanged. All provider fees are netted into the amounts -- shown for
transparency, never added on top.

**New (non-breaking, admin app): TransFi treasury ops.**
- `GET /admin/transfi/balance?currency=USDC` -- our prefunding/MCA balance (available prefunding,
  collections, payouts, unsettled) per currency. Any admin role.
- `POST /admin/transfi/prefund` -- top up the prefunding balance payouts draw from, via a **fiat_prefund**
  (fiat funding -> stablecoin float). Body: `{amount, source_currency?, dest_currency?, payment_code?,
  payment_type?, source_details}` -- defaults `source_currency=USD`, `payment_code=ach`,
  `payment_type=bank_transfer`, `dest_currency=USDC`; `source_details` supplies the funding account's
  `email` + bank fields (`accountNumber`, `routingNumber`, `accountType` = `checking|savings`).
  Super-admin / finance-admin only. (Verified in sandbox: a **crypto_prefund** completes but does NOT
  credit the payout balance -- only **fiat_prefund** does, so we use fiat_prefund. In sandbox the balance
  lands after you simulate the returned order to `completed`.)
- `POST /admin/transfi/simulate-order` `{provider_order_id, status, error_code?}` -- **sandbox only**
  (403 `SIMULATION_DISABLED` in prod); drives an order/prefund to a status and fires its webhook.
  Super-admin only. Use it to complete a prefund (`completed`) or settle a payout (`fund_settled`) E2E.

### 2026-07-07 (purpose_code must be a valid value -- fixes teller-send/send 503)

**Fixed: sends failed with `503 "Payment provider error: Validation error"` -- action needed (all apps).**
`POST /teller/transactions/create`, `POST /transactions/send`, and the scheduled/bulk send endpoints
were forwarding whatever `purpose_code` you sent straight to the payment provider. Values like
`"services_payment"` (and the old doc example `"family_support"`) are **not** accepted by the provider,
so the order was rejected and surfaced as a confusing `503 PROVIDER_ERROR`.

- **New endpoint (non-breaking): `GET /config/purpose-codes`** (public, no auth) -- returns the list of
  valid purpose codes as `[{ "code": "...", "label": "..." }]`. **You MUST populate the purpose dropdown
  from this endpoint and send the chosen `code` as `purpose_code`.** Do not hardcode/guess values.
  Common ones: `friends_and_family_transfer`, `household_support`, `low_value_remittance`,
  `salary_payment`, `vendor_payment`, `service_charges`, `other`.
- **Behaviour change:** an invalid `purpose_code` now returns **`400 INVALID_PURPOSE_CODE`** *before* we
  call the provider (message points you to `GET /config/purpose-codes`), instead of a `503`.
- **Behaviour change (from -> to):** if the provider rejects any other field, the error is now
  **`400 INVALID_REQUEST`** (was `503 PROVIDER_ERROR`) with `error.details.invalid_fields: [...]`
  naming the offending field(s). Treat `400 INVALID_REQUEST` as "fix the request", not "retry later".

### 2026-07-04 (KYC-initiate fix + teller/admin user editing)

**Fixed: KYC/KYB initiate was failing with "Invalid request parameters" -- behaviour fix (all apps).**
Every KYC-initiate call (`POST /kyc/tier1..4/initiate`, `POST /kyc/resubmit`, and
`POST /teller/customers/{id}/kyc/initiate`) was returning `503 PROVIDER_ERROR`
`"Payment provider error: Invalid request parameters"` for anyone whose payment-partner user already
existed. Cause: the partner requires a `redirectUrl` on its KYC endpoints and we weren't sending one.
The backend now always sends a configured default, so **no frontend change is required** -- these
endpoints just work now. **Optional (non-breaking):** you may pass a JSON body
`{ "redirect_url": "<https URL or deep link>" }` on any KYC-initiate call (and `redirect_url` alongside
`level` on the teller initiate) to control where the user lands after finishing the hosted KYC flow;
omit it to use the server default.

**New: admin can edit a user -- non-breaking (admin app).**
`PUT /admin/users/{user_id}` -- edit a user's identity/contact/address. Body (all optional, partial
update): `first_name`, `last_name`, `email`, `phone` (E.164, or local when `country_code` is set),
`country_code` (ISO-alpha2), `dob` (YYYY-MM-DD), `gender`, `country`, `address{street,city,state,
postal_code,country}`, and for corporate accounts a `corporate{...}` block (company name/reg/addresses).
Returns the updated user detail. `409` if the new email/phone belongs to another account. Admin/super-admin only.

**UPDATED 2026-09-20.** The body also takes `id_type`, `id_number`, `id_expiry`, `id_country`,
`nationality` and `place_of_birth` -- and changing ANY identity field now requires `reason`
(`400 REASON_REQUIRED` without it). On a verified account the change also pauses that person's
sending until a compliance officer clears it with
`POST /admin/users/{user_id}/identity-review/clear`. See the change-log entries at the top.

**New: teller can edit a customer -- non-breaking (teller app).**
`PUT /teller/customers/{id}` -- edit a teller-created customer's identity/contact/address. Same optional
fields as above (`first_name`, `last_name`, `phone`, `country_code`, `email`, `dob`, `street`, `city`,
`state`, `postal_code`). Only accounts the teller created (individual, teller-assisted) are editable --
others return `403 CUSTOMER_NOT_EDITABLE`. `409` on a duplicate email/phone. Returns the updated customer.

**UPDATED 2026-09-20.** On a VERIFIED customer, `first_name`, `last_name`, `dob` and the country
are locked: changing them returns `422 IDENTITY_LOCKED` (an unchanged value is fine, so sending the
whole form still works). Contact details and the address stay editable. The customer detail carries
`identity_locked` and `locked_fields`.

### 2026-06-25 (avatar fix + address autocomplete)

**Avatar URL is now a short-lived signed URL -- behaviour change (all apps).** Uploaded avatars were
returning a permanent S3 URL that 403'd (the bucket is private -- shared with KYC docs). `avatar_url` (from
`POST /users/me/avatar` and `GET /users/me`) is now a **presigned URL that expires (~1h)** and loads
directly in an `<img>`. **What to do:** use `avatar_url` as-is; don't cache it long-term -- **re-read the
profile to get a fresh URL** when it expires. (No 403 anymore.)

**New: address autocomplete -- non-breaking (all apps).**
`GET /config/address/autocomplete?input=<text>&country=<ISO-alpha2>` returns address **suggestions** from
the financial partner so the user can pick a **resolvable** address (a hand-typed address often fails the
partner's validation at KYC). Authenticated, any role. `input` is required. Response items: `place_id`,
`description`, `main_text`, `secondary_text`. **What to do:** call as the user types the address; on
select, populate the profile address (`street` ~= `main_text`, `city/state` from `secondary_text`) and have
the user confirm `postal_code`. A validated address is what lets KYC pass the address-validation step.

### 2026-06-25 (payment methods endpoint)

**New: live payment-methods config -- non-breaking (all apps).**
`GET /config/payment-methods?direction=deposit|withdraw&currency=GHS&user_type=individual` returns the
payment methods the financial partner offers for a corridor, **including each method's `required_fields`**
-- use those to build the beneficiary/payout form dynamically (instead of hardcoding corridor fields).
Authenticated, callable by **any** role (mobile / teller / admin). `direction` is required; `currency`
and `user_type` are optional. Response items: `code`, `name`, `type`, `logo_url`, `min_amount`,
`max_amount` (decimal strings), `required_fields`. Cached ~1h. If the partner has nothing configured for
the corridor you'll get `422` (`code: PROVIDER_ERROR`) -- that's a merchant-config state on the partner
side, not a client error.

### 2026-06-24 (production bug fixes)

**KYC now works end-to-end -- but needs a complete profile (all apps).** `POST /kyc/tier{1..4}/initiate`
(and teller `POST /teller/customers/{id}/kyc/initiate`) previously failed with a `503`/opaque error
because the financial partner (TransFi) requires a **residential address** + **phoneCode** that we
weren't sending. We now send them. **What to do:** ensure the user has completed their profile
**address** (street/city/state/postal_code) and DOB before calling KYC. If anything is missing the
endpoint returns a clear `422 PROFILE_INCOMPLETE` whose message lists exactly what's needed -- surface it.
(No gender-picker change needed: keep sending any of `male|female|other|prefer_not_to_say` -- the backend
now maps these to what the partner accepts, so all selections work for KYC.)

**Teller create-customer accepts DOB + address -- non-breaking (teller).** `POST /teller/customers` now
takes optional `dob` (YYYY-MM-DD), `street`, `city`, `state`, `postal_code`. They're optional at
creation but **required before that customer can be KYC-verified** -- collect them in the teller form so
teller-initiated KYC works.

**2FA login: cleaner error when the authenticator can't be verified -- behaviour change (all apps).**
`POST /auth/login/2fa` with `method=totp` used to return a `500` ("2FA secret error") if the stored
secret couldn't be read. It now returns **`401 TWO_FA_UNAVAILABLE`** with guidance to sign in with a
**backup code** and re-enrol. **What to do:** handle `TWO_FA_UNAVAILABLE` by offering the backup-code
flow (`method=backup_code`) and prompting the user to set up 2FA again. (Disabling 2FA now also works
with just the password when the secret is unrecoverable, so a locked-out user can recover.)

### 2026-06-17 (audit fixes)

**Request validation is now ENFORCED -- behaviour change (all apps).** Input validation rules
(required fields, enum/`oneof` values, currency `len=3`, password strength, min/max) were previously
declared but **not actually applied**; malformed request bodies that used to be silently accepted now
return **`400`** (standard error envelope, `code: VALIDATION_ERROR`). **What to do:** ensure request
bodies match the documented schema -- send all required fields, valid enum values, 3-letter currency
codes, and conforming passwords. This affects **every** POST/PUT with a JSON body.

**Bulk / payroll is now ASYNCHRONOUS -- behaviour change (admin/corporate).**
`POST /transactions/bulk` now returns **immediately** with the batch in status **`processing`** and
every item **`pending`**; child transactions (and their `checkout_url`s) are created in the background.
**What to do:** poll `GET /transactions/bulk/{reference}` until the batch status becomes
`created` | `partial` | `failed`, and read each item's `status` / `child_ref` / `checkout_url` as they
fill in. Two line-items to the **same beneficiary** now correctly create **two** child transactions
(previously the second was dropped).

**Compliance hold can now be cleared -- behaviour change (admin).** Releasing a transfer that the
send-path compliance hook placed `ON_HOLD` (`POST /admin/transactions/{reference}/release`) now
**creates the payin + checkout** so the sender can pay (previously such a transfer was stuck). Treat a
released hold as a normal `PENDING` transfer awaiting checkout.

**New compliance endpoints -- non-breaking (admin).** `GET /admin/compliance/risk/{user_id}` and
`PUT /admin/compliance/risk/{user_id}` (body `{ "risk_level": "LOW|MEDIUM|HIGH|VERY_HIGH", "notes": "" }`)
-- read / override a user's AML risk profile (compliance officer / admin / super-admin).

### 2026-06-16 (completion wave)

**Communications -- behaviour change (all apps).** OTPs, verification codes, password-reset
codes, the welcome email, and teller "account-claim" notifications are now **actually delivered**
out-of-band (email via SendGrid, SMS via Twilio) in addition to in-app notifications. Delivery is
env-gated: when provider credentials are unset it silently no-ops (and dev still returns `dev_otp`
+ logs the code outside production). **Frontend: nothing required** -- codes now arrive by SMS/email
as expected; keep handling `dev_otp` in dev. Payout **recipients who are not Syka users** are now
notified by SMS/email when a transfer completes (where their contact details are in the payout fields).

**New mobile (user app) endpoints -- non-breaking.**
- `POST /transactions/{reference}/cancel` -- cancel a transfer still `INITIATED`/`PENDING` (no funds
  collected) -> status `CANCELLED`. New terminal status `CANCELLED` may now appear in tx lists.
- `POST /transactions/scheduled`, `GET /transactions/scheduled`, `DELETE /transactions/scheduled/{id}`
  -- schedule one-off / recurring (daily|weekly|monthly) sends to a **saved beneficiary**. NOTE
  (pass-through MVP): at each run the backend creates the transaction and notifies you with a fresh
  **checkout link** -- it cannot auto-charge. Show the user the checkout when the notification arrives.
- `POST /transactions/bulk` (corporate only; needs `Idempotency-Key`), `GET /transactions/bulk/{reference}`
  -- batch/payroll send to multiple saved beneficiaries; each item becomes a child transaction with its
  own `checkout_url` (reported per item).
- `POST /kyc/tier3/initiate`, `POST /kyc/tier4/initiate` -- Enhanced Due Diligence (EDD) tiers.
  `POST /kyc/resubmit` -- re-initiate verification after a rejection.
- `POST /beneficiaries/{id}/verify` -- verify a saved beneficiary (adds `verified`/`verified_at` to the
  beneficiary shape).
- `GET /users/me/activity` -- unified activity feed (recent transactions + notifications).
- Mobile PIN: `POST /auth/pin/set`, `PUT /auth/pin/change`, `POST /auth/login/pin` (PIN login is only
  allowed from a **trusted device** -- see device management).
- Device management: `GET /auth/devices`, `POST /auth/devices/{id}/trust`, `DELETE /auth/devices/{id}`.
- SMS 2FA: `POST /auth/2fa/sms/enable`, `POST /auth/2fa/sms/confirm`; backup codes:
  `POST /auth/2fa/backup-codes/regenerate`.
- Rate alerts: `GET/POST /rate-alerts`, `DELETE /rate-alerts/{id}` -- fire-once FX-rate alerts.

**New teller (desktop app) endpoints -- non-breaking.**
- Customer management: `GET /teller/customers` (search `?q=`), `GET /teller/customers/{id}`,
  `POST /teller/customers/{id}/kyc/initiate`, `GET /teller/customers/{id}/kyc/status`,
  `GET /teller/customers/{id}/transactions`, `GET/POST /teller/customers/{id}/beneficiaries`.
- `POST /teller/quote` (corridor preview), `GET /teller/transactions/{reference}` (lookup/receipt),
  `GET /teller/shifts`, `GET /teller/shifts/{id}`, `GET /teller/office/stats`.

**New admin (web app) endpoints -- non-breaking.**
- `GET /admin/dashboard` (`?period=24h|7d|30d|90d|all`) -- platform metrics.
- Reports: `GET /admin/reports/{transactions|users|revenue|kyc|partner-settlement}?format=csv|xlsx`
  (synchronous stream); `POST /admin/reports/generate` + `GET /admin/reports`, `GET /admin/reports/{id}`,
  `GET /admin/reports/{id}/download` (async via worker).
- Settings/config: `GET/PUT /admin/config/settings` (+ `/{key}`), `GET/POST/PUT/DELETE
  /admin/config/feature-flags` (+ `/{id}/toggle`), `GET/POST/PUT/DELETE /admin/config/countries`,
  `GET /admin/config/fx-markups`.
- Partner/provider config: `GET/POST/PUT/DELETE /admin/config/financial-partners`,
  `.../kyc-providers`, `.../partner-matrix`.
- Compliance: `GET /admin/compliance/alerts` (+ `/{id}`, `/{id}/action`), `GET/POST/DELETE
  /admin/compliance/watchlist`, `GET/POST/PUT/DELETE /admin/compliance/rules`,
  `POST /admin/compliance/screen`, `GET/POST/PUT /admin/compliance/sar`. A new **send-path
  monitoring hook** may now place a transfer `ON_HOLD` (with a compliance case) at creation -- treat
  `ON_HOLD` as "under review".
- Broadcast + templates: `POST /admin/broadcast`, `GET/POST/PUT/DELETE /admin/notification-templates`.
- Audit/security: `GET /admin/audit/security-events`; API keys (super-admin):
  `GET/POST /admin/audit/api-keys`, `DELETE /admin/audit/api-keys/{id}`.
- Offices: `GET/POST/PUT/DELETE /admin/offices`, `POST /admin/offices/{id}/assign-teller`.

### 2026-06-12 (pre-ship hardening)
- **Rate limiting now ENFORCED -- behaviour change (all apps).** Endpoints can now return
  **`429 Too Many Requests`** (standard error envelope, `code: RATE_LIMIT_EXCEEDED`) with
  `X-RateLimit-Limit` / `X-RateLimit-Remaining` / `Retry-After` headers. Limits: login / 2FA /
  forgot-password / reset-password = **5 per 15 min per IP**; OTP steps (`/auth/register/initiate`,
  `/register/verify-otp`, `/register/verify-email`) = **3 per 10 min**; send / onramp / offramp /
  teller send (`POST .../send`, `.../initiate`, `/teller/transactions/create`) = **20 per min per
  user**; all other API endpoints = **100 per min per user/IP**. **What to do:** handle 429 gracefully
  (show "please wait and retry", respect `Retry-After`); don't hammer login/OTP. The TransFi webhook is
  exempt.
- **Failed payout now holds instead of failing -- behaviour change (all apps).** When a transfer's
  payout fails **after** the sender's funds were already collected (remittance payin settled, or teller
  cash taken), the transaction now moves to **`ON_HOLD`** (not `FAILED`) so the held funds are tracked
  and a refund can be actioned. **What to do:** treat `ON_HOLD` on a previously-`PROCESSING` transfer as
  "under review / refund pending", not a hard failure. (A payin/onramp/offramp failure with nothing
  collected still goes to `FAILED` as before.)

### 2026-06-12
- **New mobile endpoints -- non-breaking (mobile).** `GET /transactions/{reference}/tracking` returns an
  ordered lifecycle timeline (created -> collection -> payout -> completed/failed); `GET
  /transactions/{reference}/receipt` returns receipt data for a **COMPLETED** transaction (422 before
  then). See Part 12.
- **New admin endpoints -- non-breaking (admin).** Partner monitoring + corridor config:
  `GET /admin/partners`, `GET /admin/partners/health` (up/degraded/down + latency),
  `POST /admin/partners/{name}/test`; and `GET/POST /admin/config/corridors`,
  `PUT/DELETE /admin/config/corridors/{id}` (corridor matrix for the future routing layer).
- **New admin endpoint -- non-breaking (admin).** `POST /admin/transactions/{reference}/reverse`
  reverses a **COMPLETED** transaction on our books (compensating double-entry ledger + status
  `REVERSED`). TransFi has no programmatic refund, so the actual fund return is a support action; the
  `reason` is recorded. Idempotent. New transaction status `REVERSED` may appear in transaction lists.
- **Teller-assisted send + shift cash reconciliation -- non-breaking (teller).**
  `POST /teller/transactions/create` (needs `Idempotency-Key`; the customer must be KYC-approved; the
  payout is funded from our float) and `GET /teller/transactions/summary` (running cash position).
  `POST /teller/shifts/start` now accepts `opening_float` + `currency`; `POST /teller/shifts/end` accepts
  `declared_close` and returns the computed `expected_close` + `variance`. Creates a new transaction type
  `TELLER_SEND` (also visible in `GET /transactions` / `GET /admin/transactions`). Custodial cash-in/out
  to a wallet is **not** built (deferred). See Part 14.
- **New crypto endpoints -- non-breaking (mobile).** `/onramp/*` (buy crypto with fiat) and
  `/offramp/*` (sell crypto for fiat): `GET .../options`, `POST .../quote`, `POST .../initiate`
  (`Idempotency-Key` header required; KYC-approved users only), and `GET .../{reference}/status`.
  These create new transaction types `ONRAMP` / `OFFRAMP` that also appear in the normal
  `GET /transactions` history. Full walkthrough in **Part 18**.
- **`POST /transactions/quote` & `GET /exchange-rates` -- behaviour change (mobile).**
  From -> To: the `fee` field now reports **our platform fee** -- it previously carried TransFi's
  provider fee. New fields (additive, non-breaking): `platform_fee` (same value as `fee`),
  `provider_fee` (TransFi's fee, informational), and `total_cost` (what the sender pays =
  send amount + platform fee, in the send currency).
  Why: the fee-markup engine now applies our admin-configured markup to every quote.
  Frontend must: display `total_cost` as the amount the sender is charged and `platform_fee` as our
  fee; read `fee` as the platform fee (no longer the provider fee). For an `fx_markup` rule the fee is
  baked into the rate (recipient receives less) and `total_cost` equals the send amount.
- **New admin endpoints -- non-breaking.** `GET/POST /admin/config/fee-rules`,
  `PUT/DELETE /admin/config/fee-rules/{id}`, `PUT /admin/config/fee-rules/{id}/toggle`
  (admin / super-admin / finance roles). Configure fee/markup rules (fx_markup, flat, percentage,
  tiered, combo) at runtime -- no deployment. Replaces the previously-planned `/admin/fee-rules` paths.
- **In-app notifications now fire on real events -- non-breaking (mobile).** Transactions and KYC/KYB
  outcomes now generate in-app notifications, visible via the existing `GET /notifications` feed.
  Events covered: transfer **created** (awaiting checkout), **completed**, **failed**, **on-hold**;
  KYC/KYB **verified**, **unsuccessful**, **in-review**. Frontend must: nothing -- the notifications
  feed simply starts populating; optionally surface a badge/poll. (SMS/email dispatch is still a stub.)
- **`POST /auth/register/personal-info` -- BREAKING (mobile).**
  From -> To: `email` is now a **required** field on this step; the registration flow gained a
  new step and `next_step` changed from `account_type` -> **`verify_email`**.
  Why: TransFi requires a verified email to create the user; we now collect + verify it during signup.
  Frontend must: send `email` in personal-info, then call the new **`POST /auth/register/verify-email`**
  (`{registration_token, otp}`) before `account-type`. In dev the OTP is returned as `dev_otp`.
- **`POST /transactions/send` -- non-breaking (mobile).** Now accepts **`beneficiary_id`** (a saved
  beneficiary) as an alternative to the inline `beneficiary` object. Existing inline payloads still work.
- **New endpoints -- non-breaking.**
  - Mobile: `.../beneficiaries` (CRUD), `.../notifications` (+ `/{id}/read`, `/read-all`, `/preferences`),
    `GET /config/countries`, `GET /config/currencies`, public `GET /exchange-rates` (rate preview),
    `GET /dashboard/user`.
  - Teller: `GET /teller/dashboard`, `POST /teller/shifts/start|end`, `GET /teller/shifts/current`,
    `POST /teller/customers`.
  - Admin: `GET /admin/transactions` (+ `/{reference}`, `/hold`, `/release`),
    `GET /admin/kyc/applications`, `POST /admin/kyc/{id}/approve|reject`,
    `GET /admin/audit/logs`, `GET /admin/audit/failed-logins`, `GET /admin/config/limits`.
- **`POST /webhooks/transfi` -- server-to-server only (no frontend impact).** Signature header corrected
  to `X-Transfi-Hmac-Hash`; now rejects unsigned requests.

> Full request/response shapes for every endpoint above are in the live Swagger
> (`/swagger/index.html`). Detailed prose for the new endpoints is being added to the relevant
> sections of this guide (tracked in the handoff plan).

---

## Key flows

The main journeys, in the order you call the endpoints. Each step names its endpoint; the full
contract of each (every parameter, request field and response code) is in the Endpoint reference at
the end. These flows replace the numbered "Part 1-19" walkthrough of earlier versions of this guide,
which had fallen behind the code.

### Health check: which server am I talking to?

`GET /health` -- at the server root (`https://sandbox.35-174-111-204.sslip.io/health`), not under
`/api/v1`, and needs no sign-in. The sandbox answered this on 2026-11-13:

```json
{
  "status": "ok", "mongodb": "up", "redis": "up",
  "environment": "sandbox", "provider_env": "sandbox",
  "version": "6d68486-dirty+20261113.155659",
  "started_at": "2026-11-13T16:06:30Z",
  "provider": { "name": "transfi", "status": "down", "checked_at": "2026-11-13T16:21:31Z" },
  "providers": [
    { "name": "blinx",   "status": "up",   "checked_at": "2026-11-13T16:21:34Z" },
    { "name": "transfi", "status": "down", "checked_at": "2026-11-13T16:21:31Z" }
  ]
}
```

- `status` is `ok`, or `degraded` with HTTP 503 when the database or Redis is down.
- A payment provider being down never changes the status code: that is not this server being down.
  Each provider is checked every 5 minutes (`unknown` just after a start).
- `environment` is `sandbox` or `production`. Hide sandbox-only controls (such as "simulate") when it
  says `production`.

### Sign-up (user app)

Seven calls. Every answer carries `next_step`: follow it instead of hard-coding the order.

1. `POST /auth/register/initiate` `{phone, country_code, app_context: "user"}` -- `phone` in E.164
   (`+233542848250`) or local form with `country_code`. Sends an SMS code and returns a
   `registration_token` (valid 30 minutes) to send with every later step. On the sandbox the code is
   in `data.dev_otp`.
2. `POST /auth/register/verify-otp` `{registration_token, otp}` -- the SMS code (valid 10 minutes).
3. `POST /auth/register/set-password` `{registration_token, password, confirm_password}` -- at least
   12 characters with an uppercase and a lowercase letter, a digit and a symbol; a password found in
   a known breach is refused.
4. `POST /auth/register/personal-info` `{registration_token, first_name, last_name, email, dob,
   gender}` -- `dob` as `YYYY-MM-DD` (18 or older); `gender` is `male`, `female`, `other` or
   `prefer_not_to_say`; names take letters of any alphabet, spaces, hyphens, apostrophes and full
   stops, but no digits or other symbols. Sends an email code (sandbox: `data.dev_otp` again).
5. `POST /auth/register/verify-email` `{registration_token, otp}` -- the email code.
6. `POST /auth/register/account-type` `{registration_token, account_type}` -- `individual` or
   `corporate`.
7. `POST /auth/register/complete` `{registration_token}` -- activates the account and returns the
   access and refresh tokens with the profile. The user is signed in.

`409 PHONE_TAKEN` or `409 EMAIL_TAKEN` means the account already exists: offer sign-in or "forgot
password". Tellers, merchant staff and administrators cannot sign up: they are created by staff.

### Sign-in, two-factor and tokens

1. `POST /auth/login` `{identifier, password, app_context, device_info}` -- `identifier` is the
   E.164 phone or the email. Without two-factor authentication the answer holds the tokens. With it,
   the answer is `requires_2fa: true`, a `temp_token` (5 minutes) and a `method_hint` (`totp` or
   `sms`).
2. `POST /auth/login/2fa` `{temp_token, code, method}` -- `method` is `totp`, `sms` or `backup_code`.
   Backup codes: 8 per set, each works once, they do not expire, and setting two-factor up again or
   regenerating replaces the whole set.
3. `POST /auth/refresh` `{refresh_token}` -- when a call returns 401. Store both new tokens. One
   refresh at a time (see "Calling the API").

**Staff (admin app) must have two-factor authentication** -- always in production; in the sandbox
only once `STAFF_2FA_REQUIRED` is switched on there. A staff member without it gets no tokens from
step 1: the answer is `two_fa_setup_required: true` and a `setup_token` (15 minutes). Then
`POST /auth/login/2fa-setup` `{setup_token}` returns the QR code (`qr_code`, a data URL) and
`secret`, and `POST /auth/login/2fa-setup/confirm` `{setup_token, code}` turns 2FA on and signs in:
`auth` holds the tokens and `backup_codes` the 8 codes, shown only there. Such accounts cannot turn
2FA off (`403 TWO_FA_REQUIRED`), cannot refresh a session opened without it
(`401 TWO_FA_SETUP_REQUIRED`: sign in again), and cannot use a PIN (`403 PIN_LOGIN_NOT_ALLOWED`).

A user who has a PIN and a trusted device may sign in with `POST /auth/login/pin`. A user locked out
of two-factor is reset by an administrator (`POST /admin/users/{user_id}/2fa/reset`). Sessions and
devices: `GET /auth/sessions`, `DELETE /auth/sessions/{id}`, `POST /auth/logout`,
`POST /auth/logout-all`. Passwords: `POST /auth/forgot-password` (always answers success, so it
cannot reveal which accounts exist), `POST /auth/reset-password`, `POST /auth/change-password`
(both sign the user out everywhere).

### Profile

- `GET /users/me` -- the "who am I" call after sign-in: account, verification state, KYC tier,
  profile, and the flags `pin_set`, `pin_locked`, `two_fa_method`, `backup_codes_remaining`,
  `identity_locked`, `locked_fields`.
- `PUT /users/me/profile` (individuals) -- send only the fields that change, or the whole form.
  **Once identity verification has passed (or while it is under review), the identity fields are
  locked**: changing `id_type`, `id_number`, `id_country`, `nationality` or `place_of_birth` is
  `422 IDENTITY_LOCKED` (re-sending the same value is fine); `id_expiry` may only move later; `pep`
  may be switched on but not off. Use `locked_fields` to grey the inputs out.
- Businesses: `GET`/`PUT /users/me/corporate`, plus directors and beneficial owners under
  `/users/me/corporate/directors` and `/users/me/corporate/ubos`. After the business is verified its
  registered identity is locked the same way, and adding, changing or removing a director or owner
  pauses sending (`422 IDENTITY_REVIEW_REQUIRED`) until a compliance officer clears it.
- `POST /users/me/avatar` -- multipart field `avatar`; JPEG, PNG or WebP up to 5 MB. Convert iPhone
  HEIC photos before uploading.

### Identity verification (KYC for a person, KYB for a business)

Verification happens on a page hosted by the verification provider. The app opens a link; it never
handles documents.

1. `GET /kyc/status` -- read `next_action`: `initiate_kyc_tier1`, `awaiting_verification`,
   `awaiting_review`, `resubmit_kyc`, `contact_support`, `kyc_tier1_complete` or `kyc_complete`.
   `contact_support` (with `can_retry: false`) means the provider has declined the account for good:
   show a way to reach support, not a resubmit button. Also `kyc_tier`,
   `kyc_status`, `resume_url` (an unfinished session to continue), `can_retry`, `reject_reasons`,
   `contact_verification` (the provider's own email check -- see "Two verifications"), and
   `verification_required` / `unverified_limits` (where an administrator made verification optional).
2. `POST /kyc/tier1/initiate` (then `tier2` to `tier4` for higher limits) -- returns `verify_url`.
   Open it in a web view or browser. If a session is already open, the same link comes back with
   `resumed: true`. A business uses `POST /kyb/standard/initiate`, then `POST /kyb/advanced/initiate`
   (`422 USE_KYB_ENDPOINT` when a business calls a KYC tier).
3. When the page closes, call `GET /kyc/status` again. It asks the provider for the latest state
   itself, so a missed notification never leaves the user stuck. After a rejection,
   `POST /kyc/resubmit` starts again.

Tellers and merchants verify their own customers through `POST /teller/customers/{id}/kyc/initiate`
and `POST /merchant/customers/{id}/kyc/initiate`, with matching `GET .../kyc/status`.

### Send money: quote, send, checkout, track, receipt

1. **Recipient's payment method.** `GET /config/payment-methods?direction=withdraw&currency=KES`
   lists how a recipient can be paid in that currency, with each method's `required_fields`
   (formats included). `direction=deposit` lists how the SENDER can pay. These are two different
   rails; do not mix them up.
2. **Quote.** `POST /transactions/quote`:

```jsonc
{
  "send_currency": "GHS",
  "receive_currency": "NGN",
  "send_amount": "100.00",              // OR "receive_amount": exactly one of the two
  "receive_country": "NG",              // send it whenever you know it
  "send_payment_code": "mtn",           // how the SENDER pays (direction=deposit)
  "send_payment_type": "local_wallet",
  "receive_payment_code": "...",        // how the RECIPIENT is paid (direction=withdraw),
  "receive_payment_type": "bank_transfer" // whenever the recipient is already chosen
}
```

   The answer has `quote_id`, `rate`, `fee` (Syka's fee), `receive_amount`, `total_cost` (what the
   sender pays) and `expires_at` (90 seconds). Show it before the user confirms. `settle_currency`
   and `settle_amount` are the internal USDC leg: never show them. Signed out? `GET /exchange-rates`
   gives a preview that cannot be sent.
3. **Send.** `POST /transactions/send` with a new `Idempotency-Key`:

```jsonc
{
  "quote_id": "QT-...",
  "purpose_code": "friends_and_family_transfer",   // GET /config/purpose-codes
  "send_payment_type": "local_wallet",             // REQUIRED; must match the quote's
  "send_payment_code": "mtn",
  "beneficiary_id": "665f...",                     // a saved recipient, OR inline:
  "beneficiary": {
    "name": "Ada Obi", "type": "individual", "country": "NG",
    "payment_code": "...", "payment_type": "bank_transfer",
    "payout_details": { "...": "the method's required_fields" }
  },
  "payment_reference": "INV-2026-0042",            // optional; shown on the receipt
  "success_redirect_url": "https://app.example.com/paid" // optional; must be an allowed origin
}
```

   The answer (201) has `reference` (`TX-...`), `status: PENDING` and `checkout_url`.
4. **Checkout.** Open `checkout_url` in a web view. The sender pays there. Close the view when they
   finish or give up.
5. **Track.** `GET /transactions/{reference}` (it asks the provider for the latest state when a
   transfer is unfinished, so it advances even if a notification was lost) and
   `GET /transactions/{reference}/tracking` (the timeline for a step tracker). History:
   `GET /transactions` with filters.
6. **Receipt.** `GET /transactions/{reference}/receipt` for a COMPLETED transfer -- JSON, or a PDF
   with `?format=pdf` (`422` before completion).
7. **Cancel.** `POST /transactions/{reference}/cancel` while it is unpaid (`INITIATED` or `PENDING`,
   nothing settled); otherwise `422 CANNOT_CANCEL`. An unpaid transfer counts against the tier limit
   until it is cancelled.
8. **Attachments.** `POST`/`GET /transactions/{reference}/documents` -- an invoice or contract
   behind a business payment (up to 5 files, 10 MB each).

### Saved recipients (beneficiaries)

`GET`/`POST /beneficiaries`, `GET`/`PUT`/`DELETE /beneficiaries/{id}`. The payout details are checked
against the method's rules when saved (`400 INVALID_PAYOUT_DETAILS` with `details.field`), and a
mobile-money number is stored in the form the provider needs. `POST /beneficiaries/{id}/verify` is a
structural check only: no service confirms the account holder's name.

### Scheduled and bulk sends

- **Scheduled or recurring:** `POST /transactions/scheduled` (to a saved recipient;
  `send_payment_type` required), `GET /transactions/scheduled`, `DELETE /transactions/scheduled/{id}`.
  Nothing is debited automatically: at each run a transfer is created and the sender is notified to
  pay its checkout.
- **Bulk or payroll (business accounts):** `GET /transactions/bulk/template` (a spreadsheet), then
  `POST /transactions/bulk/upload` (multipart) which returns an `upload_id`, then
  `POST /transactions/bulk/validate` (each row matched to a saved recipient; a row that matches none
  must be fixed, never created automatically), then `POST /transactions/bulk` with an
  `Idempotency-Key` and the `upload_id` (or `items[]`). The batch answers `processing` at once; poll
  `GET /transactions/bulk/{reference}`. Each item becomes its own transfer with its own checkout.

### Invoices

- **Issuer:** `POST /invoices` with the amount and the payout method the issuer wants to be paid on
  (`payout_country`, `payment_code`, `payment_type`, `payout_details` -- checked and stored
  encrypted). Then `POST /invoices/{id}/share` for the share link. Also `GET /invoices`,
  `GET`/`PUT /invoices/{id}`, `POST /invoices/{id}/duplicate`, `POST /invoices/{id}/mark-paid` (paid
  outside Syka), and `DELETE /invoices/{id}` (withdraws it; the link then says "withdrawn").
- **Payer** (signed in and verified; there is no anonymous checkout):
  `GET /invoices/shared/{token}`, `POST /invoices/shared/{token}/quote` (in the payer's own
  currency and funding method), then `POST /invoices/shared/{token}/pay` with an `Idempotency-Key`,
  which returns the checkout. The issuer receives exactly the invoice amount; the payer pays that
  plus fees. The invoice reads `paid` only when the transfer completes. The issuer's bank or wallet
  details are never shown to the payer.

### Teller: send for a walk-in customer

The customer pays cash at the counter; the recipient is paid from Syka's balance at the payment
provider. There is no checkout.

1. `POST /teller/shifts/start` `{opening_float, currency}` -- needed before any send.
2. Find or register the customer: `GET /teller/customers?q=`, `POST /teller/customers`. They must
   be verified (`POST /teller/customers/{id}/kyc/initiate`). Only customers registered at a Syka
   office can be sent for at the counter (`403 CUSTOMER_NOT_EDITABLE` for a self-registered user,
   who sends from their own app).
3. `POST /teller/quote` `{customer_user_id, send_currency, receive_currency, send_amount or
   receive_amount, payment_code, payment_type}` -- the payment code and type are the RECIPIENT's.
   Returns a real `quote_id`, valid 5 minutes. Read the price to the customer.
4. `POST /teller/transactions/step-up` `{password, customer_user_id, quote_id}` -- the teller's own
   password; returns a single-use `security_token` (5 minutes) bound to this customer and quote.
5. `POST /teller/transactions/create` with an `Idempotency-Key`:

```jsonc
{
  "customer_user_id": "665f...c12",
  "quote_id": "QT-...",                 // REQUIRED (400 QUOTE_REQUIRED)
  "security_token": "...",              // REQUIRED (403 STEP_UP_REQUIRED)
  "amount": "2000.00", "amount_type": "send",  // the same figures as the quote
  "send_currency": "GHS", "receive_currency": "NGN",
  "counter_payment_method": "cash",     // cash | direct_debit | collected
  "purpose_code": "family_support",
  "beneficiary": { "name": "...", "type": "individual", "country": "NG",
                   "payment_code": "...", "payment_type": "bank_transfer",
                   "payout_details": { "...": "..." } }
}
```

6. Read the answer before touching the cash:
   - `PROCESSING` or `COMPLETED`: keep the cash.
   - **`PENDING`: the payout is being confirmed. Do NOT hand the cash back.** The provider did not
     answer in time and may be paying already; the backend settles it, usually within ten minutes.
     On a network error, retry with the SAME `Idempotency-Key` first.
   - `FAILED`, or an error such as `422 INSUFFICIENT_BALANCE`: nothing was sent; hand the cash back.
   - `503 PAYOUT_FLOAT_LOW` or `422 TIER_LIMIT_EXCEEDED`: refused before anything was written; do
     not take the cash. The step-up token was used, so confirm again for a new attempt.
7. `GET /teller/transactions/summary` (cash so far), then `POST /teller/shifts/end`
   `{declared_close}`; the backend computes the expected total and the variance.

A teller can look up only the transfers they processed (`GET /teller/transactions/{reference}`); to
help a customer, start from the customer (`GET /teller/customers/{id}/transactions`). Branch
supervisors have `/teller/supervisor/*` for their own office.

### Merchant app (`/api/v1/merchant/*`)

For a channel partner's staff serving their own customers, individual or corporate. Sign in with
`app_context: "merchant"`; the account is `MERCHANT_STAFF` or `MERCHANT_MANAGER` (some actions are
manager-only). Everything is scoped to the caller's own merchant: another merchant's customer,
payment, branch, staff member or approval is a 404, not a 403, so ids cannot be probed.

**Getting set up.** `GET /merchant/onboarding` (the setup checklist; read `can_transact` as well as
`completed`), `GET /merchant/profile`, `GET /merchant/roles`, `POST /merchant/staff` (manager; the
temporary password is shown once), and `GET`/`PUT /merchant/settings/controls` (manager; the
thresholds that gate every payment). Businesses apply to join through the public
`/api/v1/merchant-applications/*` wizard; an administrator reviews and onboards them, which creates
the first manager login. Branches and staff can also be created by Syka
(`POST /admin/merchants/{id}/branches`, `POST /admin/merchants/{id}/staff`).

**Customers.** `GET /merchant/customers` (`?q=&status=&type=&risk=&branch_id=`; `risk` filters the
returned page only), `POST /merchant/customers` (an individual or a business in one body;
`customer_type` defaults to `corporate`; mixing the two shapes is `400 CUSTOMER_TYPE_MISMATCH`),
`GET`/`PUT /merchant/customers/{id}` (only customers this merchant registered can be edited), block
and limits (manager), notes, the merchant's own document copies, verification
(`.../kyc/initiate`, `.../kyc/status`), transactions, activity and export. The temporary password
from registration is shown once. Limits set here ARE enforced on merchant payments
(`422 LIMIT_EXCEEDED`, or `422 LIMIT_CURRENCY_MISMATCH` when the limit is in another currency).

**Payments.**

```
POST /merchant/payments/quote          -> price a payment for one customer (90 seconds)
POST /merchant/payments                -> needs Idempotency-Key; ALWAYS read `action`
POST /merchant/payments/security-check -> the staff member's password, for high-value payments
GET  /merchant/payments                -> ?status=&branch_id=&staff_id=&customer_id=&from=&to=
GET  /merchant/payments/{reference}    -> the full record and its live processing stages
GET  /merchant/payments/{reference}/receipt
POST/GET /merchant/payments/{reference}/documents
```

`POST /merchant/payments` answers with an `action`:
- `processed` (201): `payment.checkout_url` is the customer's checkout.
- `queued_for_approval` (202): waiting for a manager. No money moved, no checkout yet.
- `security_check_required` (200): nothing was written. Call `/merchant/payments/security-check`
  with the staff member's password, then send the identical request again with the returned
  `security_token` (single use, 5 minutes, bound to that customer and quote).

Refusals are errors, not actions: `422 AMOUNT_BLOCKED`, `422 LIMIT_EXCEEDED`, `403 CUSTOMER_BLOCKED`.

**Approvals** (manager decisions):

```
GET  /merchant/approvals                    -> ?status=&branch_id= plus counts per status
GET  /merchant/approvals/{id}               -> detail, with `blocked_by` and `stale`
POST /merchant/approvals/{id}/approve       -> ALWAYS read `action`
POST /merchant/approvals/{id}/reject        -> notes of 5 characters or more
POST /merchant/approvals/{id}/request-info  -> asks the submitter; decides nothing
```

- Approving **re-prices the payment at the live rate**. Within the merchant's tolerance it is
  released at once (`action: "approved"`). If the price moved more, the answer is
  `action: "requote_confirmation_required"` with the old and new figures and a quote id: show them
  and call approve again with `accept_quote_id` within 90 seconds. If the new amount crosses the
  security threshold, `action: "security_check_required"`.
- `stale: true` means the payment waited longer than the merchant's approval window. Approving it is
  `422 APPROVAL_EXPIRED`: the customer must be asked again and the payment submitted afresh.
- `blocked_by: ["compliance"]`: Syka is also reviewing this payment. Approving records the decision,
  and the payment stays `ON_HOLD` until Syka clears it.
- Two managers deciding at once is safe: one wins, the other gets `409 ALREADY_DECIDED`. A rejection
  cancels the payment (nothing was collected) and returns the customer's limit headroom.

**Reports.** Seven fixed reports plus export, all with `?from=&to=&period=&branch_id=&staff_id=`:
`GET /merchant/reports/{transaction-summary, customer-activity, performance, revenue,
trend-analysis, branch-performance, compliance}` and `GET /merchant/reports/{type}/export?format=`
(csv, xlsx or pdf). Money columns are USDC settled amounts (the only unit that adds up across
currencies); a window may not exceed 366 days. Custom reports: `GET`/`POST /merchant/reports/templates`
(the options catalogue lists what the server accepts), `POST /merchant/reports/custom/generate`,
`POST /merchant/reports/custom/schedule`. An unknown metric, grouping or filter is a 400, never
ignored. Also `GET /merchant/branches`, `GET /merchant/staff`, `GET /merchant/dashboard/manager`.

### Admin: the main screens

- **Users and staff:** `GET /admin/users` (filters and search), `GET /admin/users/{user_id}` plus
  its 360 views (financial summary, activity, screening, reviews), `PUT /admin/users/{user_id}`
  (identity changes on a verified person need a `reason` and raise an identity review),
  `PUT .../status`, `PUT .../kyc-tier`, notes, `POST /admin/users/tellers`,
  `POST /admin/users/staff` and `PUT .../role` (SUPER_ADMIN), `POST .../2fa/reset`.
- **Identity reviews:** `GET /admin/kyc/applications` (`?status=`, default `manual_review`),
  `POST /admin/kyc/{id}/approve`, `POST /admin/kyc/{id}/reject` (the reason is never shown to the
  user), and `POST /admin/kyc/users/{user_id}/reset` for a stuck verification.
- **Transfers:** `GET /admin/transactions` (`?provider=`, `?teller_id=` and more),
  `GET /admin/transactions/{reference}` (provider order ids, `payout_create_state`, the raw
  compliance record), `POST .../hold`, `POST .../release` (never re-sends blindly: it first looks for
  a payout the provider already made), `POST .../reverse`, and `POST .../adopt-payout` (SUPER_ADMIN,
  FINANCE_ADMIN) for a held payout the provider made but nothing matched.
- **Money configuration:** fee rules (`/admin/config/fee-rules`: `flat`, `percentage`, `combo`,
  `tiered`, or `fx_markup`, hidden in the rate), routing (`/admin/config/routing/*`), payout rails
  (see "Blinx payouts" above), provider status and switches (`GET /admin/partners`,
  `PUT /admin/partners/{name}/availability`, `GET /admin/partners/{name}/balance`), and the
  verification policy per country (`/admin/config/verification/policy`).
- **Compliance, reports, audit, merchants, commissions, offices, notifications:** see the Admin
  chapter of the Endpoint reference.

### Sandbox: simulating a transfer

On the sandbox, `POST /transactions/{reference}/simulate` moves YOUR OWN transfer at the provider
without paying anything. A remittance has two legs, so completing one takes two calls:
`{"status": "fund_settled"}` settles the payment (the transfer moves to PROCESSING and the payout is
created), then `{"leg": "payout", "status": "fund_settled"}` pays the recipient. The answer is 200
when the provider has applied it, 202 while it is still applying, and `simulation.next_step` names
the next call. A leg that already finished is `422 LEG_ALREADY_TERMINAL`. It works on TransFi legs
only: a Blinx payment is `422 SIMULATION_NOT_SUPPORTED`, so pay on the Blinx sandbox page with test
account `1111111111` (succeeds) or `0000000000` (fails). In production the provider refuses every
simulation.

### Webhooks (server to server, not for apps)

The payment providers call these; no app does. Each is secured by the provider's signature, not by a
session, and has its own URL to register in that provider's dashboard:

| Provider | URL to register (sandbox) | Signature |
|---|---|---|
| TransFi | `https://sandbox.35-174-111-204.sslip.io/api/v1/webhooks/transfi` | `X-Transfi-Hmac-Hash` |
| Blinx (topic `PAYMENT_UPDATE`) | `https://sandbox.35-174-111-204.sslip.io/api/v1/webhooks/blinx` | `X-Blinx-Signature` |

Production uses the same paths on `https://api.35-174-111-204.sslip.io`. `POST /webhooks/kyc/{vendor}`
is for a future verification company and unused today. A lost webhook delays an update but never
loses it: the server also asks the providers for the state of unfinished transfers and verifications.

### Wallets (always zero)

`GET /wallets`, `GET /wallets/{currency}` and `GET /wallets/{currency}/ledger` exist, but every
balance is `"0.00"` and the ledger is empty, permanently: Syka keeps no customer balances. Build no
screen that depends on them.

### Buy and sell crypto (switched off)

`/onramp/*` and `/offramp/*` (options, quote, initiate, status) are built but switched off: with the
`ONRAMP_ENABLED` setting off, which is the default, every one of them returns 404. The launch product
is fiat in, fiat out. Do not build against them unless the backend team confirms they are on for
your environment.

---

<!-- BEGIN GENERATED REFERENCE: written by `go run ./cmd/apiguide` from docs/swagger.json. Do not edit by hand; edit the handler annotations and run `make api-guide`. -->

## Endpoint reference

Every endpoint of the API: 399 operations. This section is generated from the code's own Swagger annotations (`make api-guide`), so it lists exactly the endpoints the code serves. Paths are relative to `/api/v1`. Each entry gives the summary and description written in the code, its parameters, the top-level fields of its request body and its response codes. The chapter says which app's token it takes; "No sign-in needed" marks the public ones. The machine-readable spec is at `/swagger-doc.json` on the sandbox (not under `/api/v1`).

## Reference: Sign-up, sign-in and account security

Used by every app: the `app_context` sent at sign-in decides which app the session belongs to.

### Account -- PIN

#### `PUT /auth/pin/change`

**Change mobile PIN.**

Replaces the mobile PIN after verifying the current one. A wrong current PIN is 403 WRONG_PIN with `details.attempts_remaining` (403, not 401, so a client does not mistake it for an expired session). Five consecutive wrong PINs -- PIN login and PIN change count together -- lock the PIN: 403 PIN_LOCKED, cleared only by POST /auth/pin/reset with the password. 422 PIN_NOT_SET when the account has no PIN (use POST /auth/pin/set). Rate limited to 3 attempts per 10 minutes.

Request body (`auth.ChangePINRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `current_pin` | string | yes |  |
| `new_pin` | string | yes | 4 to 8 characters. |

Responses: `200`; `400` New PIN is not 4-8 digits; `401` Not authenticated; `403` WRONG_PIN or PIN_LOCKED; `422` PIN_NOT_SET; `429`; `500`.

#### `POST /auth/pin/reset`

**Reset a forgotten or locked PIN.**

Sets a new mobile PIN after verifying the account PASSWORD, for a user who has forgotten their PIN or locked it with five wrong attempts. Clears the lock and the failed-attempt count. A wrong password is 403 WRONG_PASSWORD (not 401: the session is fine, the re-authentication failed). Works whether or not a PIN is currently set. Rate limited to 3 attempts per 10 minutes.

Request body (`auth.ResetPINRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `new_pin` | string | yes | 4 to 8 characters. |
| `password` | string | yes |  |

Responses: `200`; `400` New PIN is not 4-8 digits; `401` Not authenticated; `403` WRONG_PASSWORD; `429`; `500`.

#### `POST /auth/pin/set`

**Set mobile PIN (first time only).**

Sets a 4-8 digit quick-unlock PIN (Argon2id-hashed) on an account that has NONE. Used for PIN login on trusted devices. An account that already has a PIN gets 409 PIN_ALREADY_SET: change it with PUT /auth/pin/change (current_pin + new_pin), or if it is forgotten or locked, reset it with POST /auth/pin/reset (password + new_pin). GET /users/me reports `pin_set` so the app can show the right screen. Until 2026-10-08 this endpoint silently overwrote an existing PIN.

Request body (`auth.SetPINRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `pin` | string | yes | 4 to 8 characters. |

Responses: `200`; `400` PIN is not 4-8 digits; `401`; `409` PIN_ALREADY_SET -- use change or reset; `500`.

### Account -- Passwords

#### `POST /auth/change-password`

**Change password.**

Changes the password for the currently authenticated user. current_password must be the user's existing password. Same rules for new_password as registration. On success, ALL sessions on ALL devices are revoked -- the user must log in again everywhere (including on the current device).

Request body (`auth.ChangePasswordRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `confirm_password` | string | yes | Example: `NewStr0ng!Pass#2024`. |
| `current_password` | string | yes | Example: `OldStr0ng!Pass#2023`. |
| `new_password` | string | yes | Example: `NewStr0ng!Pass#2024`. |

Responses: `200`; `400` Missing fields or passwords do not match; `401` current_password is wrong or user not authenticated; `422` New password too weak or found in breach database; `500`.

#### `POST /auth/forgot-password`

**Request password reset OTP.** No sign-in needed.

Sends a 6-digit reset OTP to the account's registered phone or email. identifier: phone in E.164 format ("+233542848250") or email address. Always returns HTTP 200 regardless of whether the identifier exists -- this prevents attackers from discovering which accounts are registered. The OTP is valid for 15 minutes. Pass it to POST /auth/reset-password.

Request body (`auth.ForgotPasswordRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `identifier` | string | yes | Example: `+233542848250`. |

Responses: `200`; `400` Missing identifier field; `500`.

#### `POST /auth/reset-password`

**Reset password with OTP.** No sign-in needed.

Verifies the reset OTP from /auth/forgot-password and sets a new password. Same password rules as registration: 12+ characters, uppercase, lowercase, digit, special character, not in breach database. On success, ALL active sessions on ALL devices are immediately revoked -- the user must log in again everywhere.

Request body (`auth.ResetPasswordRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `confirm_password` | string | yes | Example: `MyStr0ng!Pass#2024`. |
| `identifier` | string | yes | Example: `+233542848250`. |
| `new_password` | string | yes | Example: `MyStr0ng!Pass#2024`. |
| `otp` | string | yes | Example: `291847`. |

Responses: `200`; `400` Missing fields or passwords do not match; `401` OTP incorrect or expired; `422` New password too weak or found in breach database; `500`.

### Account -- Sessions and devices

#### `GET /auth/devices`

**List devices.**

Returns the user's known devices and whether each is trusted for PIN login.

Responses: `200` (data: `list of `auth.Device`).

#### `DELETE /auth/devices/{id}`

**Revoke a device.**

Removes a device and revokes any active sessions opened from it.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Device id |

Responses: `200`; `404`.

#### `POST /auth/devices/{id}/trust`

**Trust a device.**

Marks a device as trusted, enabling PIN login from it.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Device id |

Responses: `200`; `404`.

#### `POST /auth/logout`

**Log out current session.**

Invalidates the current session and its associated refresh token.

Responses: `200`; `401`; `500`.

#### `POST /auth/logout-all`

**Log out all sessions.**

Terminates every active session and revokes all refresh tokens for the account.

Responses: `200`; `401`; `500`.

#### `GET /auth/sessions`

**List active sessions.**

Returns all active login sessions for the authenticated user. is_current: true marks the session making this request. Use this to show the user their active devices (device_name, os, ip_address) and allow them to revoke unfamiliar ones via DELETE /auth/sessions/:id.

Responses: `200` (data: `list of `auth.SessionResponse`); `401` Not authenticated; `500`.

#### `DELETE /auth/sessions/{id}`

**Revoke a specific session.**

Terminates the specified session, immediately invalidating its refresh token. Use session IDs from GET /auth/sessions. Users can only revoke sessions belonging to their own account. Attempting to revoke another user's session returns 404. The current session can be revoked this way, but POST /auth/logout is preferred for that case.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Session ID (from GET /auth/sessions) |

Responses: `200`; `401` Not authenticated; `404` Session not found or does not belong to this user; `500`.

### Account -- Sign-in

#### `POST /auth/login`

**Log in.** No sign-in needed.

Authenticates credentials and returns tokens, or a 2FA challenge if 2FA is enabled. identifier: phone in E.164 format ("+233542848250") or email address. Phone must include the + and country dialling code. app_context controls which app you are logging into: "user" (mobile and web app), "teller" (desktop app), "admin" (web app), "merchant" (channel-partner app). Using the wrong context returns 403 with no further details -- this is intentional to prevent role enumeration. If requires_2fa is true in the response, use temp_token to call POST /auth/login/2fa. The method_hint field tells you which 2FA type to prompt for ("totp" or "sms"). device_info is optional but improves session display. All fields within it are optional strings.

Request body (`auth.LoginRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `app_context` | string | yes | One of `user`, `teller`, `admin`, `merchant`. Example: `user`. |
| `identifier` | string | yes | Example: `+233542848250`. |
| `password` | string | yes | Example: `MyStr0ng!Pass#2024`. |
| `device_info` | `auth.DeviceInfo` | no |  |

Responses: `200` (data: `auth.LoginResult`); `400` Missing required fields; `401` Invalid credentials or account not active; `403` app_context not permitted for this account's role; `500`.

#### `POST /auth/login/2fa`

**Complete 2FA challenge.** No sign-in needed.

Verifies a 2FA code to finalise a login that returned requires_2fa: true. The temp_token expires in 5 minutes. method values: "totp" -- 6-digit code from an authenticator app (Google Authenticator, Authy, etc.); "sms" -- 6-digit code sent to the registered phone; "backup_code" -- one of the 8 single-use codes shown at 2FA setup time. Backup codes: 8 per set, single-use, case-insensitive (spaces and hyphens are ignored), and they do NOT expire. The whole set is REPLACED -- every earlier code stops working -- when 2FA is set up again (TOTP or SMS confirm) or the codes are regenerated, and deleted when 2FA is disabled. They cannot be recovered after the setup screen is closed; GET /users/me reports `backup_codes_remaining`. A code that is not in the current set is 401 INVALID_BACKUP_CODE. A user with no codes left and no authenticator needs an administrator: POST /admin/users/{user_id}/2fa/reset. Rate limited to 5 attempts per 15 minutes per IP, in a bucket separate from password and PIN login. On success, returns the same access_token + refresh_token pair as a normal login.

Request body (`auth.Login2FARequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `code` | string | yes | Example: `847291`. |
| `method` | string | yes | One of `totp`, `sms`, `backup_code`. Example: `totp`. |
| `temp_token` | string | yes | Example: `b7d1f4a2...`. |

Responses: `200` (data: `auth.AuthResponse`); `400` Missing fields or invalid method value; `401` INVALID_2FA_TOKEN (temp_token expired), INVALID_2FA_CODE (TOTP/SMS) or INVALID_BACKUP_CODE; `429`; `500`.

#### `POST /auth/login/2fa-setup`

**Set up two-factor authentication at sign-in (staff).** No sign-in needed.

Second step of a staff sign-in that answered two_fa_setup_required: true. Admin-app roles (SUPER_ADMIN, ADMIN, COMPLIANCE_OFFICER, FINANCE_ADMIN, SUPPORT_AGENT) must have two-factor authentication: always in production, and in the sandbox when STAFF_2FA_REQUIRED is on. Without it POST /auth/login issues no session, only a setup_token valid for 15 minutes. Returns a new authenticator secret, its otpauth URL and a QR code (data URL) to scan with Google Authenticator, Authy or similar. The secret is pending for 5 minutes; calling this again replaces it. Then call POST /auth/login/2fa-setup/confirm with a code from the app. Rate limited to 3 calls per 10 minutes per IP.

Request body (`auth.TwoFASetupStartRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `setup_token` | string | yes | Example: `5f0c2a9e...`. |

Responses: `200` (data: `auth.TOTPSetupResponse`); `400` setup_token missing; `401` INVALID_SETUP_TOKEN (expired: sign in again) or ACCOUNT_NOT_ACTIVE; `403` The account's role no longer allows this app; `409` 2FA_ALREADY_ENABLED: sign in again; `429`; `500`.

#### `POST /auth/login/2fa-setup/confirm`

**Confirm two-factor setup and finish signing in (staff).** No sign-in needed.

Last step of a staff sign-in that required two-factor setup. Checks a 6-digit code from the authenticator app against the secret from POST /auth/login/2fa-setup, turns two-factor authentication on, and completes the sign-in. Returns auth (the same access_token + refresh_token as a normal sign-in) and backup_codes: 8 single-use recovery codes that are shown ONLY here. Show them and ask the person to store them before continuing; GET /users/me later reports only how many remain. From now on this account signs in with POST /auth/login then POST /auth/login/2fa, and cannot turn two-factor off (403 TWO_FA_REQUIRED). Rate limited to 3 attempts per 10 minutes per IP, in a bucket of its own.

Request body (`auth.TwoFASetupConfirmRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `code` | string | yes | Example: `847291`. |
| `setup_token` | string | yes | Example: `5f0c2a9e...`. |

Responses: `200` (data: `auth.TwoFASetupLoginResponse`); `400` Missing fields, or code is not 6 digits; `401` INVALID_SETUP_TOKEN, TOTP_SETUP_EXPIRED (call /auth/login/2fa-setup again) or INVALID_TOTP_CODE; `403` The account's role no longer allows this app; `409` 2FA_ALREADY_ENABLED: sign in again; `429`; `500`.

#### `POST /auth/login/pin`

**Login with PIN (trusted device).** No sign-in needed.

Authenticates using the mobile PIN, but only from a device the user has trusted. Returns the same tokens as a normal login. A wrong PIN is 401 WRONG_PIN with `details.attempts_remaining`; five consecutive wrong PINs (login and change together) lock the PIN -- 403 PIN_LOCKED -- until the user signs in with their password and calls POST /auth/pin/reset. 403 DEVICE_NOT_TRUSTED from an untrusted device (wrong PINs from such a device are not counted, so a stranger cannot lock someone else's PIN). 422 PIN_NOT_SET when the account has no PIN.

Request body (`auth.LoginPINRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `app_context` | string | yes |  |
| `identifier` | string | yes |  |
| `pin` | string | yes |  |
| `device_info` | `auth.DeviceInfo` | no |  |

Responses: `200` (data: `auth.AuthResponse`); `401`; `403` DEVICE_NOT_TRUSTED or PIN_LOCKED; `422` PIN_NOT_SET.

#### `POST /auth/refresh`

**Refresh access token.** No sign-in needed.

Exchanges a refresh token for a new access + refresh token pair (automatic rotation). Access tokens expire after 15 minutes. Call this endpoint when a request returns 401 to get a new pair without re-login. The old refresh token is invalidated immediately -- always save both new tokens to local storage before discarding the old ones. Refresh tokens last 30 days. If a refresh token is used twice (replay attack), the entire token family is revoked and the user must log in again (401 TOKEN_FAMILY_REVOKED). EXCEPTION: a token sent again within 10 seconds of being exchanged (or by two requests at once) is treated as a client race, not theft: 409 REFRESH_TOKEN_RACE, nothing issued and nothing revoked. On 409, do NOT refresh again and do NOT log the user out - re-read the tokens the successful refresh just stored and retry the original request with them. Make refresh single-flight: one in-flight refresh at a time, and persist the new refresh token before any other request is sent.

Request body (`auth.RefreshTokenRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `refresh_token` | string | yes |  |

Responses: `200` (data: `auth.AuthResponse`); `400` Missing refresh_token; `401` Token invalid, expired, already used, or account deactivated; `409` REFRESH_TOKEN_RACE: token already exchanged moments ago; retry with the stored new tokens; `500`.

### Account -- Sign-up

#### `POST /auth/register/account-type`

**Set account type.** No sign-in needed.

Sets whether the account is personal or business. account_type accepted values: "individual" or "corporate". "individual" -- personal remittance account. "corporate" -- business account (company details filled in separately after registration via PUT /users/me/corporate). On success, next_step is "complete".

Request body (`auth.AccountTypeRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `account_type` | string | yes | One of `individual`, `corporate`. Example: `individual`. |
| `registration_token` | string | yes | Example: `a3f9c2e1d84b76f0...`. |

Responses: `200` (data: `auth.RegisterStepResponse`); `400` Invalid account_type value or missing fields; `401` registration_token invalid or expired; `500`.

#### `POST /auth/register/complete`

**Complete registration.** No sign-in needed.

Activates the account, provisions an internal accounting wallet, issues a full access + refresh token pair, and silently registers the user with our financial partner (TransFi). All previous steps (verify-otp, set-password, personal-info, account-type) must be completed first or a 422 is returned. The wallet created here is an internal ledger balance -- it is not a blockchain wallet and does not hold actual funds. A blockchain payment rail is used transparently when the user initiates a transaction. The financial partner registration (TransFi) happens in the background and is completely transparent to the frontend -- no extra step is required. If the partner registration fails (e.g. partner API is down), the user account is still activated; the registration is retried separately. On success, store both access_token and refresh_token. The access token expires in 15 minutes; the refresh token lasts 30 days.

Request body (`auth.CompleteRegistrationRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `registration_token` | string | yes | Example: `a3f9c2e1d84b76f0...`. |

Responses: `201` (data: `auth.AuthResponse`); `400` Missing registration_token; `401` registration_token invalid or expired; `422` One or more registration steps are incomplete; `500`.

#### `POST /auth/register/initiate`

**Initiate self-registration.** No sign-in needed.

Validates the phone number, creates a pending account, and sends a 6-digit OTP via SMS. Phone formats accepted: E.164 ("+233542848250") or local format ("0542848250") with a 2-letter ISO country_code ("GH"). The number is always stored as E.164 internally. app_context must be "user" -- tellers and admins cannot self-register; they are provisioned by staff. The registration_token in the response must be passed to every subsequent registration step. It is valid for 30 minutes. If the phone already has a pending (incomplete) registration, a new OTP is sent and the same flow continues.

Request body (`auth.RegisterInitiateRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `app_context` | string | yes | One of `user`. Example: `user`. |
| `country_code` | string | yes | Example: `GH`. |
| `phone` | string | yes | Example: `+233542848250`. |

Responses: `200` (data: `auth.RegisterInitiateResponse`); `400` Invalid phone number or missing fields; `409` Phone already registered to an active account; `500`.

#### `POST /auth/register/personal-info`

**Submit personal information.** No sign-in needed.

Stores the account holder's name, date of birth, and gender. This step is required for ALL account types (individual and corporate). For corporate accounts these details represent the person opening the account, not the company. dob format: YYYY-MM-DD (e.g. "1990-05-20"). The server enforces a minimum age of 18 years. gender accepted values: "male", "female", "other", "prefer_not_to_say". email is REQUIRED (used to register the user with our payment partner) and must be unique. An email-verification OTP is issued; in non-production environments it is returned in dev_otp and written to the server logs. On success, next_step is "verify_email".

Request body (`auth.PersonalInfoRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `dob` | string | yes | Example: `1990-05-20`. |
| `email` | string | yes | Example: `kwame@example.com`. |
| `first_name` | string | yes | 1 to 100 characters. Example: `Kwame`. |
| `gender` | string | yes | One of `male`, `female`, `other`, `prefer_not_to_say`. Example: `male`. |
| `last_name` | string | yes | 1 to 100 characters. Example: `Mensah`. |
| `registration_token` | string | yes | Example: `a3f9c2e1d84b76f0...`. |

Responses: `200` (data: `auth.RegisterStepResponse`); `400` Invalid dob/email format, invalid gender value, or missing fields; `401` registration_token invalid or expired; `409` Email already registered; `422` User is under 18; `500`.

#### `POST /auth/register/set-password`

**Set account password.** No sign-in needed.

Sets the account password during registration. Password requirements: minimum 12 characters; must contain at least one uppercase letter, one lowercase letter, one digit, and one special character (e.g. !@#$%). The password is checked against the HaveIBeenPwned breach database. If it appears in a known breach it is rejected -- the user must choose a different one. confirm_password must exactly match password. On success, next_step is "personal_info".

Request body (`auth.SetPasswordRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `confirm_password` | string | yes | Example: `MyStr0ng!Pass#2024`. |
| `password` | string | yes | Example: `MyStr0ng!Pass#2024`. |
| `registration_token` | string | yes | Example: `a3f9c2e1d84b76f0...`. |

Responses: `200` (data: `auth.RegisterStepResponse`); `400` Passwords do not match or missing fields; `401` registration_token invalid or expired; `422` Password too weak or found in breach database; `500`.

#### `POST /auth/register/verify-email`

**Verify email (registration).** No sign-in needed.

Verifies the 6-digit email OTP issued during the personal-info step. On success, next_step is "account_type". Email verification is required before registration can be completed.

Request body (`auth.VerifyEmailRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `otp` | string | yes | Example: `593172`. |
| `registration_token` | string | yes | Example: `a3f9c2e1d84b76f0...`. |

Responses: `200` (data: `auth.RegisterStepResponse`); `400` OTP incorrect or expired; `401` registration_token invalid or expired; `500`.

#### `POST /auth/register/verify-otp`

**Verify phone OTP.** No sign-in needed.

Verifies the 6-digit OTP sent during registration initiation. The OTP expires in 10 minutes. Pass the same registration_token from the initiate step -- it does not change after this call. On success, next_step is "set_password".

Request body (`auth.VerifyOTPRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `otp` | string | yes | Example: `482931`. |
| `registration_token` | string | yes | Example: `a3f9c2e1d84b76f0...`. |

Responses: `200` (data: `auth.RegisterStepResponse`); `400` OTP incorrect, expired, or missing fields; `401` registration_token invalid or expired; `500`.

### Account -- Two-factor authentication

#### `POST /auth/2fa/backup-codes/regenerate`

**Regenerate backup codes.**

Issues a fresh set of 2FA backup codes (password-gated). The previous codes are invalidated. Shown once.

Request body (`auth.RegenerateBackupRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `password` | string | yes |  |

Responses: `200` (data: `auth.TOTPConfirmResponse`); `401`.

#### `POST /auth/2fa/sms/confirm`

**Confirm SMS 2FA.**

Verifies the SMS code and enables SMS 2FA, returning one-time backup codes (shown once).

Request body (`auth.ConfirmSMS2FARequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `otp` | string | yes |  |

Responses: `200` (data: `auth.TOTPConfirmResponse`); `400`.

#### `POST /auth/2fa/sms/enable`

**Enable SMS 2FA (send code).**

Sends an SMS code to the user's phone to begin enabling SMS-based two-factor authentication. Confirm with /auth/2fa/sms/confirm.

Responses: `200` (data: `auth.EnableSMS2FAResponse`); `422` No phone on file.

#### `POST /auth/2fa/totp/confirm`

**Confirm and activate TOTP 2FA.**

Validates the first 6-digit code from the authenticator app to prove setup succeeded, then activates 2FA on the account. Returns 8 single-use backup codes. These are displayed EXACTLY ONCE -- instruct the user to save them to a safe place immediately. They cannot be retrieved again. After this call, all future logins will require a 2FA code.

Request body (`auth.ConfirmTOTPRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `code` | string | yes | Example: `482193`. |

Responses: `200` (data: `auth.TOTPConfirmResponse`); `400` Missing or invalid code length; `401` Code is incorrect or setup session expired (call /setup again); `500`.

#### `POST /auth/2fa/totp/disable`

**Disable TOTP 2FA.**

Removes 2FA from the account. Requires BOTH the account password AND a valid current authenticator code to prevent someone else from turning off 2FA without the user's knowledge. After disabling, future logins will no longer require a 2FA code.

Request body (`auth.DisableTOTPRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `code` | string | yes | Example: `482193`. |
| `password` | string | yes | Example: `MyStr0ng!Pass#2024`. |

Responses: `200`; `400` Missing fields; `401` Password incorrect or TOTP code invalid; `409` 2FA is not currently enabled; `500`.

#### `POST /auth/2fa/totp/setup`

**Initiate TOTP 2FA setup.**

Generates a TOTP secret and QR code (base64-encoded PNG). 2FA is NOT active until /auth/2fa/totp/confirm is called. Show the qr_code image to the user -- they scan it with Google Authenticator, Authy, or any TOTP app. The secret field is for manual entry if the QR scan fails. The setup session expires in 5 minutes. If it expires, call this endpoint again to get a fresh QR code.

Responses: `200` (data: `auth.TOTPSetupResponse`); `401` Not authenticated; `409` 2FA is already enabled on this account; `500`.

## Reference: User app (mobile and web)

Individual and business customers.

### User app -- Your profile

#### `GET /users/me`

**Get my profile.**

Returns the authenticated user's account and profile data

Responses: `200` (data: `user.UserDetailResponse`); `401`; `500`.

#### `GET /users/me/activity`

**Activity feed.**

Returns a unified, reverse-chronological feed of the user's recent transactions and notifications for the home/activity screen.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `limit` | query | integer | no | Max items (default 30, max 100) |

Responses: `200` (data: `list of `user.ActivityItem`).

#### `POST /users/me/avatar`

**Upload avatar.**

Uploads a profile avatar image (JPEG/PNG/WebP, max 5 MB)

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `avatar` | formData | file | yes | Avatar image |

Responses: `200` (data: `user.AvatarUploadResponse`); `400`; `401`; `503`.

#### `GET /users/me/completion`

**Get profile completion percentage.**

Returns how complete the user's profile is and what fields are missing

Responses: `200` (data: `user.ProfileCompletionResponse`); `401`.

#### `GET /users/me/corporate`

**Get corporate profile.**

Returns the corporate user's company profile

Responses: `200` (data: `user.CorporateProfileResponse`); `401`; `404`.

#### `PUT /users/me/corporate`

**Update corporate profile.**

Updates the corporate user's company profile

Request body (`user.UpdateCorporateProfileRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `business_type` | string | no | One of `llc`, `corporation`, `partnership`, `sole_proprietor`. |
| `company_name` | string | no | 2 to 200 characters. |
| `industry` | string | no | At most 100 characters. |
| `operating_address` | `user.AddressRequest` | no |  |
| `registered_address` | `user.AddressRequest` | no |  |
| `registration_country` | string | no |  |
| `registration_date` | string | no | YYYY-MM-DD |
| `registration_number` | string | no | At most 50 characters. |
| `tax_id` | string | no | At most 50 characters. |
| `website` | string | no | At most 200 characters. |

Responses: `200` (data: `user.CorporateProfileResponse`); `400`; `401`.

#### `POST /users/me/corporate/directors`

**Add director.**

Adds a director to the corporate profile. The company must save its profile first (PUT /users/me/corporate). Until it has, this answers 404 NOT_FOUND with details.resource = "corporate_profile" and saves nothing.

Request body (`user.AddDirectorRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | yes | 2 to 100 characters. |
| `dob` | string | no | YYYY-MM-DD |
| `id_number` | string | no | At most 50 characters. |
| `id_type` | string | no | One of `national_id`, `passport`, `drivers_license`. |
| `nationality` | string | no |  |
| `role` | string | no | At most 50 characters. |

Responses: `201` (data: `list of `user.Director`); `400`; `401`; `404` No corporate profile yet (details.resource = corporate_profile); `500`.

#### `PUT /users/me/corporate/directors/{director_id}`

**Update director.**

Updates a director on the corporate profile. Answers 404 NOT_FOUND, and saves nothing, when the company has not saved its profile yet (details.resource = "corporate_profile") or the profile has no director with this id (details.resource = "director").

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `director_id` | path | string | yes | Director ID |

Request body (`user.UpdateDirectorRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `dob` | string | no |  |
| `id_number` | string | no | At most 50 characters. |
| `id_type` | string | no | One of `national_id`, `passport`, `drivers_license`. |
| `name` | string | no | 2 to 100 characters. |
| `nationality` | string | no |  |
| `role` | string | no | At most 50 characters. |

Responses: `200` (data: `list of `user.Director`); `400`; `401`; `404` No corporate profile yet, or no such director (see details.resource); `500`.

#### `DELETE /users/me/corporate/directors/{director_id}`

**Remove director.**

Removes a director from the corporate profile

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `director_id` | path | string | yes | Director ID |

Responses: `200`; `401`.

#### `POST /users/me/corporate/ubos`

**Add UBO.**

Adds an ultimate beneficial owner to the corporate profile. The company must save its profile first (PUT /users/me/corporate). Until it has, this answers 404 NOT_FOUND with details.resource = "corporate_profile" and saves nothing.

Request body (`user.AddUBORequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | yes | 2 to 100 characters. |
| `ownership_percentage` | number | yes |  |
| `dob` | string | no |  |
| `nationality` | string | no |  |
| `pep` | boolean | no |  |

Responses: `201` (data: `list of `user.UBO`); `400`; `401`; `404` No corporate profile yet (details.resource = corporate_profile); `500`.

#### `DELETE /users/me/corporate/ubos/{ubo_id}`

**Remove UBO.**

Removes an ultimate beneficial owner from the corporate profile

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `ubo_id` | path | string | yes | UBO ID |

Responses: `200`; `401`.

#### `POST /users/me/email/confirm`

**Confirm an email-verification code.**

Confirms the 6-digit code sent by POST /users/me/email/verify and marks the account's email as verified -- `email_verified` on GET /users/me flips to true. Returns 400 INVALID_OTP when the code is wrong or expired (request a new one), or 422 EMAIL_ALREADY_VERIFIED if it was already confirmed. Shares the same OTP rate-limit bucket as the send step.

Request body (`user.ConfirmEmailRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `otp` | string | yes |  |

Responses: `200`; `400`; `401`; `404`; `422`; `429`; `500`.

#### `POST /users/me/email/verify`

**Send an email-verification code.**

Emails a 6-digit verification code to the signed-in user's address, valid for 15 minutes. Also serves as the RESEND path -- call it again for a new code (the previous one is invalidated). Returns the masked address so the UI can show where the code went; outside production the response also carries `dev_otp` so the code can be read without a mailbox. Returns 422 EMAIL_ALREADY_VERIFIED if there is nothing to do, or 422 EMAIL_NOT_SET if the account has no address. RATE LIMIT: OTP endpoints share ONE bucket of 3 requests per 10 minutes per IP+user across the whole API, so a user who has just used SMS 2FA or password reset may be throttled here.

Responses: `200`; `401`; `404`; `422`; `429`; `500`.

#### `PUT /users/me/profile`

**Update my profile.**

Updates the authenticated individual user's profile fields. Only the fields sent are changed. `first_name` / `last_name` may be sent to CORRECT the name given at registration, but only while it is still ours alone: refused with 422 `IDENTITY_LOCKED` once identity verification is approved or under review, and with 422 `NAME_HELD_BY_PROVIDER` once the user has been registered with the payment provider (the provider's record cannot be updated, so the two would disagree) - in both cases the user must contact support. Re-sending the stored name unchanged is never refused. Names must match the provider's rule: letters from any alphabet (accents included), spaces, hyphens, apostrophes and full stops - no digits or other symbols (400 otherwise). A name refused by the provider at verification time is reported as 422 `NAME_NOT_ACCEPTED` by the KYC initiate endpoints, naming the field to correct here.

Request body (`user.UpdateIndividualProfileRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `address` | `user.AddressRequest` | no |  |
| `employer` | string | no | At most 100 characters. |
| `first_name` | string | no | Names live on the user record, not the profile, and are correctable here only until they reach the payment provider -- see selfNameChange. 1 to 100 characters. |
| `id_country` | string | no | ISO-3166-1 alpha-2 |
| `id_expiry` | string | no | YYYY-MM-DD |
| `id_number` | string | no | 3 to 50 characters. |
| `id_type` | string | no | One of `national_id`, `passport`, `drivers_license`. |
| `last_name` | string | no | 1 to 100 characters. |
| `nationality` | string | no |  |
| `occupation` | string | no | At most 100 characters. |
| `pep` | boolean | no |  |
| `place_of_birth` | string | no | At most 100 characters. |
| `source_of_funds` | string | no | At most 200 characters. |

Responses: `200` (data: `user.IndividualProfileResponse`); `400`; `401`; `422` IDENTITY_LOCKED | NAME_HELD_BY_PROVIDER; `500`.

### User app -- Identity verification (KYC and KYB)

#### `POST /kyb/advanced/initiate`

**Initiate KYB Advanced (corporate).**

Starts an advanced business verification (KYB Level 2) for a corporate account. Requires KYB Standard to have been approved first. Corporate accounts only. If TransFi does not know the company yet, because its profile save could not register it, this registers it first. Anything still missing is 422 CORPORATE_PROFILE_REQUIRED with details.missing; a company under TransFi's review is 422 MANUAL_REVIEW.

Responses: `200` (data: `kyc.KYCInitiateResponse`); `401`; `409` Verification already in progress; `422` Corporate accounts only; company details missing (CORPORATE_PROFILE_REQUIRED); or under the provider's review (MANUAL_REVIEW); `500`; `503` Payment provider unavailable.

#### `POST /kyb/standard/initiate`

**Initiate KYB Standard (corporate).**

Starts a standard business verification (KYB Level 1) for a corporate account. Returns a verify_url to a TransFi/Sumsub hosted business verification flow. Corporate accounts only -- individual users use /kyc/tier1/initiate. If TransFi does not know the company yet, because its profile save could not register it, this registers it first. Anything still missing is 422 CORPORATE_PROFILE_REQUIRED with details.missing; a company under TransFi's review is 422 MANUAL_REVIEW.

Responses: `200` (data: `kyc.KYCInitiateResponse`); `401`; `409` Verification already in progress; `422` Corporate accounts only; company details missing (CORPORATE_PROFILE_REQUIRED); or under the provider's review (MANUAL_REVIEW); `500`; `503` Payment provider unavailable.

#### `POST /kyc/resubmit`

**Resubmit KYC/KYB after rejection.**

Re-initiates identity (or business) verification after a rejection, reusing the type and level of the most recent application. Returns a fresh verify_url. Only valid when kyc_status is "rejected".

Responses: `200` (data: `kyc.KYCInitiateResponse`); `422` Nothing to resubmit.

#### `GET /kyc/status`

**Get KYC/KYB status.**

Returns the authenticated user's current KYC tier, verification status, and recommended next action. Poll this after opening the verify_url to detect when TransFi has processed the result. next_action is one of initiate_kyc_tier1, awaiting_verification, awaiting_review, resubmit_kyc, contact_support, kyc_tier1_complete or kyc_complete. contact_support (with can_retry false) means the verification provider has declined the account for good: a new attempt would be refused, so show a way to reach support instead of a resubmit button.

Responses: `200` (data: `kyc.KYCStatusResponse`); `401`; `500`.

#### `POST /kyc/tier1/initiate`

**Initiate KYC Tier 1 (Standard).**

Starts a Tier 1 identity verification for an individual user. Returns a verify_url hosted by Sumsub (via TransFi). Open this URL in a WebView or browser -- the user submits their government ID and a selfie. TransFi fires a webhook when complete; poll GET /kyc/status to detect the result. Individual users only -- corporate accounts use /kyb/standard/initiate. The first initiation registers the user with the payment provider, which refuses a name containing digits or symbols: that is 422 `NAME_NOT_ACCEPTED` with `details.field` (`first_name` | `last_name`) naming what to correct via PUT /users/me/profile (previously this surfaced as a bare 400 "Invalid request parameters.").

Request body (`kyc.KYCInitiateRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `redirect_url` | string | no |  |

Responses: `200` (data: `kyc.KYCInitiateResponse`); `401`; `409` Verification already in progress; `422` Account not yet registered with payment partner | NAME_NOT_ACCEPTED | PROFILE_INCOMPLETE; `500`.

#### `POST /kyc/tier2/initiate`

**Initiate KYC Tier 2 (Enhanced).**

Starts a Tier 2 enhanced identity verification. Requires the user to have completed Tier 1 first (kyc_tier >= 1). Returns a verify_url for an enhanced Sumsub check. Individual users only.

Request body (`kyc.KYCInitiateRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `redirect_url` | string | no |  |

Responses: `200` (data: `kyc.KYCInitiateResponse`); `401`; `409` Verification already in progress; `422` Account not yet registered with payment partner; `500`.

#### `POST /kyc/tier3/initiate`

**Initiate KYC Tier 3 (Enhanced Due Diligence).**

Starts Tier 3 enhanced due diligence (proof of address + source of funds) for an individual. Runs the advanced Sumsub flow via TransFi; the requested tier is recorded so approval upgrades the user to Tier 3. Individual users only.

Request body (`kyc.KYCInitiateRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `redirect_url` | string | no |  |

Responses: `200` (data: `kyc.KYCInitiateResponse`); `409` Verification already in progress; `422`.

#### `POST /kyc/tier4/initiate`

**Initiate KYC Tier 4 (Full EDD).**

Starts Tier 4 full enhanced due diligence (high-value / PEP, manual compliance review). Runs the advanced provider flow; final approval and limits are set by a compliance officer. Individual users only.

Request body (`kyc.KYCInitiateRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `redirect_url` | string | no |  |

Responses: `200` (data: `kyc.KYCInitiateResponse`); `409` Verification already in progress; `422`.

### User app -- Exchange rates

#### `GET /exchange-rates`

**Public exchange-rate preview (single pair or rate board).** No sign-in needed.

Unauthenticated rate preview (no quote persisted). Use POST /transactions/quote when logged in to lock a quote for sending. TWO MODES. Single pair (unchanged): pass `send_currency` + `send_amount` + `receive_currency` and get a QuoteResponse back. Rate board (new): pass `base` + a comma-separated `quotes` list (max 8) and get `{base_currency, amount, rates[], as_of}` -- one entry per quote currency. In board mode EVERY entry may carry its own `error` object instead of amounts while the rest still succeed, so always check per entry; a corridor with no payment methods configured returns NO_PAYMENT_METHODS_AVAILABLE there rather than failing the whole response. `amount` defaults to 1000 units of the base.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `send_currency` | query | string | no | Single-pair mode: send currency (ISO-3, e.g. GHS) |
| `send_amount` | query | string | no | Single-pair mode: send amount (decimal) |
| `receive_currency` | query | string | no | Single-pair mode: receive currency (ISO-3, e.g. CAD) |
| `receive_payment_code` | query | string | no | Single-pair mode: recipient payout rail code |
| `receive_payment_type` | query | string | no | Single-pair mode: recipient payout type |
| `base` | query | string | no | Board mode: base currency (ISO-3) |
| `quotes` | query | string | no | Board mode: comma-separated quote currencies, max 8 (e.g. USD,EUR,GBP) |
| `amount` | query | string | no | Board mode: notional amount in the base currency (default 1000) |

Responses: `200` (data: `transaction.QuoteResponse`); `400`; `503`.

### User app -- Reference data and payment methods

#### `GET /config/address/autocomplete`

**Address autocomplete (suggestions).**

Returns real-time address suggestions for a partial input from the financial partner. The user should pick one so the address resolves -- the partner validates the submitted address at KYC/user creation, and a hand-typed address often fails. Available to any authenticated user (mobile / teller / admin). `input` is required; `country` (ISO alpha-2) is optional.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `input` | query | string | yes | Partial address text |
| `country` | query | string | no | ISO alpha-2 country (e.g. GH, CA) |

Responses: `200` (data: `list of `financial.AddressSuggestion`); `400` input is required; `503` Address provider unavailable.

#### `GET /config/countries`

**Supported countries.** No sign-in needed.

Public list of countries (code, name, currency, dial code, send/receive flags) for onboarding forms, such as the phone-number country picker. It is a fixed list in the code and does not say which corridors work today: quote a transfer (POST /transactions/quote) to find out whether a corridor can be carried.

Responses: `200` (data: `list of `reference.Country`).

#### `GET /config/currencies`

**Supported currencies.** No sign-in needed.

Public list of supported fiat currencies (code, name, symbol, decimals).

Responses: `200` (data: `list of `reference.Currency`).

#### `GET /config/payment-methods`

**List payment methods (corridor config).**

Returns the payment methods available for a direction/currency from the financial partner, including each method's required recipient fields (use these to build the beneficiary form). Available to any authenticated user (mobile / teller / admin). Results are cached for ~1h. The two directions serve the two halves of a transfer. `direction=withdraw` (currency = receive currency) is how the RECIPIENT is paid -- it feeds `beneficiary.payment_code`/`payment_type` and `payout_details`. `direction=deposit` (currency = send currency) is how the SENDER pays -- it feeds the `send_payment_code`/`send_payment_type` that POST /transactions/send requires. Never hardcode either list: it is per corridor and changes as the provider enables rails.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `direction` | query | string | yes | Direction One of `deposit`, `withdraw`. |
| `currency` | query | string | no | ISO-4217 currency (e.g. GHS, CAD) |
| `user_type` | query | string | no | User type (default individual) One of `individual`, `business`. |

Responses: `200` (data: `list of `financial.PaymentMethod`); `400` Invalid direction; `422` No payment methods configured for this corridor; `503` Payment provider unavailable.

#### `GET /config/purpose-codes`

**Supported transfer purpose codes.** No sign-in needed.

Public list of the transfer purpose codes accepted by the payment provider. The frontend MUST present these (each item has a machine `code` and a human `label`) and send the chosen `code` as `purpose_code` on send/quote endpoints -- arbitrary values (e.g. "services_payment", "family_support") are rejected.

Responses: `200` (data: `list of `financial.PurposeCode`).

### User app -- Transfers

#### `GET /transactions`

**List my transactions.**

Returns the authenticated user's transaction history, newest first, with optional filters. For a TELLER/TELLER_SUPERVISOR the list is scoped to the transactions they PROCESSED (teller_id), not sender-scoped -- a teller is never the sender of record. All other roles get their own (sender-scoped) transactions. CHANGED: `status` is now honoured for EVERY role (it was previously accepted and silently ignored for non-teller callers, so a request that passed it got everything back). `currency` matches either the send or the receive currency. `direction` is derived, not stored -- see the `direction` field note: today only ONRAMP is a credit, so a debit/credit split is not yet a meaningful money-in/money-out view. `category` is the spending bucket of the purpose code (see GET /config/purpose-codes). `search` matches the reference or the recipient name. Dates accept YYYY-MM-DD or RFC3339; a bare `end_date` includes the whole day.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `page` | query | integer | no | Page number (default 1) |
| `limit` | query | integer | no | Page size (default 20, max 100) |
| `status` | query | string | no | Filter by status (e.g. PENDING, PROCESSING, COMPLETED, FAILED, ON_HOLD, CANCELLED, REVERSED) |
| `type` | query | string | no | Filter by transaction type (e.g. REMITTANCE, TELLER_SEND, ONRAMP, OFFRAMP) |
| `currency` | query | string | no | 3-letter code matching either send or receive currency |
| `direction` | query | string | no | debit \| credit |
| `category` | query | string | no | Spending category (see GET /config/purpose-codes) |
| `start_date` | query | string | no | YYYY-MM-DD or RFC3339 |
| `end_date` | query | string | no | YYYY-MM-DD or RFC3339 |
| `search` | query | string | no | Match reference or recipient name (max 64 chars) |

Responses: `200` (data: `list of `transaction.TransactionResponse`); `400`; `401`.

#### `POST /transactions/bulk`

**Bulk / payroll payment.**

`send_payment_type` (the SENDER's funding rail -- see POST /transactions/send) is REQUIRED and applies to the WHOLE batch: every child send is funded the same way. Each item is quoted and sent like POST /transactions/send, so the same checks apply (routing; the sender's KYC tier limits for individual accounts). An item whose route changed between its quote and its send is quoted once more automatically before it is reported failed. Creates a batch of sends to saved beneficiaries (corporate accounts). The batch is returned immediately in status "processing" with every item "pending"; it is then processed asynchronously and each item becomes an independent child transaction with its own checkout URL. Poll GET /transactions/bulk/{reference} for progress (status processing -> created|partial|failed). Requires an Idempotency-Key header. Per-item failures are reported in the batch without failing the whole request.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `Idempotency-Key` | header | string | yes | Unique UUID per attempt |

Request body (`transaction.BulkSendRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `purpose_code` | string | yes |  |
| `receive_currency` | string | yes |  |
| `send_currency` | string | yes |  |
| `send_payment_type` | string | yes | SendPaymentType is how the SENDER funds the whole batch (their deposit rail); see SendRequest. Batch-level: every child send uses it. |
| `items` | list of `transaction.BulkSendItem` | no |  |
| `receive_payment_code` | string | no |  |
| `receive_payment_type` | string | no |  |
| `send_payment_code` | string | no |  |
| `upload_id` | string | no | UploadID hydrates Items from a validated spreadsheet upload. |

Responses: `201` (data: `transaction.TransactionBatch`); `400`.

#### `GET /transactions/bulk/template`

**Download the bulk-payment spreadsheet template.**

Returns an empty payment template with the exact column headers the upload endpoint expects -- Bank Name, Account Number, Account Name, Amount, Description -- plus two example rows. Defaults to XLSX; pass `?format=csv` for CSV. This is a FILE download, not the standard JSON envelope. Always start from this file: the parser matches columns by header name (case-, space- and punctuation-insensitive, so "account_number" and "ACCOUNT NO." also work) rather than by position, but the three required columns are Account Number, Account Name and Amount.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `format` | query | string | no | xlsx (default) or csv |

Responses: `200`; `401`.

#### `POST /transactions/bulk/upload`

**Upload a bulk-payment spreadsheet.**

Accepts a multipart `file` (.xlsx or .csv, max 2 MB, max 200 payment rows) and parses it into rows. Nothing is sent and no money moves -- this only parses. Returns an `upload_id` plus every parsed row with its 1-based spreadsheet row number so errors can be pointed at the right line. Fully blank rows are skipped (trailing empty spreadsheet rows are normal). NEXT STEP: POST /transactions/bulk/validate with the returned `upload_id`. Parsed rows are held for 24 HOURS and are scoped to the uploading user; after that you must upload again. Corporate accounts only.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `file` | formData | file | yes | Spreadsheet (.xlsx or .csv) |

Responses: `200` (data: `transaction.BulkUpload`); `400`; `401`; `403`; `422`; `503`.

#### `POST /transactions/bulk/validate`

**Validate a bulk-payment upload.**

Checks every parsed row and tries to resolve it to one of your saved beneficiaries by its Account Number: a bank account number, or for a mobile-money payee the phone number, written with or without the country code or the leading 0 (0545707532, 545707532, +233 54 570 7532). Each row comes back as `matched` (linked to a `beneficiary_id`, ready to send), `unmatched` (valid but no saved beneficiary -- `suggested_action: create_beneficiary`; or a number two saved beneficiaries share -- `suggested_action: remove_duplicate_beneficiary`, with an `error`) or `invalid` (with a specific `error`). IMPORTANT -- account names are ALWAYS reported as `name_verification: "unverified_name"`: confirming that a name belongs to an account requires a third-party bank account-name verification service, which is not connected, so we never claim a name was verified. Unmatched rows are NOT auto-created as beneficiaries -- an unverified account number silently becoming a saved payee is a fraud vector; save them with POST /beneficiaries and call validate again. When every row is matched, submit with POST /transactions/bulk passing `upload_id`. Corporate accounts only.

Request body (`transaction.ValidateUploadRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `upload_id` | string | yes |  |

Responses: `200` (data: `transaction.BulkUpload`); `400`; `401`; `403`; `404`; `422`; `503`.

#### `GET /transactions/bulk/{reference}`

**Get a bulk batch.**

Returns a bulk/payroll batch with each item's child transaction reference, status, and checkout URL.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Batch reference |

Responses: `200` (data: `transaction.TransactionBatch`); `404`.

#### `POST /transactions/quote`

**Create a remittance quote.**

Prices a cross-border send: how much the recipient receives for a given send amount. Internally chains a payin quote (send fiat -> USDC) and a payout quote (USDC -> receive fiat). The returned quote_id is short-lived (~90s) and is required by POST /transactions/send. The stablecoin settlement leg is internal and invisible to the user; both send and receive amounts are fiat. Pass `send_payment_type` (+ optional `send_payment_code`) -- the SENDER's funding rail, from GET /config/payment-methods?direction=deposit&currency=&lt;send_currency> -- to price the payin leg on the rail actually charged. Doing so LOCKS the quote to that rail: POST /transactions/send inherits it, and sending on a different one returns 422 QUOTE_METHOD_MISMATCH. ROUTING: the server decides which payment provider carries each leg and prices the quote on that route. Send `receive_country` (ISO alpha-2) whenever you know it, and always for a currency several countries share (XOF, XAF, EUR, USD) -- without it only currency-level routing rules apply. Refusals: 503 PROVIDER_UNAVAILABLE (no provider can carry this route right now; retry later), 422 UNSUPPORTED_CORRIDOR (no provider serves it), 422 CORRIDOR_BLOCKED (an administrator has blocked it). Provider names never appear in the response. KYC tier limits are checked at send, not here.

Request body (`transaction.QuoteRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `receive_currency` | string | yes | Example: `CAD`. |
| `send_currency` | string | yes | Example: `GHS`. |
| `receive_amount` | string | no | Example: `25.00`. |
| `receive_country` | string | no | Optional: the recipient's country (ISO alpha-2). Send it whenever it is known: the payment provider is chosen per country, and for a currency several countries share (XOF, XAF, EUR, USD) it cannot be derived. A transfer sent to a recipient in another country is re-checked against that country's routing rules, and refused with 409 ROUTE_CHANGED (request a new quote with receive_country) only if they do not allow the quoted route. Example: `NG`. |
| `receive_payment_code` | string | no | Optional: the recipient payout rail, refines the payout-leg rate. Example: `interac`. |
| `receive_payment_type` | string | no | Example: `bank_transfer`. |
| `send_amount` | string | no | Provide EXACTLY ONE of send_amount (price by what the sender pays) or receive_amount (price so the recipient receives exactly this). Example: `100.00`. |
| `send_payment_code` | string | no | Optional: the SENDER's funding rail (how they will pay for this transfer). Fetch it from GET /config/payment-methods?direction=deposit&currency=&lt;send_currency>. Supplying it here prices the payin leg on the rail actually charged and locks it onto the quote, so POST /transactions/send inherits it. The rail is REQUIRED at send time, so pass it here whenever the user has already chosen. Example: `mtn`. |
| `send_payment_type` | string | no | Example: `local_wallet`. |

Responses: `200` (data: `transaction.QuoteResponse`); `400` Invalid amount/currency; `401`; `422` Amount outside provider limits, UNSUPPORTED_CORRIDOR or CORRIDOR_BLOCKED; `503` PROVIDER_UNAVAILABLE, or PRICING_TIMEOUT (pricing ran out of time; retry).

#### `GET /transactions/scheduled`

**List scheduled payments.**

Returns the authenticated user's scheduled/recurring payments and their next run time.

Responses: `200` (data: `list of `transaction.ScheduledPayment`).

#### `POST /transactions/scheduled`

**Schedule a recurring/future send.**

Creates a scheduled or recurring send to a SAVED beneficiary. At each run the backend creates the transaction and notifies you with a fresh checkout link (the MVP is pass-through, so it can't auto-charge). Frequency is once|daily|weekly|monthly. `send_payment_type` (the SENDER's funding rail -- see POST /transactions/send) is REQUIRED, because nobody is present to choose one when a run fires. Schedules created before this field existed cannot run and must be cancelled and recreated. Each run is quoted and sent like POST /transactions/send, so the same checks apply (KYC tier limits, routing). A run whose route changed between its quote and its send is quoted once more automatically; a provider outage (5xx) keeps the run and retries it hourly, up to six times, before you are told.

Request body (`transaction.CreateScheduledRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `beneficiary_id` | string | yes |  |
| `frequency` | string | yes | One of `once`, `daily`, `weekly`, `monthly`. |
| `purpose_code` | string | yes |  |
| `receive_currency` | string | yes |  |
| `send_amount` | string | yes |  |
| `send_currency` | string | yes |  |
| `send_payment_type` | string | yes | SendPaymentType is how the SENDER funds each run (their deposit rail); see SendRequest. Required, because no one is present at run time to choose it. |
| `end_at` | string | no | RFC3339; optional |
| `payment_reference` | string | no | PaymentReference is put on every run's transfer; see SendRequest. At most 140 characters. |
| `receive_payment_code` | string | no |  |
| `receive_payment_type` | string | no |  |
| `send_payment_code` | string | no |  |
| `start_at` | string | no | RFC3339; default now |

Responses: `201` (data: `transaction.ScheduledPayment`); `400`.

#### `DELETE /transactions/scheduled/{id}`

**Cancel a scheduled payment.**

Cancels an active scheduled/recurring payment so no further runs occur.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Scheduled payment id |

Responses: `200`; `404`.

#### `POST /transactions/send`

**Send a remittance.**

Initiates a remittance against a quote. Creates the transaction and a payin order, returning a checkout_url the SENDER must open to pay. The payout to the recipient is triggered automatically once the payin settles (via webhook). Requires KYC-approved status. `send_payment_type` is REQUIRED: it is how the SENDER funds this transfer (their deposit rail), which is a different thing from `beneficiary.payment_type` (how the RECIPIENT is paid). Get the values from GET /config/payment-methods?direction=deposit&currency=&lt;send_currency> -- `type` -> `send_payment_type`, `code` -> `send_payment_code`. The payment provider rejects a collection order without it. You may omit both if the quote was already created with them. Requires the Idempotency-Key header (UUID). A replay with the same key returns the original transaction without creating a new one -- EXCEPT when the earlier attempt failed before any payment order existed (no funds were collected), in which case the retry creates a fresh attempt instead of returning the dead transaction. Before anything is written the send re-checks, in this order: the quote's channel (400 INVALID_QUOTE for a quote made at a counter); the sender's KYC tier limits -- individuals only, in USD against a rolling 24 hours and the calendar month (UTC), counting transfers started and not cancelled -- (422 TIER_LIMIT_EXCEEDED with `period`, `limit_usd`, `used_usd`, `remaining_usd`; 503 LIMIT_CHECK_UNAVAILABLE is retryable); the quote's route (409 ROUTE_CHANGED: request a new quote, with `receive_country` -- the sender then sees the new price; 422 CORRIDOR_BLOCKED; 503 PROVIDER_UNAVAILABLE); and, on a route where one provider collects and another pays out, that the payout provider's float covers it (503 PAYOUT_FLOAT_LOW). Optional `success_redirect_url` / `failure_redirect_url` control where the provider returns the sender's browser after the hosted checkout -- pass your own (e.g. http://localhost:3000/payment/complete in development, or a mobile deep link) instead of the server default. They must point at an origin in this deployment's ALLOWED_ORIGINS list, otherwise the request is rejected with 400 INVALID_REDIRECT_URL: an unvalidated post-payment redirect would be a phishing hand-off. The values are snapshotted onto the transaction, so a held transfer resumes to the same destination.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `Idempotency-Key` | header | string | yes | Unique key to make this send idempotent (UUID) |

Request body (`transaction.SendRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `purpose_code` | string | yes | Example: `friends_and_family_transfer`. |
| `quote_id` | string | yes |  |
| `send_payment_type` | string | yes | SendPaymentType is how the SENDER funds this transfer (their deposit rail) -- distinct from beneficiary.payment_type, which is how the RECIPIENT is paid. The payment provider rejects a payin without it. Take the values from GET /config/payment-methods?direction=deposit&currency=&lt;send_currency>: `type` -> send_payment_type, `code` -> send_payment_code. Example: `local_wallet`. |
| `beneficiary` | `transaction.BeneficiaryInput` | no |  |
| `beneficiary_id` | string | no |  |
| `failure_redirect_url` | string | no | Example: `http://localhost:3000/payment/failed`. |
| `payment_reference` | string | no | PaymentReference is the sender's own reference for this payment -- an invoice or purchase-order number -- so both sides can cross-check it. Optional, at most 140 characters, no line breaks. Shown on the transfer, its receipt (and PDF) and the recipient's email notification. To attach the invoice itself, upload it with POST /transactions/{reference}/documents. At most 140 characters. Example: `INV-2026-0042`. |
| `send_payment_code` | string | no | Example: `mtn`. |
| `success_redirect_url` | string | no | SuccessRedirectURL / FailureRedirectURL are where the provider returns the sender's browser after they finish or abandon the hosted checkout. Optional -- when omitted the server-configured defaults apply. Must point at an origin in this deployment's ALLOWED_ORIGINS list, otherwise the request is rejected with 400 INVALID_REDIRECT_URL: an unvalidated post-payment redirect would be a phishing hand-off. Example: `http://localhost:3000/payment/complete`. |

Responses: `201` (data: `transaction.TransactionResponse`); `400` Validation error; `401`; `409` Idempotency conflict, or ROUTE_CHANGED (request a new quote); `422` KYC required / quote expired / TIER_LIMIT_EXCEEDED / CORRIDOR_BLOCKED; `503` PROVIDER_UNAVAILABLE, PAYOUT_FLOAT_LOW, LIMIT_CHECK_UNAVAILABLE or PRICING_TIMEOUT (retry with the same Idempotency-Key).

#### `GET /transactions/{reference}`

**Get a transaction.**

Returns one transaction (by reference) owned by the authenticated user. If the transfer is still in flight, this endpoint ASKS THE PROVIDER for its true state before responding and applies whatever it reports, so a status advances even when the completion webhook never arrived -- which is always the case against a local development server the provider cannot reach. The check is throttled to roughly once every 20 seconds per transaction and is best-effort: an unreachable provider returns the last known state rather than an error.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Transaction reference (e.g. TX-...) |

Responses: `200` (data: `transaction.TransactionResponse`); `401`; `404`.

#### `POST /transactions/{reference}/cancel`

**Cancel a transfer.**

Cancels a transfer the sender hasn't paid for yet (status INITIATED or PENDING). No funds have been collected, so no ledger entries are posted. Completed/processing transfers cannot be cancelled. Also refused (422 CANNOT_CANCEL) once a payout has been sent to the payment provider, even while the transfer reads PENDING: a teller send whose payout is still being confirmed is PENDING with a payout in flight, and cancelling it could leave the recipient paid and the transfer marked cancelled.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Transaction reference |

Responses: `200` (data: `transaction.TransactionResponse`); `404`; `422` Cannot cancel in current state.

#### `GET /transactions/{reference}/documents`

**List a transfer's documents.**

Returns the documents attached to a transfer you can see -- as its sender, or as the teller who processed it -- oldest first, each with a signed download `url` valid for 15 minutes (fetch again for a fresh link). Documents a merchant attached to a payment made on your behalf are included (`uploaded_via: merchant`). Returns an empty list when there are none.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Transaction reference |

Responses: `200` (data: `list of `transaction.TransactionDocument`); `401`; `404`; `500`.

#### `POST /transactions/{reference}/documents`

**Attach a document to a transfer.**

Attaches a file -- typically the INVOICE a business payment settles -- to one of your own transfers, so both sides can cross-check it. multipart/form-data: `file` (required; PDF, JPEG, PNG, WebP, Word or Excel, at most 10 MB -- the size is enforced while reading, not trusted from the header), `doc_type` (required: invoice | purchase_order | contract | proof_of_payment | other -- an unknown type is 400, never filed as "other"), `name` (optional display name, defaults to the filename). At most 5 documents per transfer (422 TOO_MANY_DOCUMENTS). Allowed at any status, including after completion. Only the SENDER may attach. Files are stored privately; the response carries a signed `url` valid for 15 minutes and the storage path is never returned. The document names appear on GET /transactions/{reference}/receipt (and its PDF) under `attachments`. To put an invoice NUMBER on the transfer itself, send `payment_reference` on POST /transactions/send. 503 when document storage is not configured.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Transaction reference |
| `file` | formData | file | yes | Document |
| `doc_type` | formData | string | yes | invoice \| purchase_order \| contract \| proof_of_payment \| other |
| `name` | formData | string | no | Display name |

Responses: `201` (data: `transaction.TransactionDocument`); `400` Missing file, unknown doc_type, unsupported type, too large; `401`; `404` Not your transfer; `422` TOO_MANY_DOCUMENTS; `500`; `503` Document storage unavailable.

#### `GET /transactions/{reference}/receipt`

**Transaction receipt (JSON or PDF).**

Returns the receipt for a COMPLETED transaction the user owns. Defaults to the structured JSON fields so the client can render its own layout. Pass `?format=pdf` to get a ready-made branded PDF instead -- that response is a FILE download (Content-Disposition attachment), not the standard JSON envelope, so do not try to parse it as JSON. NOTE: the PDF uses Latin-1 core fonts; characters outside that range (e.g. non-Latin scripts in a recipient name) render as "?" until a Unicode font is embedded.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Transaction reference |
| `format` | query | string | no | json (default) or pdf |

Responses: `200` (data: `transaction.ReceiptResponse`); `404`; `422` Receipt available only once completed; `500`.

#### `POST /transactions/{reference}/simulate`

**Simulate a transfer's provider status (SANDBOX ONLY).**

Drives one leg of YOUR OWN transfer to a provider order status, WAITS for the provider to apply it, reads the result back through the normal webhook path, and returns the transfer plus a simulation block saying what happened and what to do next. Sandbox only - in production the payment partner refuses the call and nothing changes, because this endpoint never sets a status itself. A REMITTANCE HAS TWO LEGS and completing one takes two calls: {"status":"fund_settled"} settles the PAYIN (the customer's money), which moves the transfer to PROCESSING and creates the payout; then {"leg":"payout","status":"fund_settled"} settles the PAYOUT, which completes it. simulation.next_step names the next call. The provider applies a simulation asynchronously (it reports fund_processing first); this endpoint polls for up to about 12 seconds and returns 200 with simulation.applied=true once the provider has reached the status, or 202 with applied=false if it is still applying - then poll GET /transactions/{reference} rather than simulating again. A retry is safe either way: if the order is already at the requested status the provider is not asked again. If the payin settled but the payout could not be created (for example the provider refused the recipient's details), the transfer is ON_HOLD and this returns 422 PAYOUT_NOT_CREATED with the reason - an administrator releases it with POST /admin/transactions/{reference}/release once the details are fixed. A payout that was requested but whose answer never reached us (the create timed out) returns 422 PAYOUT_OUTCOME_UNKNOWN: it is confirmed automatically, usually within ten minutes - do not release or retry it; poll GET /transactions/{reference}. A leg the provider has already finished returns 422 LEG_ALREADY_TERMINAL naming the provider's status. The provider validates the status PER ORDER TYPE: a payin accepts fund_settled, fund_failed, expired and manual_review; asset_* is refused on a payin with 400 SIMULATION_STATUS_UNSUPPORTED; an illegal transition returns 422 SIMULATION_TRANSITION_REFUSED. error_code is passed through so a specific failure can be reproduced. A transfer you did not send (or process as the teller) returns 404, never 403.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Transaction reference |

Request body (`transaction.SimulateRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `status` | string | yes | Status is one of SimulatableStatuses(). Example: `fund_settled`. |
| `error_code` | string | no | ErrorCode is passed to the provider for a failure status, so a specific failure can be reproduced. Example: `BEHAVIORAL_CHECK_FAILED`. |
| `leg` | string | no | Leg selects which leg to move: "payin", "payout", "onramp" or "offramp". Optional -- defaults to the transfer's first leg that is not already settled or failed, which is the one a caller means in every single-leg case and in the usual payin-then-payout order. Example: `payin`. |

Responses: `200` The provider applied the status (data: `transaction.SimulateResponse`); `202` Accepted; the provider is still applying it (data: `transaction.SimulateResponse`); `400` Unknown status; `403` Simulation disabled outside sandbox; `404` Not your transfer, or no such leg; `422` No leg available to simulate, leg already terminal, payout not created, or payout outcome still being confirmed.

#### `GET /transactions/{reference}/tracking`

**Track a transaction.**

Returns an ordered lifecycle timeline (created -> collection -> payout -> completed/failed) for a transaction the user owns. Use it for the tracking screen. Like GET /transactions/{reference}, an in-flight transfer is reconciled against the provider before responding (throttled, best-effort), so the timeline advances even when the completion webhook never reached this host.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Transaction reference |

Responses: `200` (data: `transaction.TrackingResponse`); `404`.

### User app -- Saved recipients

#### `GET /beneficiaries`

**List my beneficiaries.**

Returns the authenticated user's saved payout recipients, newest first, paginated.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `page` | query | integer | no | Page (default 1) |
| `limit` | query | integer | no | Page size (default 20, max 100) |

Responses: `200` (data: `list of `beneficiary.BeneficiaryResponse`); `401`.

#### `POST /beneficiaries`

**Create a beneficiary.**

Saves a payout recipient for reuse in the send flow. payout_details holds the corridor-specific fields (e.g. Interac email, IBAN, bank account) and is encrypted at rest. Fetch the required keys for a corridor from the payment-methods config.

Request body (`beneficiary.CreateBeneficiaryRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `country` | string | yes |  |
| `currency` | string | yes |  |
| `name` | string | yes | 1 to 140 characters. |
| `payment_code` | string | yes |  |
| `payment_type` | string | yes | One of `bank_transfer`, `card`, `local_wallet`. |
| `payout_details` | object | yes |  |
| `type` | string | yes | One of `individual`, `business`. |
| `nickname` | string | no |  |

Responses: `201` (data: `beneficiary.BeneficiaryResponse`); `400`; `401`.

#### `GET /beneficiaries/{id}`

**Get a beneficiary.**

Returns a single saved beneficiary (by id) owned by the authenticated user.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Beneficiary ID |

Responses: `200` (data: `beneficiary.BeneficiaryResponse`); `401`; `404`.

#### `PUT /beneficiaries/{id}`

**Update a beneficiary.**

Updates editable fields of a saved beneficiary; only provided fields change.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Beneficiary ID |

Request body (`beneficiary.UpdateBeneficiaryRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | no |  |
| `nickname` | string | no |  |
| `payment_code` | string | no |  |
| `payment_type` | string | no | One of `bank_transfer`, `card`, `local_wallet`. |
| `payout_details` | object | no |  |

Responses: `200` (data: `beneficiary.BeneficiaryResponse`); `400`; `404`.

#### `DELETE /beneficiaries/{id}`

**Delete a beneficiary.**

Permanently removes a saved beneficiary owned by the authenticated user.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Beneficiary ID |

Responses: `200`; `404`.

#### `POST /beneficiaries/{id}/verify`

**Verify a beneficiary.**

Validates a saved beneficiary's payout details and marks it verified. (MVP: structural validation of name + payout fields; production would call the partner's account/name-verification API.)

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Beneficiary id |

Responses: `200` (data: `beneficiary.BeneficiaryResponse`); `404`; `422` Verification failed.

### User app -- Invoices

#### `GET /invoices`

**List your invoices.**

Returns the invoices YOU issued, newest first. Another user's invoices are never visible - every read is keyed on the issuer. Filter with ?status=active|paid|void|overdue. NOTE on overdue: it is DERIVED, not stored - an invoice reads overdue when it is still active and past its due_date, so the status field can differ from what is in the database and an invoice with no due_date is never overdue. Each row carries total (amount x max_qty) so clients do not each multiply decimal strings and round differently.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `status` | query | string | no | active, paid, void or overdue |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit (max 100) |

Responses: `200` (data: `list of `invoice.View`); `401`.

#### `POST /invoices`

**Issue an invoice.**

Creates an invoice for a customer you name. account_name is free text on purpose - an invoice is often raised against somebody with no Syka account, and requiring one would make the register useless for exactly those customers. amount is the UNIT price and MUST be sent as a decimal STRING ("1200.80"), never a JSON number: money is never represented as a float here. min_qty and max_qty bound how many units may be paid for and both default to 1; max_qty below min_qty is a 400. due_date is optional YYYY-MM-DD and an invoice without one is never overdue; with one, it becomes overdue at the END of that day, not the start. The invoice is created active and is not shareable until you call POST /invoices/{id}/share.

Request body (`invoice.CreateRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `account_name` | string | yes | 1 to 200 characters. |
| `amount` | string | yes | Amount is the unit price as a decimal STRING, never a number: a float64 cannot represent money exactly and JSON has only float64. Example: `1200.80`. |
| `currency` | string | yes | Example: `GHS`. |
| `description` | string | yes | 1 to 500 characters. |
| `due_date` | string | no | DueDate is YYYY-MM-DD. Without one an invoice is never overdue. Example: `2026-10-31`. |
| `max_qty` | integer | no |  |
| `min_qty` | integer | no | MinQty/MaxQty bound how many units may be paid for. Both default to 1. |
| `payout_rail` | `invoice.PayoutRailRequest` | no | PayoutRail is how the ISSUER wants to be paid. Optional: without it the invoice is a register entry settled with mark-paid, which is what it was before. With it, a signed-in recipient can pay it from the share link. |

Responses: `201` (data: `invoice.View`); `400` Invalid amount, quantities or due date; `401`.

#### `GET /invoices/shared/{token}`

**Open a shared invoice.**

Resolves an invoice from a share token so a recipient can see what they are being asked to pay: who issued it, for what, how much, and whether it is still outstanding. Requires a signed-in Syka user - the payment provider only collects from a registered, verified account, so there is no anonymous checkout. This is the ONE invoice read not scoped to the issuer, which is the whole purpose of the token; it is safe because the token is unguessable, is the only way in, and is never returned by any other endpoint. The token is not echoed back in the response. `payable` says whether POST /invoices/shared/{token}/pay will work and `not_payable_reason` says why not when it is false - already paid, withdrawn, somebody else already paying it, or the issuer never nominated a payout rail. `payment_label` names the rail the money will go to (for example "mtn (local_wallet), GH") WITHOUT revealing the issuer''"'"'s account number: holding the share token must not expose their bank details, so the payer clicks pay and the server builds the transfer.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `token` | path | string | yes | Share token |

Responses: `200` (data: `invoice.PayableView`); `401`; `404` No such link.

#### `POST /invoices/shared/{token}/pay`

**Pay a shared invoice.**

Pays somebody else's invoice from its share link, as an ordinary transfer to the rail the issuer nominated. Requires `Idempotency-Key` and the `quote_id` from POST /invoices/shared/{token}/quote. You must be signed in. THE MONEY DOES NOT LAND IN A SYKA BALANCE - it is sent to the issuer's own mobile money or bank account, exactly like any other transfer, because Syka holds no customer funds and every wallet balance is permanently zero. The response is the ordinary transaction, including `checkout_url` where the provider collects from you. THE FIRST PAYER CLAIMS THE INVOICE: a second person opening the same link gets 409 INVOICE_ALREADY_CLAIMED, so one bill cannot be paid twice. A payment that fails before reaching the provider releases the claim, so a genuine retry is never blocked. The invoice reads `paid` only when the transfer COMPLETES, not when you start it - an abandoned checkout is not a payment - and it then carries `payment_ref`, which is what distinguishes a payment we can verify from one the issuer simply recorded with mark-paid.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `token` | path | string | yes | Share token |
| `Idempotency-Key` | header | string | yes | UUID |
| `quote_id` | query | string | yes | Quote from /quote |

Request body (`invoice.PayRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `send_payment_type` | string | yes | SendPaymentType / SendPaymentCode are how the PAYER funds it -- their own deposit rail, from GET /config/payment-methods?direction=deposit&currency=&lt;your currency>. Required for the same reason POST /transactions/send requires it: the provider refuses a collection order without one. At most 60 characters. |
| `purpose_code` | string | no | At most 40 characters. |
| `quantity` | integer | no | Quantity is how many units to pay for, within the invoice's min/max. Defaults to min_qty. |
| `send_currency` | string | no | SendCurrency is what the payer pays in. Defaults to the invoice currency. |
| `send_payment_code` | string | no | At most 60 characters. |

Responses: `201` (data: `transaction.TransactionResponse`); `400`; `401`; `404`; `409` Already claimed, or a replayed idempotency key; `422` Not payable, or the quote expired; `503`.

#### `POST /invoices/shared/{token}/quote`

**Price a payment against a shared invoice.**

Prices paying somebody else's invoice from its share link. You must be SIGNED IN - there is no anonymous checkout anywhere on this platform, because the payment provider only ever collects from a registered, verified account. The quote is priced RECEIVE-ANCHORED, so the issuer receives exactly the invoice amount and you pay that plus the fee; the quote is valid for 90 seconds and its `quote_id` is what POST /invoices/shared/{token}/pay takes. `send_payment_type` is how YOU fund it - your own deposit rail from GET /config/payment-methods?direction=deposit&currency=&lt;your currency> - and is required for the same reason the ordinary send requires it. `quantity` defaults to the invoice's min_qty and must fall within min_qty..max_qty. Returns 422 INVOICE_NOT_PAYABLE if the issuer has not set up a way to be paid through Syka, if the invoice is already paid or withdrawn, or 409 INVOICE_ALREADY_CLAIMED if somebody else is already paying it.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `token` | path | string | yes | Share token |

Request body (`invoice.PayRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `send_payment_type` | string | yes | SendPaymentType / SendPaymentCode are how the PAYER funds it -- their own deposit rail, from GET /config/payment-methods?direction=deposit&currency=&lt;your currency>. Required for the same reason POST /transactions/send requires it: the provider refuses a collection order without one. At most 60 characters. |
| `purpose_code` | string | no | At most 40 characters. |
| `quantity` | integer | no | Quantity is how many units to pay for, within the invoice's min/max. Defaults to min_qty. |
| `send_currency` | string | no | SendCurrency is what the payer pays in. Defaults to the invoice currency. |
| `send_payment_code` | string | no | At most 60 characters. |

Responses: `200` (data: `transaction.QuoteResponse`); `400`; `401`; `404`; `409` Somebody else is already paying it; `422` Not payable; `503`.

#### `GET /invoices/{id}`

**Get one of your invoices.**

Full detail for an invoice YOU issued, including the derived status, the total, and the share path once one has been minted. An invoice belonging to another user returns 404, not 403, so invoice ids cannot be probed - and a malformed id returns 404 for the same reason, because distinguishing the two would tell a caller which ids exist.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Invoice ID |

Responses: `200` (data: `invoice.View`); `401`; `404`.

#### `PUT /invoices/{id}`

**Edit an unpaid invoice.**

Changes an invoice that is still active. Every field is optional and omitted fields are left alone. A PAID invoice is refused with 422 INVOICE_PAID - it is the record of a payment that happened and is not rewritten - and a withdrawn one with 422 INVOICE_VOID. amount stays a decimal STRING and must be positive; quantities are re-validated against each other, so raising min_qty above the existing max_qty is a 400 rather than a silently unpayable invoice.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Invoice ID |

Request body (`invoice.UpdateRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `account_name` | string | no | 1 to 200 characters. |
| `amount` | string | no |  |
| `currency` | string | no |  |
| `description` | string | no | 1 to 500 characters. |
| `due_date` | string | no |  |
| `max_qty` | integer | no |  |
| `min_qty` | integer | no |  |
| `payout_rail` | `invoice.PayoutRailRequest` | no | PayoutRail replaces how the issuer wants to be paid. Omit it to leave the existing rail alone. |

Responses: `200` (data: `invoice.View`); `400`; `401`; `404`; `422` Paid or withdrawn.

#### `DELETE /invoices/{id}`

**Withdraw an invoice.**

Withdraws an unpaid invoice. It is a STATUS CHANGE, not a delete: a link you already shared then resolves to a withdrawn invoice rather than a 404 a recipient would read as a broken link, and you keep the record of having raised it. A paid invoice is refused with 422 INVOICE_PAID. Withdrawing an already-withdrawn invoice succeeds and changes nothing.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Invoice ID |

Responses: `200`; `401`; `404`; `422` Already paid.

#### `POST /invoices/{id}/duplicate`

**Duplicate an invoice.**

Creates a NEW active invoice with the same customer, description, amount, currency and quantities. Deliberately does NOT copy the share link, the paid state or the due date: the copy is a new invoice that happens to have the same contents, and inheriting the original's link would let one payment appear to settle two. Works from a paid or withdrawn invoice too - copying the contents of a finished invoice is the common case for a repeat customer.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Invoice ID to copy |

Responses: `201` (data: `invoice.View`); `401`; `404`.

#### `POST /invoices/{id}/mark-paid`

**Record a payment made outside Syka.**

Marks YOUR invoice paid when the customer paid you by some other route - cash, a bank transfer, anything that did not pass through Syka. The optional note records how. An invoice settled this way has NO payment_ref, and one paid through Syka does: the two are deliberately distinguishable, because a Syka payment is verifiable and this is your own word for it. Idempotent - marking an already-paid invoice paid succeeds and changes nothing. A withdrawn invoice is refused with 422 INVOICE_VOID.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Invoice ID |

Request body (`invoice.MarkPaidRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `note` | string | no | At most 500 characters. |

Responses: `200` (data: `invoice.View`); `401`; `404`; `422` Withdrawn.

#### `POST /invoices/{id}/share`

**Get the shareable link for an invoice.**

Mints an unguessable share token and returns share_url_path, the path a recipient opens (GET /invoices/shared/{token}). A PATH rather than an absolute URL, because the API is reached on a different host per environment and the server cannot reliably know which one you came through - prefix it with your own base URL. Calling it again returns the SAME token, so a link you already sent keeps working. The token is separate from the invoice id on purpose: sharing one invoice must not expose an id space somebody could walk. A withdrawn invoice cannot be shared (422 INVOICE_VOID). IMPORTANT: the recipient must be a signed-in Syka user - the payment provider only collects from a registered, verified account, so there is no link a stranger can pay.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Invoice ID |

Responses: `200` (data: `invoice.View`); `401`; `404`; `422` Withdrawn.

### User app -- Notifications

#### `GET /notifications`

**List my notifications.**

Returns the authenticated user's in-app notifications, newest first, paginated. Optional `type` narrows the feed to one kind: transaction | kyc | security | system | rate_alert (fired FX-rate alerts -- use this for the treasury alert feed). An unknown type is a 400, never an unfiltered list.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `page` | query | integer | no | Page (default 1) |
| `limit` | query | integer | no | Page size (default 20, max 100) |
| `type` | query | string | no | Filter: transaction \| kyc \| security \| system \| rate_alert |

Responses: `200` (data: `list of `notification.notificationResponse`); `400` Unknown type; `401`.

#### `GET /notifications/preferences`

**Get notification preferences.**

Returns the user's notification channel preferences (in-app, email, SMS, push).

Responses: `200` (data: `notification.preferences`).

#### `PUT /notifications/preferences`

**Update notification preferences.**

Updates the user's notification channel toggles; omitted channels are left unchanged.

Request body (`notification.UpdatePreferencesRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `email` | boolean | no |  |
| `in_app` | boolean | no |  |
| `push` | boolean | no |  |
| `sms` | boolean | no |  |

Responses: `200` (data: `notification.preferences`); `400`.

#### `POST /notifications/read-all`

**Mark all notifications read.**

Marks all of the authenticated user's unread notifications as read.

Responses: `200`; `401`.

#### `POST /notifications/{id}/read`

**Mark a notification read.**

Marks a single notification (by id) as read for the authenticated user.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Notification ID |

Responses: `200`; `404`.

### User app -- Rate alerts

#### `GET /rate-alerts`

**List rate alerts.**

Returns the user's FX-rate alerts. Each fires once when the live corridor rate crosses the target.

Responses: `200` (data: `list of `ratealert.RateAlert`).

#### `POST /rate-alerts`

**Create a rate alert.**

Creates an FX-rate alert for a corridor. direction=above fires when the rate rises to/above target_rate; below fires when it falls to/below it. You're notified once (notification type `rate_alert`, so GET /notifications?type=rate_alert lists fired alerts), then the alert deactivates. Optional `title` (max 60) labels the alert and becomes the notification title; optional `note` (max 280) is kept with it. These are the trigger fields for the RATE category of the treasury custom-alert form; balance and yield alerts are not offered because Syka holds no customer balances and has no yield product. A corridor the provider cannot price is retried with a growing backoff (5 minutes doubling to 6 hours), so an alert on a corridor that is not enabled stays active but is checked rarely.

Request body (`ratealert.CreateRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `direction` | string | yes | One of `above`, `below`. |
| `receive_currency` | string | yes |  |
| `send_currency` | string | yes |  |
| `target_rate` | string | yes |  |
| `note` | string | no | Note is optional free text the user keeps with the alert. At most 280 characters. |
| `title` | string | no | Title is an optional label shown in the alert list and used as the notification title when the alert fires (default "Rate alert"). At most 60 characters. |

Responses: `201` (data: `ratealert.RateAlert`); `400`.

#### `DELETE /rate-alerts/{id}`

**Delete a rate alert.**

Removes one of the user's rate alerts.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Rate alert id |

Responses: `200`; `404`.

### User app -- Dashboard

#### `GET /dashboard/user`

**User dashboard.**

Home-screen summary for the mobile app: KYC tier/status, wallet balances, and the 5 most recent transactions.

Responses: `200` (data: `dashboard.UserDashboardResponse`); `401`.

### User app -- Spending analytics

#### `GET /analytics/spending`

**My spending by category.**

The signed-in user's completed transfers for one month, grouped into spending categories with each category's share of the total. Categories come from the same purpose-code mapping as the transaction list and GET /config/purpose-codes, so a badge and this breakdown can never disagree. `month` is YYYY-MM and defaults to the current month. Amounts are in the SETTLEMENT currency (USDC), not the send currency, because a month may mix several send currencies which cannot be added together. Categories are ordered largest first.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `month` | query | string | no | YYYY-MM (defaults to the current month) |

Responses: `200` (data: `analytics.SpendingBreakdown`); `400`; `401`; `500`.

### User app -- Wallets (always zero)

#### `GET /wallets`

**List my wallets.**

Returns all wallets for the authenticated user. In Phase 1 (pure remittance), each user has one primary wallet in their home fiat currency with a zero balance. Balance will be non-zero in Phase 2 when the prepaid wallet feature is enabled.

Responses: `200` (data: `list of `wallet.WalletResponse`); `401`; `500`.

#### `GET /wallets/{currency}`

**Get a specific wallet.**

Returns the wallet for the authenticated user in the given currency (e.g. USD, EUR, KES). Returns 404 if the user has no wallet in that currency.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `currency` | path | string | yes | ISO 4217 currency code (e.g. USD) |

Responses: `200` (data: `wallet.WalletResponse`); `400`; `401`; `404`; `500`.

#### `GET /wallets/{currency}/ledger`

**Get wallet ledger.**

Returns a paginated list of ledger entries (debits and credits) for the user's wallet in the given currency, sorted newest first. In Phase 1, this will be empty until the transaction module (Phase 3) begins recording movements.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `currency` | path | string | yes | ISO 4217 currency code (e.g. USD) |
| `page` | query | integer | no | Page number (default 1) |
| `limit` | query | integer | no | Items per page, max 100 (default 20) |

Responses: `200` (data: `list of `wallet.LedgerEntryResponse`); `400`; `401`; `404`; `500`.

### User app -- Buy and sell crypto (switched off)

#### `POST /offramp/initiate`

**Initiate an offramp (sell crypto).**

Creates a crypto->fiat order and returns the deposit address to send your crypto to. Fiat is paid to recipient_details once the crypto arrives. KYC-approved users only. Requires an Idempotency-Key header.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `Idempotency-Key` | header | string | yes | Unique UUID per attempt |

Request body (`onramp.OfframpInitiateRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `crypto_amount` | string | yes | Example: `100`. |
| `crypto_currency` | string | yes | Example: `USDCPOLYGON`. |
| `dest_currency` | string | yes | Example: `EUR`. |
| `purpose_code` | string | yes | Example: `crypto_sale`. |
| `recipient_details` | object | yes |  |
| `payment_code` | string | no |  |
| `payment_type` | string | no |  |

Responses: `201` (data: `onramp.OfframpInitiateResponse`); `400`; `422` KYC required / not active.

#### `GET /offramp/options`

**Offramp options.**

Lists the crypto tokens/networks you can sell and the fiat currencies you can receive.

Responses: `200` (data: `onramp.OptionsResponse`).

#### `POST /offramp/quote`

**Offramp quote.**

Prices a crypto->fiat sale: how much fiat you receive for a crypto amount, after our fee. Preview only -- nothing is created.

Request body (`onramp.OfframpQuoteRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `crypto_amount` | string | yes | Example: `100`. |
| `crypto_currency` | string | yes | Example: `USDCPOLYGON`. |
| `dest_currency` | string | yes | Example: `EUR`. |
| `payment_code` | string | no |  |
| `payment_type` | string | no |  |

Responses: `200` (data: `onramp.OfframpQuoteResponse`); `400`.

#### `GET /offramp/{reference}/status`

**Crypto order status.**

Returns the current status of an onramp/offramp order you own, by reference.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Order reference |

Responses: `200` (data: `onramp.StatusResponse`); `404`.

#### `POST /onramp/initiate`

**Initiate an onramp (buy crypto).**

Creates a fiat->crypto order and returns a checkout URL to pay the fiat. The crypto is delivered to your wallet_address once payment settles. KYC-approved users only. Requires an Idempotency-Key header.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `Idempotency-Key` | header | string | yes | Unique UUID per attempt |

Request body (`onramp.OnrampInitiateRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `crypto_currency` | string | yes | Example: `USDCPOLYGON`. |
| `purpose_code` | string | yes | Example: `crypto_purchase`. |
| `source_amount` | string | yes | Example: `100.00`. |
| `source_currency` | string | yes | Example: `GHS`. |
| `wallet_address` | string | yes | Example: `0xabc...DEF`. |
| `network` | string | no | Example: `Polygon`. |
| `payment_code` | string | no |  |
| `payment_type` | string | no |  |

Responses: `201` (data: `onramp.OnrampInitiateResponse`); `400`; `422` KYC required / not active.

#### `GET /onramp/options`

**Onramp options.**

Lists the fiat currencies you can pay with and the crypto tokens/networks you can buy.

Responses: `200` (data: `onramp.OptionsResponse`).

#### `POST /onramp/quote`

**Onramp quote.**

Prices a fiat->crypto purchase: how much crypto you get for a fiat amount, including our fee. Preview only -- nothing is created.

Request body (`onramp.OnrampQuoteRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `crypto_currency` | string | yes | Example: `USDCPOLYGON`. |
| `source_amount` | string | yes | Example: `100.00`. |
| `source_currency` | string | yes | Example: `GHS`. |
| `network` | string | no | Example: `Polygon`. |
| `payment_code` | string | no |  |
| `payment_type` | string | no |  |

Responses: `200` (data: `onramp.OnrampQuoteResponse`); `400`.

#### `GET /onramp/{reference}/status`

**Crypto order status.**

Returns the current status of an onramp/offramp order you own, by reference.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Order reference |

Responses: `200` (data: `onramp.StatusResponse`); `404`.

## Reference: Teller app

Syka's own office staff (`app_context: teller`).

### Teller -- Branch supervisor

#### `GET /teller/supervisor/dashboard`

**Your branch at a glance (supervisor).**

Office-level counts and totals for the branch YOU supervise, over the last ?days (default 30, max 365). Covers team size, who is on shift now, transfers by outcome, send volume, fee revenue, and customers your tellers registered. IMPORTANT - what "your branch's figures" means: transactions KEYED IN BY YOUR OFFICE'S TELLERS. A customer sending from the mobile app belongs to no office, so these totals are a strict subset of the platform's and are not comparable to it; that is the definition, not a gap. Figures are matched on the office snapshotted onto each transaction when it was created, so moving a teller between branches never rewrites history. A supervisor with no office assigned gets 403 NO_OFFICE_ASSIGNED. Another branch's data is unreachable - the office filter is built from your own record and a query parameter cannot widen or redirect it.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `days` | query | integer | no | Look-back window in days (default 30, max 365) |

Responses: `200` (data: `teller.SupervisorDashboard`); `401`; `403` Not a supervisor, or no office assigned; `404` The assigned office no longer exists.

#### `GET /teller/supervisor/team`

**Your branch roster and each member's contribution (supervisor).**

The staff assigned to the branch YOU supervise, with each member's transfers and volume over the last ?days (default 30, max 365), their account status, whether they are on shift now, and their rank within the office by volume. Rank is 1 for the highest; ties share a rank, and members with no transfers in the period all rank last rather than being ordered arbitrarily - an arbitrary order between two people who did nothing reads as a judgement it is not. team_size is the whole roster including inactive accounts, so it does not change when somebody is suspended. Same scoping and the same "keyed in by your tellers" definition as the dashboard.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `days` | query | integer | no | Look-back window in days (default 30, max 365) |

Responses: `200` (data: `teller.SupervisorTeam`); `401`; `403` Not a supervisor, or no office assigned; `404` The assigned office no longer exists.

#### `GET /teller/supervisor/transactions`

**Every transfer your branch keyed in (supervisor).**

The transfers keyed in by ANY teller at the branch you supervise, not just your own - which is the difference between this and GET /teller/transactions. Accepts the same filters as the general list: status (comma-separated for several, e.g. status=PENDING,PROCESSING), type, currency, direction, category, search, from and to as YYYY-MM-DD. Scoped to the office snapshotted on each transaction, so a teller who has since moved branches still appears under the branch that keyed the transfer in. Another branch's transfers are unreachable.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `status` | query | string | no | One status or several, comma-separated |
| `type` | query | string | no | Transaction type |
| `currency` | query | string | no | Matches send or receive currency |
| `from` | query | string | no | YYYY-MM-DD |
| `to` | query | string | no | YYYY-MM-DD (inclusive) |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `transaction.TransactionResponse`); `401`; `403` Not a supervisor, or no office assigned.

### Teller -- Customers

#### `GET /teller/customers`

**List / search customers (teller).**

Returns individual customer accounts, optionally filtered by a free-text query (q) matching phone, email, or name. Use it to find a walk-in customer before starting a transaction. The directory is deliberately open to every individual customer, including people who registered themselves on the mobile app - a walk-in may be anyone. What IS restricted is acting on them: editing details, adding a beneficiary, starting verification and taking an assisted send are limited to customers registered at a Syka office, and each customer record carries an `editable` flag so the app knows which.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `q` | query | string | no | Search phone/email/name |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `teller.CustomerListItem`).

#### `POST /teller/customers`

**Create a customer (teller-assisted).**

Creates a full individual customer account (verified in person). Returns a temporary password the customer uses to claim the account on the mobile app. Provide dob (YYYY-MM-DD) + address (street/city/state/postal_code) to enable KYC verification -- these are required by the financial partner before a customer can be verified.

Request body (`teller.CreateCustomerRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `country_code` | string | yes |  |
| `first_name` | string | yes | 1 to 100 characters. |
| `last_name` | string | yes | 1 to 100 characters. |
| `phone` | string | yes |  |
| `city` | string | no |  |
| `dob` | string | no | Optional at creation, but REQUIRED before the customer can be KYC-verified (the financial partner needs date of birth + a residential address). |
| `email` | string | no |  |
| `postal_code` | string | no |  |
| `state` | string | no |  |
| `street` | string | no |  |

Responses: `201` (data: `teller.CustomerCreatedResponse`); `400`; `409` Phone/email already registered.

#### `GET /teller/customers/{id}`

**Get a customer (teller).**

Returns a customer's profile summary and current KYC status. The `editable` flag says whether this app may change the record: it is false for a customer who registered themselves or through a merchant, because they own their own details. Use it to hide the edit form rather than letting a teller fill it in and discover a 403 on submit.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer user id |

Responses: `200` (data: `teller.CustomerDetail`); `404`.

#### `PUT /teller/customers/{id}`

**Update a customer (teller).**

Edits a customer's identity, contact and address. All fields are optional (partial update); omitted fields are unchanged. Restricted to customers registered at a Syka office, so that a mistake made at the counter can be corrected before the customer claims the account; anyone else returns 403 CUSTOMER_NOT_EDITABLE, and the customer record's `editable` flag tells you in advance. Email and phone remain unique platform-wide (409 on conflict), and changing them is exactly why this is restricted - a teller-created account is claimed by phone number.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer user id |

Request body (`teller.UpdateCustomerRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `city` | string | no | At most 100 characters. |
| `country_code` | string | no | ISO alpha-2; parses phone + sets country |
| `dob` | string | no | YYYY-MM-DD |
| `email` | string | no |  |
| `first_name` | string | no | 1 to 100 characters. |
| `last_name` | string | no | 1 to 100 characters. |
| `phone` | string | no | E.164 or local when country_code set |
| `postal_code` | string | no | At most 20 characters. |
| `state` | string | no | At most 100 characters. |
| `street` | string | no | At most 200 characters. |

Responses: `200` (data: `teller.CustomerDetail`); `400`; `403` Customer not editable; `404`; `409` Email or phone already registered.

#### `GET /teller/customers/{id}/beneficiaries`

**List a customer's beneficiaries (teller).**

Returns the customer's saved recipients so a teller can reuse them on an assisted send.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer user id |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `beneficiary.BeneficiaryResponse`).

#### `POST /teller/customers/{id}/beneficiaries`

**Add a beneficiary for a customer (teller).**

Saves a recipient (payout details encrypted at rest) on the customer's account for reuse on assisted sends. Restricted to customers registered at a Syka office - a beneficiary is a payout destination saved onto someone's account, so a customer who registered themselves manages their own and this returns 403 CUSTOMER_NOT_EDITABLE.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer user id |

Request body (`beneficiary.CreateBeneficiaryRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `country` | string | yes |  |
| `currency` | string | yes |  |
| `name` | string | yes | 1 to 140 characters. |
| `payment_code` | string | yes |  |
| `payment_type` | string | yes | One of `bank_transfer`, `card`, `local_wallet`. |
| `payout_details` | object | yes |  |
| `type` | string | yes | One of `individual`, `business`. |
| `nickname` | string | no |  |

Responses: `201` (data: `beneficiary.BeneficiaryResponse`); `400`.

#### `POST /teller/customers/{id}/kyc/initiate`

**Start a customer's KYC (teller).**

Initiates identity verification for a customer from the teller app and returns a hosted verify URL (Sumsub via TransFi). Level defaults to 1 (tier 1) if omitted. Restricted to customers registered at a Syka office: this opens a session with the identity provider against that person and moves their verification status, so a customer who registered themselves starts it from their own app and gets 403 CUSTOMER_NOT_EDITABLE here.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer user id |

Request body (`teller.kycInitiateReq`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `level` | integer | no | Example: `1`. |
| `redirect_url` | string | no | Optional: where the customer is redirected after completing KYC. When omitted the server-configured default (TRANSFI_KYC_REDIRECT_URL) is used. |

Responses: `200` (data: `kyc.KYCInitiateResponse`); `404`; `409` KYC already in progress.

#### `GET /teller/customers/{id}/kyc/status`

**Get a customer's KYC status (teller).**

Returns the customer's current KYC tier, status, and recommended next action.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer user id |

Responses: `200` (data: `kyc.KYCStatusResponse`); `404`.

#### `GET /teller/customers/{id}/transactions`

**Customer transaction history (teller).**

Returns a customer's transaction history (paginated), for in-office support and reconciliation. THIS IS THE SUPPORTED PATH for "a customer is asking about a transfer": find them in the directory, then open their history. Looking a reference up directly at /teller/transactions/{reference} only returns transfers this teller processed. Optional `status` filter.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer user id |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `transaction.TransactionResponse`).

### Teller -- Dashboard

#### `GET /teller/dashboard`

**Teller dashboard.**

Current shift, customers created today, and partner status.

Responses: `200` (data: `teller.DashboardResponse`); `401`; `403`.

### Teller -- Office

#### `GET /teller/office`

**The branch you are signed in at.**

Returns the office the signed-in teller is assigned to - name, code, city, country, address and whether it is active. NO MANAGER IS RETURNED, and that is not an omission we intend to fill quietly: the offices collection has no manager field and a teller's supervisor link is never written by any code path, so there is nothing to return. If you need a branch manager on screen, that data has to be captured first. A teller who has not been assigned to an office yet gets 422 NO_OFFICE_ASSIGNED, which is a real state rather than an error - administrators assign tellers to offices.

Responses: `200` (data: `teller.OfficeResponse`); `401`; `404` The assigned office no longer exists; `422` Not assigned to an office.

#### `GET /teller/office/stats`

**Office / teller stats.**

Aggregates the teller's lifetime shift activity (shift count, sends, cash collected), today's new customers, and the current open shift.

Responses: `200` (data: `teller.OfficeStatsResponse`).

### Teller -- Quotes

#### `POST /teller/quote`

**Quote a transfer for a walk-in customer (teller).**

Prices a corridor for a walk-in customer and RETURNS A REAL, SPENDABLE QUOTE. Send quote_id back on POST /teller/transactions/create and the customer is charged exactly the price you read to them. This replaces the old preview, which stored nothing and issued no quote_id - so the figure quoted at the counter and the figure actually charged were two independent calls that could differ. Pass exactly one of send_amount (the cash the customer hands over) or receive_amount (what the recipient gets); which one you send is recorded as the pricing basis and is honoured at send. payment_code/payment_type are the RECIPIENT's payout rail - there is no sender rail, because the customer pays cash at the counter and a teller send has no payin leg. The quote is minted against the CUSTOMER, so it can only be spent on their transfer and customer_user_id must be one of yours (another teller's customer returns 404, never 403). VALIDITY: 5 minutes - longer than the 90 seconds an app quote gets, because a counter transaction runs quote, explain, agree, count cash, submit. expires_at is the authority; an expired quote is 422 QUOTE_EXPIRED at send and you re-quote. The payout comes out of the provider's float, so a quote the float cannot cover is refused here with 503 PAYOUT_FLOAT_LOW, before any cash changes hands.

Request body (`teller.QuotePreviewRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `customer_user_id` | string | yes |  |
| `receive_currency` | string | yes | Example: `CAD`. |
| `send_currency` | string | yes | Example: `GHS`. |
| `payment_code` | string | no |  |
| `payment_type` | string | no |  |
| `receive_amount` | string | no | Example: `50.00`. |
| `send_amount` | string | no | Example: `200.00`. |

Responses: `200` (data: `transaction.QuoteResponse`); `400` Missing or conflicting amount; `403` Customer not editable from the teller app; `404` No such customer of yours.

### Teller -- Shifts and cash

#### `GET /teller/shifts`

**List past shifts (teller).**

Returns the teller's shift history (open + closed), newest first, with reconciliation figures.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `teller.Shift`).

#### `GET /teller/shifts/current`

**Get the current open shift.**

Returns the teller's currently open shift, or null if none is open.

Responses: `200` (data: `teller.Shift`).

#### `POST /teller/shifts/end`

**End the current shift.**

Closes the teller's open shift. The teller declares their closing cash count (declared_close); the backend computes the expected total and flags any variance for the supervisor. Fails if none is open.

Request body (`teller.EndShiftRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `declared_close` | string | no | Example: `1500.00`. |

Responses: `200` (data: `teller.Shift`); `422` No open shift.

#### `POST /teller/shifts/start`

**Start a shift.**

Opens a new teller shift with the starting cash drawer amount (opening_float). Fails if the teller already has an open shift.

Request body (`teller.StartShiftRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `currency` | string | no | Example: `GHS`. |
| `opening_float` | string | no | Example: `500.00`. |

Responses: `201` (data: `teller.Shift`); `409` A shift is already open.

#### `GET /teller/shifts/{id}`

**Get a shift (teller).**

Returns one of the teller's shifts by id, including the reconciliation (expected/declared close + variance).

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Shift id |

Responses: `200` (data: `teller.Shift`); `404`.

### Teller -- Transfers

#### `GET /teller/transactions`

**Transactions I processed (teller).**

Returns the transactions THIS teller processed (teller-assisted sends), newest first, paginated. Scoped by teller_id -- unlike GET /transactions (sender-scoped), which is always empty for a teller since the customer is the sender of record. Optional `status` filter (e.g. PROCESSING, COMPLETED).

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |
| `status` | query | string | no | Filter by status (e.g. PROCESSING, COMPLETED) |

Responses: `200` (data: `list of `transaction.TransactionResponse`); `401`; `403`.

#### `POST /teller/transactions/create`

**Teller-assisted send.**

Sends money on behalf of a walk-in customer who paid cash in the office. The customer is the sender of record and must be KYC-approved; the payout is funded from our TransFi float (no online checkout). The cash is recorded against the teller's open shift. Requires an Idempotency-Key header. Restricted to customers registered at a Syka office: this moves that customer's money, and until now its only reference to them was a request-body field that nothing checked. A customer who registered themselves sends from their own app and gets 403 CUSTOMER_NOT_EDITABLE here. A 201 with status PENDING means the payout is being CONFIRMED: the payment provider did not answer in time, so it may already be paying the recipient. Do NOT hand the cash back -- the backend finds the provider's order automatically, usually within ten minutes, and the transfer moves on to PROCESSING and COMPLETED. Only a FAILED transfer (an error from this call naming the provider's refusal) means the cash goes back. On a network error or timeout, retry with the SAME Idempotency-Key before doing anything else: the server may have finished the send after the connection closed, and the retry replays the real outcome. A new key would create a second transfer. Refused before anything is written (no transaction, no drawer entry -- hand the cash back, or do not take it): 422 TIER_LIMIT_EXCEEDED when the customer's KYC tier limit would be passed (details give `remaining_usd`); 503 PAYOUT_FLOAT_LOW when the payout provider's float cannot cover the payout; 409 ROUTE_CHANGED when the quoted payout route can no longer be used (quote again); 400 INVALID_QUOTE for a quote made in the customer's app rather than at the counter.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `Idempotency-Key` | header | string | yes | Unique UUID per attempt |

Request body (`teller.AssistedSendRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `beneficiary` | `transaction.BeneficiaryInput` | yes |  |
| `customer_user_id` | string | yes |  |
| `purpose_code` | string | yes | Example: `friends_and_family_transfer`. |
| `receive_currency` | string | yes | Example: `USD`. |
| `send_currency` | string | yes | Example: `GHS`. |
| `amount` | string | no | Amount + amount_type is the current contract: amount_type "send" (cash the customer hands over, in send_currency) or "receive" (what the recipient receives, in receive_currency). amount_received is a DEPRECATED alias always treated as a SEND amount. Provide either amount or amount_received. Example: `2000.00`. |
| `amount_received` | string | no | Example: `2000.00`. |
| `amount_type` | string | no | One of `send`, `receive`. Example: `send`. |
| `counter_payment_method` | string | no | CounterPaymentMethod is how the customer settled AT THE COUNTER. One of `cash`, `direct_debit`, `collected`. Example: `cash`. |
| `quote_id` | string | no | QuoteID is the quote returned by POST /teller/quote. REQUIRED (400 QUOTE_REQUIRED without it): the customer is charged exactly the price the teller read to them. Send the same amount and currencies as the quote. Example: `QT-...`. |
| `security_token` | string | no | SecurityToken is the single-use token from POST /teller/transactions/step-up. REQUIRED: without a valid one the send is refused with 403 STEP_UP_REQUIRED, before anything is written. |

Responses: `201` PROCESSING, or PENDING while the payout is being confirmed (data: `transaction.TransactionResponse`); `400`; `401`; `403`; `409` ROUTE_CHANGED: the quoted payout route is no longer usable; quote again; `422` Customer KYC required / no open shift / provider refused the payout / TIER_LIMIT_EXCEEDED / CORRIDOR_BLOCKED; `500`; `503` PAYOUT_FLOAT_LOW (do not take the cash), PROVIDER_UNAVAILABLE, LIMIT_CHECK_UNAVAILABLE or PRICING_TIMEOUT; retry with the same Idempotency-Key.

#### `POST /teller/transactions/step-up`

**Re-confirm the teller's identity before a send.**

Verifies the signed-in teller's own password and returns a SINGLE-USE token that authorises one specific send. Send it back as security_token on POST /teller/transactions/create. Why it exists: a teller workstation left unlocked at a counter is a physically accessible session, and without this the person who sits down at it can move a customer's money with nothing more than the open tab. The token is bound to (teller, customer, quote), so it cannot be replayed onto a different customer or a different price - and because a quote fixes the amount, both currencies and the recipient's rail, re-quoting invalidates the token by design. It is valid for 5 minutes and is consumed on first use, whether or not that use succeeds. A wrong password and an unknown account return the SAME 401, deliberately. RATE LIMITED to 3 attempts per 10 minutes per teller+IP, shared with every other OTP-class endpoint - without that this would be a password oracle against teller accounts.

Request body (`teller.StepUpRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `customer_user_id` | string | yes | The payment the token will authorise. The token is bound to these values, so it cannot be replayed onto a different customer or a different price. |
| `password` | string | yes |  |
| `quote_id` | string | yes |  |

Responses: `200` (data: `teller.StepUpResponse`); `400`; `401` Wrong password; `404` No such customer of yours; `429` Too many attempts; `503` Security check unavailable.

#### `GET /teller/transactions/summary`

**Shift cash summary.**

Returns the running cash position of the teller's open shift: opening float, number of sends, cash collected, and the expected drawer total. Use it for end-of-day reconciliation.

Responses: `200` (data: `teller.ShiftSummaryResponse`); `422` No open shift.

#### `GET /teller/transactions/{reference}`

**Look up a transaction (teller).**

Returns full detail for a transfer THIS TELLER PROCESSED, by reference - for producing a receipt or answering a question about a transaction taken at this counter. CHANGED 2026-08-30: this used to return any transaction on the platform to any teller. It is now scoped to the teller of record, so a reference this teller did not process returns 404. To look up a transfer a customer is asking about, find the customer in the directory (which is still open to every individual) and open their transaction history at GET /teller/customers/{id}/transactions - the 404 message says so too.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Transaction reference |

Responses: `200` (data: `transaction.AdminTransactionView`); `404`.

## Reference: Merchant app

Channel partners' staff (`app_context: merchant`). Every read is scoped to the caller's own merchant: another merchant's record is a 404.

### Merchant -- Approvals

#### `GET /merchant/approvals`

**The payment approval queue.**

Payments from the caller's own merchant that are waiting on, or have received, a manager's decision, with counts for every status so the queue tabs need no extra call. Filter by status (pending, info_requested, approved, rejected, expired) and by branch. pending and info_requested are both OPEN states - asking the submitting staff member a question decides nothing, so an approval can still be approved after a question was asked. Counts and rows are always scoped to the caller's own merchant, and a branch id from another merchant returns 404.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `status` | query | string | no | pending, info_requested, approved, rejected or expired |
| `branch_id` | query | string | no | Limit to one branch |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `merchant.ApprovalQueueResponse`); `401`; `403`; `404`; `500`.

#### `GET /merchant/approvals/{id}`

**Get one queued payment.**

Full detail for one queued payment: the customer, the submitting staff member, the amounts, the threshold that triggered the approval as it stood when the payment was submitted, any messages exchanged, and the live transaction. Two fields matter for what a decision will actually do. blocked_by lists gates other than this approval that are still holding the payment - if it contains "compliance", approving will record the decision but the payment stays on hold until Syka's compliance review clears it, so the button will appear to do nothing. stale reports that the payment's locked exchange rate has aged past the merchant's approval window, in which case approving is refused and the staff member must submit the payment again at the current rate.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Approval ID |

Responses: `200` (data: `merchant.ApprovalDetail`); `401`; `403`; `404`; `500`.

#### `POST /merchant/approvals/{id}/approve`

**Approve a queued payment.**

Approves a queued payment. ALWAYS read the action field - only "approved" means the payment is moving. Approving RE-PRICES the payment at the live rate first, because a payment released at the price it was quoted at hours ago commits us to a rate the provider will no longer transact at. If the new figures move more than the merchant's tolerance (0.5% by default, on whichever side actually moved), the response is 200 with action "requote_confirmation_required" and carries the old and new figures plus a quote id - show them to the manager and call again with accept_quote_id to release at exactly those figures. The quote expires in 90 seconds; if it does, re-approve and you will get fresh figures, which is correct because the price genuinely moved again. Within tolerance the payment is approved straight through with no second call. The merchant's own gates are re-run against the RE-PRICED amount, so approving can return 422 AMOUNT_BLOCKED or 422 LIMIT_EXCEEDED even though submission did not, and action "security_check_required" when re-pricing newly crosses the security threshold - the original security check was bound to the original quote and cannot cover a larger amount. Manager-only. Two managers deciding at once is safe: one wins, the other gets 409 ALREADY_DECIDED. Returns 422 APPROVAL_EXPIRED (replacing the old QUOTE_TOO_STALE) when the payment has waited longer than the merchant's approval window - re-pricing makes the price honest but cannot make a week-old instruction current. If Syka compliance is also holding the payment the decision is recorded but the payment stays on hold - check blocked_by on the approval detail. If creating the checkout fails the approval returns to the queue rather than being left marked approved beside a payment that never moved.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Approval ID |

Request body (`merchant.DecisionRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `accept_quote_id` | string | no | AcceptQuoteID accepts a re-price the manager was shown. Approving re-prices the payment at the live rate. When the figures move more than the merchant's tolerance, the first call returns them for the manager to look at rather than releasing silently; the second call carries the quote id from that response. Within tolerance it is not needed. At most 64 characters. |
| `notes` | string | no | Notes is optional on approve and REQUIRED on reject: a refusal the submitting staff member cannot explain to the customer standing in front of them is not a usable decision. At most 1000 characters. |

Responses: `200` (data: `merchant.ApproveResult`); `400`; `401`; `403`; `404`; `409`; `422`; `503`.

#### `POST /merchant/approvals/{id}/reject`

**Reject a queued payment.**

Rejects a queued payment; manager-only, and a reason of at least five characters is required because the submitting staff member has to explain the outcome to the customer. The payment is CANCELLED rather than marked failed - no money was ever collected, and cancelling returns the amount to the customer's available limit headroom, which a payment left pending would consume forever. A payment the provider has already accepted cannot be rejected here and returns 422; contact Syka support to reverse it. Two managers deciding at once is safe: one wins, the other gets 409.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Approval ID |

Request body (`merchant.RejectRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `notes` | string | yes | 5 to 1000 characters. |

Responses: `200` (data: `merchant.ApprovalDetail`); `400`; `401`; `403`; `404`; `409`; `422`; `503`.

#### `POST /merchant/approvals/{id}/request-info`

**Ask the submitter for more information.**

Adds a message to a queued payment and notifies the staff member who submitted it; manager-only. This DECIDES NOTHING - the payment stays queued, the approval stays open, and it can still be approved or rejected afterwards, so a manager who asks a question and gets a satisfactory answer does not have to make the staff member start over. Messages are append-only and each records who wrote it and when.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Approval ID |

Request body (`merchant.InfoRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `message` | string | yes | 5 to 1000 characters. |

Responses: `200` (data: `merchant.ApprovalDetail`); `400`; `401`; `403`; `404`; `409`; `500`.

### Merchant -- Branches

#### `GET /merchant/branches`

**List the merchant's branches.**

Returns every branch belonging to the authenticated staff member's own merchant, each with the number of staff assigned to it. Branches are created by a Syka administrator via /admin/merchants/{id}/branches; a merchant that has none yet gets an empty list, and its customers and payments are simply recorded without a branch. Inactive branches are excluded unless include_inactive=true, so a closed branch stops appearing in pickers while its historical transactions keep their branch attribution.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `include_inactive` | query | boolean | no | Include closed branches |

Responses: `200` (data: `list of `merchant.BranchSummary`); `401`; `403`; `500`.

### Merchant -- Customers

#### `GET /merchant/customers`

**List the merchant's customers.**

Paginated directory of the customers belonging to the authenticated staff member's own merchant, never any other merchant's. Search q matches phone, email, first name and last name; status and type filter on the account record; branch_id narrows to one branch and returns 404 if the branch belongs to another merchant. NOTE on risk: risk ratings live in a separate compliance database and cannot be joined in the query, so ?risk= filters the returned page in memory and the pagination total still counts the unfiltered set - use it to skim, not to count.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `q` | query | string | no | Search phone, email or name |
| `status` | query | string | no | Account status |
| `type` | query | string | no | individual or corporate |
| `risk` | query | string | no | Risk level (filters the page only) |
| `branch_id` | query | string | no | Limit to one branch |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `merchant.CustomerListItem`); `401`; `403`; `404`; `500`.

#### `POST /merchant/customers`

**Register a customer.**

Registers an individual OR a business customer for the caller's own merchant in one submission. customer_type selects the shape and is OPTIONAL: it defaults to "corporate", so callers written against the earlier business-only contract keep working unchanged. A "corporate" body needs business, registered_address, contact, directors (at least one), ubos (at least one) and compliance; an "individual" body needs individual (country_code and dob, both required because the payment provider will not verify a person without them), registered_address (their RESIDENTIAL address), contact and compliance. Sending a block that belongs to the other type - directors on an individual, say - is a 400 naming the conflicting field, never a silently ignored field. The response carries a temporary password shown ONCE and never again, and files the verification state under kyb for a business or kyc for a person. Unless start_verification (or its older alias start_kyb) is false, a verification session opens and its URL is returned. A corporate customer whose provider registration failed reads kyb.status blocked_provider_registration and cannot transact until it is retried; that state does not apply to individuals, whose provider account is created when verification starts. The profile write is fatal - a failure there removes the record rather than leaving a customer who can never be verified - while everything after it (directors, owners, wallet, verification) is reported in warnings rather than discarding the temporary password.

Request body (`merchant.CreateCustomerRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `compliance` | `merchant.ComplianceDetails` | yes |  |
| `contact` | `merchant.ContactDetails` | yes |  |
| `registered_address` | `user.AddressRequest` | yes | Shared. For an individual, registered_address is their RESIDENTIAL address -- the same key rather than a second field, because it plays the same role: it is the address the payment provider verifies them at. |
| `branch_id` | string | no |  |
| `business` | `merchant.BusinessDetails` | no | Corporate -- required when customer_type is "corporate", forbidden otherwise. Directors and UBOs each need at least one entry: no KYB provider can verify a company with none named. |
| `customer_type` | string | no | CustomerType is "individual" or "corporate". Defaults to "corporate", which is what this endpoint did before individuals were supported -- so every caller written against the original business-only contract keeps working with no change at all. One of `individual`, `corporate`. |
| `directors` | list of `user.AddDirectorRequest` | no |  |
| `individual` | `merchant.IndividualDetails` | no | Individual -- required when customer_type is "individual", forbidden otherwise. |
| `operating_address` | `user.AddressRequest` | no |  |
| `redirect_url` | string | no | RedirectURL is where the customer's browser lands after they finish at the verification provider. Optional; must be on an ALLOWED_ORIGINS origin. Without it every merchant-registered customer was returned to the Syka CONSUMER app, which is not where a merchant's customer came from and, for a walk-in, not an app they have. |
| `start_kyb` | boolean | no | StartKYB is the corporate-era name for StartVerification, still accepted so existing callers keep working. StartVerification wins when both are sent. |
| `start_verification` | boolean | no | StartVerification defaults to true. Set false to register the customer without immediately opening a verification session -- useful when the paperwork is still being gathered. |
| `ubos` | list of `user.AddUBORequest` | no |  |

Responses: `201` (data: `merchant.CustomerCreatedResponse`); `400`; `401`; `403`; `409`; `500`.

#### `GET /merchant/customers/export`

**Export the merchant's customers.**

Downloads the merchant's own customer directory as a spreadsheet, honouring the same status, type and branch_id filters as the list endpoint. Formats are csv (default) and xlsx; PDF is deliberately not offered because the PDF renderer is capped at 5,000 rows and its built-in fonts cannot render non-Latin names. Exports are capped at 100,000 customers and a larger request is refused outright rather than silently truncated, so a file can never look complete when it is not.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `format` | query | string | no | csv (default) or xlsx |
| `status` | query | string | no | Account status |
| `branch_id` | query | string | no | Limit to one branch |

Responses: `200`; `401`; `403`; `422`; `500`.

#### `GET /merchant/customers/{id}`

**Get one customer.**

Full record for one of the merchant's own customers: identity, account and KYC status, risk level, the merchant-set transaction limits, any merchant block, and a rollup of the payments this merchant has processed for them. Corporate customers also carry a kyb block whose status is blocked_provider_registration when the customer was never registered with the payment provider - that customer cannot be verified or transact until registration is retried. A customer belonging to another merchant returns 404, not 403, so customer ids cannot be probed.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer ID |

Responses: `200` (data: `merchant.CustomerDetail`); `401`; `403`; `404`; `500`.

#### `PUT /merchant/customers/{id}`

**Edit a customer.**

Updates contact details, branch assignment and, for corporate customers, the business record of one of the merchant's own customers. Only fields present in the body are written. Changing the email address clears its verified flag, because the previous verification was of a different mailbox. Restricted to customers this merchant registered - a customer who signed up themselves owns their own record and gets 403 CUSTOMER_NOT_EDITABLE, so an agent cannot rewrite a self-service user's identity. Email and phone remain unique platform-wide, so a collision is 409.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer ID |

Request body (`merchant.UpdateCustomerRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `branch_id` | string | no |  |
| `business` | `merchant.BusinessDetails` | no |  |
| `email` | string | no |  |
| `first_name` | string | no | 1 to 100 characters. |
| `last_name` | string | no | 1 to 100 characters. |
| `operating_address` | `user.AddressRequest` | no |  |
| `phone` | string | no |  |
| `registered_address` | `user.AddressRequest` | no |  |

Responses: `200` (data: `merchant.CustomerDetail`); `400`; `401`; `403`; `404`; `409`; `500`.

#### `GET /merchant/customers/{id}/activity`

**A customer's activity timeline.**

Merged, newest-first timeline of this merchant's payments for the customer and this merchant's own staff notes about them. It deliberately does not include the customer's in-app notifications or another merchant's transactions: the timeline shows what this merchant did, not everything that ever happened to the customer.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer ID |
| `limit` | query | integer | no | Maximum entries (default 50, max 100) |

Responses: `200` (data: `list of `merchant.ActivityItem`); `401`; `403`; `404`; `500`.

#### `POST /merchant/customers/{id}/block`

**Block or unblock a customer.**

Toggles a merchant-scoped block on one of the merchant's own customers; manager-only. A reason of at least five characters is required in both directions. This is NOT a platform suspension - it stops this merchant serving the customer and nothing else, so the customer keeps access to the mobile app, to any other merchant, and to money they already hold. A platform-wide suspension is a Syka decision made by an administrator. Send blocked=false to lift the block; the block record is cleared entirely rather than left in place with a stale reason.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer ID |

Request body (`merchant.BlockCustomerRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `reason` | string | yes | 5 to 500 characters. |
| `blocked` | boolean | no |  |

Responses: `200` (data: `merchant.CustomerDetail`); `400`; `401`; `403`; `404`; `500`.

#### `GET /merchant/customers/{id}/documents`

**List a customer's documents.**

Documents THIS MERCHANT holds about one of its own customers - certificates of incorporation, director identification, signed mandates - each with a download link valid for 15 minutes. These are the merchant's own uploaded copies. They are NOT the customer's verification documents: those are submitted directly to the identity provider through a hosted flow and Syka never receives them, so there is nothing to retrieve from the provider here. When document storage is not configured the metadata is still returned and the url is absent.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer ID |

Responses: `200` (data: `list of `merchant.CustomerDocument`); `401`; `403`; `404`; `500`.

#### `POST /merchant/customers/{id}/documents`

**Upload a customer document.**

Stores a document against one of the merchant's own customers as multipart/form-data. Accepts PDF, JPEG, PNG, WebP, Word and Excel files up to 10 MB; the size is enforced while reading rather than trusted from the request header. Optional form fields name and doc_type label the file, defaulting to the filename and "other". Files are stored privately and are only ever served through short-lived signed links - the storage path is never returned. Uploading here does not submit anything to the identity provider: the customer's own verification happens through the provider's hosted flow.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer ID |
| `file` | formData | file | yes | Document |
| `name` | formData | string | no | Display name |
| `doc_type` | formData | string | no | Document type label |

Responses: `201` (data: `merchant.CustomerDocument`); `400`; `401`; `403`; `404`; `500`; `503`.

#### `GET /merchant/customers/{id}/documents/{doc_id}/download`

**Download a customer document.**

Redirects to a signed download link for one of the merchant's own customer documents, valid for 15 minutes. The document is looked up by BOTH the customer and the merchant, so a document id from another customer or another merchant returns 404 rather than a file. The redirect points at private object storage; the link expires, so it should be followed immediately rather than stored or shared.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer ID |
| `doc_id` | path | string | yes | Document ID |

Responses: `302` Redirect to the signed download URL; `401`; `403`; `404`; `500`; `503`.

#### `POST /merchant/customers/{id}/kyc-renewal-reminder`

**Send a KYC renewal reminder.**

Sends a verification reminder by email and SMS to one of the merchant's own customers. Include customer_ids in the body to send to several at once (up to 200) - the customer in the path is used when the list is omitted. Customers whose verification is already approved are skipped rather than messaged, and ids that do not belong to this merchant are reported as skipped exactly like unknown ones, so a bulk call cannot be used to discover another merchant's customers. The response reports counts and a per-customer explanation for anything not sent.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer ID |

Request body (`merchant.KYCReminderRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `customer_ids` | list of string | yes |  |
| `message` | string | no | At most 500 characters. |

Responses: `200` (data: `merchant.KYCReminderResult`); `400`; `401`; `403`; `404`; `503`.

#### `POST /merchant/customers/{id}/kyc/initiate`

**Start or resume a customer's verification.**

Issues a hosted verification link for one of the merchant's own individual customers, and is the supported way to get a customer a fresh link after they lost or never opened the first one. It does NOT always create a new provider session: when an unfinished session is still live it returns that same URL with resumed:true, and when the local status is stale it reconciles against the provider first, so repeatedly pressing this cannot strand a customer. Hand verify_url to the customer. NOTE that this is one of TWO separate verifications - the payment provider also emails the customer its own contact-verification link, valid for only ten minutes, which we can neither resend nor bypass; GET /merchant/customers/{id}/kyc/status reports where that one stands. Business customers are refused with USE_KYB_FLOW: business verification is a different provider flow and starts at registration. A customer belonging to another merchant returns 404, not 403.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer ID |

Request body (`merchant.InitiateCustomerKYCRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `level` | integer | no | Level is the KYC tier to request (1-4). Defaults to 1. |
| `redirect_url` | string | no | RedirectURL is where the customer lands after finishing at the provider. Must be on an allow-listed origin. When omitted the server default is used. |

Responses: `200` (data: `kyc.KYCInitiateResponse`); `400`; `401`; `403`; `404`; `422`; `503`.

#### `GET /merchant/customers/{id}/kyc/status`

**A customer's verification status, checked with the provider.**

Reads one of the merchant's own customers' verification state, asking the payment provider first rather than reporting whatever was last stored. That matters because a merchant-registered customer is otherwise never polled - the only other poller runs when the customer opens the Syka consumer app, which a walk-in never does - so a completed verification could sit at the provider indefinitely while this said in_progress. Returns the current tier and status, a resume_url when an unfinished session can still be continued, can_retry, and contact_verification: the provider's OWN email/phone check, which is separate from the Syka verification the customer completed at registration and blocks transfers until one channel is satisfied. A contact_verification status of "initiated" with an old timestamp means the provider emailed the customer a link and nobody opened it within its ten-minute life. Throttled to one provider call per customer per 20 seconds, so polling this screen is safe. A customer belonging to another merchant returns 404, not 403.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer ID |

Responses: `200` (data: `kyc.KYCStatusResponse`); `401`; `403`; `404`; `500`; `503`.

#### `PUT /merchant/customers/{id}/limits`

**Set a customer's transaction limits.**

Sets or clears per-transaction, daily and monthly send ceilings for one of the merchant's own customers; manager-only. Amounts are decimal STRINGS in the customer's send currency, never JSON numbers. These limits ARE enforced, on the merchant payment path only - a payment that would breach one is refused with 422 LIMIT_EXCEEDED carrying the limit, the amount used, what remains and the period. Daily and monthly are calendar periods in UTC, and a payment awaiting payment or approval already counts against them. If a payment is later cancelled or rejected the headroom returns. A ceiling set in a different currency from the payment is refused rather than ignored. Omit a field or send an empty string to remove that ceiling; omit all three to remove limits entirely.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer ID |

Request body (`merchant.SetLimitsRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `currency` | string | yes |  |
| `daily` | string | no |  |
| `monthly` | string | no |  |
| `single_txn` | string | no |  |

Responses: `200` (data: `merchant.CustomerDetail`); `400`; `401`; `403`; `404`; `500`.

#### `GET /merchant/customers/{id}/notes`

**List staff notes on a customer.**

Notes this merchant's own staff have recorded about one of their customers, newest first. These are the merchant's notes only - Syka's internal administrative and compliance annotations on the same customer live elsewhere and are never returned here. Each note carries the author's name as it was when the note was written, so a note stays attributable after the staff member leaves.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer ID |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `merchant.Note`); `401`; `403`; `404`; `500`.

#### `POST /merchant/customers/{id}/notes`

**Add a staff note to a customer.**

Records a note against one of the merchant's own customers, attributed to the authenticated staff member. Notes are append-only - there is no edit or delete - because they are a record of what staff observed at a point in time and an editable record is not a record. The note is visible to the merchant's own staff and to Syka administrators, and never to another merchant.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer ID |

Request body (`merchant.AddNoteRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `content` | string | yes | 1 to 2000 characters. |

Responses: `201` (data: `merchant.Note`); `400`; `401`; `403`; `404`; `500`.

#### `GET /merchant/customers/{id}/transactions`

**A customer's payment history with this merchant.**

Payments this merchant has processed for one of its own customers, newest first, plus a rollup of counts and settled totals. Scoped to the merchant as well as the customer: if a customer was previously served by another merchant, those earlier payments belong to that merchant's history and are not returned here. Rollup money figures are USDC settled amounts, the only unit that can be added across corridors, and count only completed payments.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Customer ID |
| `status` | query | string | no | Transaction status |
| `type` | query | string | no | Transaction type |
| `from` | query | string | no | From date (RFC3339 or YYYY-MM-DD) |
| `to` | query | string | no | To date (RFC3339 or YYYY-MM-DD) |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `merchant.CustomerTransactionsResponse`); `401`; `403`; `404`; `500`.

### Merchant -- Dashboard

#### `GET /merchant/dashboard/manager`

**Manager dashboard.**

Headline figures for a merchant manager: today's and this month's payment volume and fee revenue, the number of payments waiting in the approval queue, customer and staff counts, and a per-branch summary. Manager-only -- merchant staff receive 403. All figures are scoped to the caller's own merchant and are computed live, so they reflect the same data the reports endpoints return.

Responses: `200` (data: `merchant.ManagerDashboard`); `401`; `403`; `500`.

### Merchant -- Onboarding

#### `GET /merchant/onboarding`

**Merchant onboarding checklist.**

How far the caller's own organisation is through setting itself up, as a list of steps each with a `completed` flag and the endpoint that completes it. Every step is derived from live data rather than a stored progress flag, so deleting your last branch or your last staff member is reflected immediately. `completed` is computed over the REQUIRED steps only (organisation details, approval thresholds, first customer) while `percent` counts them all, so a single-location merchant with no branches is not stuck below 100% forever. `partner_status` and `can_transact` are separate and matter more than the checklist: a merchant can finish every step and still be unable to send payments if Syka has not activated the organisation, and `note` says so when that is the case.

Responses: `200` (data: `merchant.OnboardingStatus`); `401`; `403`; `503`.

### Merchant -- Payments

#### `GET /merchant/payments`

**List the merchant's payments.**

Payments processed by the authenticated staff member's own merchant, newest first, filterable by status, type, currency, date range, branch, submitting staff member and customer. Use ?status=processing to watch payments in flight. Every id filter is validated against the caller's own merchant, so a branch, staff or customer id belonging to another merchant returns 404 rather than an empty page. Provider order identifiers are never included.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `status` | query | string | no | Transaction status |
| `type` | query | string | no | Transaction type |
| `currency` | query | string | no | Send or receive currency |
| `branch_id` | query | string | no | Limit to one branch |
| `staff_id` | query | string | no | Limit to one staff member |
| `customer_id` | query | string | no | Limit to one customer |
| `from` | query | string | no | From date |
| `to` | query | string | no | To date |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `transaction.TransactionResponse`); `401`; `403`; `404`; `503`.

#### `POST /merchant/payments`

**Submit a customer payment.**

Submits a payment for one of the merchant's own customers and applies the merchant's risk rules, which is why the response is a union - always read the action field rather than assuming a 2xx means the money is moving. action=processed (201) means the payment was created and the response carries the customer's checkout URL. action=queued_for_approval (202) means it is waiting on a merchant manager and NO funds have been collected and no checkout exists yet. action=security_check_required (200) means the amount is at or above the merchant's re-authentication threshold: nothing was written, the staff member must confirm their password at /merchant/payments/security-check, and then resubmit this identical request with the returned security_token. An amount at or above the merchant's block threshold is refused outright with 422 AMOUNT_BLOCKED rather than being returned as an action. Blocked customers are refused, and a payment that would breach the customer's limits is refused with 422 LIMIT_EXCEEDED before any of the threshold routing runs. The platform's own checks apply as on every send: an individual customer's KYC tier limit (422 TIER_LIMIT_EXCEEDED -- separate from the limits you set) and the quote's route (409 ROUTE_CHANGED: quote again; 422 CORRIDOR_BLOCKED; 503 PROVIDER_UNAVAILABLE). Requires an Idempotency-Key header.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `Idempotency-Key` | header | string | yes | Idempotency key (UUID) |

Request body (`merchant.PaymentRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `customer_id` | string | yes |  |
| `purpose_code` | string | yes | Example: `friends_and_family_transfer`. |
| `quote_id` | string | yes |  |
| `send_payment_type` | string | yes | SendPaymentType is how the SENDER funds this transfer (their deposit rail) -- distinct from beneficiary.payment_type, which is how the RECIPIENT is paid. The payment provider rejects a payin without it. Take the values from GET /config/payment-methods?direction=deposit&currency=&lt;send_currency>: `type` -> send_payment_type, `code` -> send_payment_code. Example: `local_wallet`. |
| `beneficiary` | `transaction.BeneficiaryInput` | no |  |
| `beneficiary_id` | string | no |  |
| `failure_redirect_url` | string | no | Example: `http://localhost:3000/payment/failed`. |
| `payment_reference` | string | no | PaymentReference is the sender's own reference for this payment -- an invoice or purchase-order number -- so both sides can cross-check it. Optional, at most 140 characters, no line breaks. Shown on the transfer, its receipt (and PDF) and the recipient's email notification. To attach the invoice itself, upload it with POST /transactions/{reference}/documents. At most 140 characters. Example: `INV-2026-0042`. |
| `security_token` | string | no | SecurityToken is required only when a previous attempt returned security_check_required. It is single-use and bound to this exact payment. |
| `send_payment_code` | string | no | Example: `mtn`. |
| `success_redirect_url` | string | no | SuccessRedirectURL / FailureRedirectURL are where the provider returns the sender's browser after they finish or abandon the hosted checkout. Optional -- when omitted the server-configured defaults apply. Must point at an origin in this deployment's ALLOWED_ORIGINS list, otherwise the request is rejected with 400 INVALID_REDIRECT_URL: an unvalidated post-payment redirect would be a phishing hand-off. Example: `http://localhost:3000/payment/complete`. |

Responses: `200` (data: `merchant.PaymentResult`); `201` (data: `merchant.PaymentResult`); `202` (data: `merchant.PaymentResult`); `400`; `401`; `403`; `404`; `422`; `503`.

#### `POST /merchant/payments/quote`

**Price a payment.**

Returns a locked exchange rate, the fee split and the total the customer will pay for a payment the merchant is about to submit. The quote is bound to the named customer as its sender, so it can only be spent on that customer's payment, and it expires within about 90 seconds. Both payment rails matter and are separate: send_payment_type is how the CUSTOMER funds the payment, while the beneficiary's payment code is how the RECIPIENT is paid - a quote priced on one funding rail can only be sent on that rail, because the fee and the rate both differ per rail.

Request body (`merchant.QuotePaymentRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `customer_id` | string | yes |  |
| `receive_currency` | string | yes | Example: `CAD`. |
| `send_currency` | string | yes | Example: `GHS`. |
| `receive_amount` | string | no | Example: `25.00`. |
| `receive_country` | string | no | Optional: the recipient's country (ISO alpha-2). Send it whenever it is known: the payment provider is chosen per country, and for a currency several countries share (XOF, XAF, EUR, USD) it cannot be derived. A transfer sent to a recipient in another country is re-checked against that country's routing rules, and refused with 409 ROUTE_CHANGED (request a new quote with receive_country) only if they do not allow the quoted route. Example: `NG`. |
| `receive_payment_code` | string | no | Optional: the recipient payout rail, refines the payout-leg rate. Example: `interac`. |
| `receive_payment_type` | string | no | Example: `bank_transfer`. |
| `send_amount` | string | no | Provide EXACTLY ONE of send_amount (price by what the sender pays) or receive_amount (price so the recipient receives exactly this). Example: `100.00`. |
| `send_payment_code` | string | no | Optional: the SENDER's funding rail (how they will pay for this transfer). Fetch it from GET /config/payment-methods?direction=deposit&currency=&lt;send_currency>. Supplying it here prices the payin leg on the rail actually charged and locks it onto the quote, so POST /transactions/send inherits it. The rail is REQUIRED at send time, so pass it here whenever the user has already chosen. Example: `mtn`. |
| `send_payment_type` | string | no | Example: `local_wallet`. |

Responses: `200` (data: `transaction.QuoteResponse`); `400`; `401`; `403`; `404`; `422`; `503`.

#### `POST /merchant/payments/security-check`

**Confirm your password for a high-value payment.**

Re-authenticates the signed-in staff member and returns a single-use security_token valid for five minutes, to be sent back on the payment that triggered the check. The token is bound to the specific staff member, customer and quote, so it cannot be reused on a different payment - and because a quote fixes the amount, currencies and recipient rail, that binding covers all of them. Rate limited: this endpoint verifies a password, so repeated attempts are throttled. A wrong password returns the same message regardless of why it failed.

Request body (`merchant.SecurityCheckRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `customer_id` | string | yes | The payment the token will authorise. The issued token is bound to these values, so it cannot be replayed onto a different payment. |
| `password` | string | yes |  |
| `quote_id` | string | yes |  |

Responses: `200` (data: `merchant.SecurityCheckResponse`); `400`; `401`; `403`; `404`; `429`; `503`.

#### `GET /merchant/payments/{reference}`

**Get a payment's full record and processing stages.**

Returns one of the merchant's own payments in full -- amounts, fee, total charged, the quoted rate, the masked recipient account and payout method, purpose and category, how the customer paid, `payment_reference`/`invoice_number`, the USD value (`settle_amount`, USDC), the customer, branch and staff member who took it, the two gates (`compliance_held`, `approval_status`), `compliance_screening`, `failure_reason` -- plus the ordered lifecycle timeline in `events`. Suitable for polling while a payment is in flight: reading it also asks the payment provider for the order's true state when the payment is not yet finished and has not been checked in the last twenty seconds, so a payment whose provider notification was lost still advances. Reconciliation is best-effort; if the provider is unreachable the locally known state is returned. A superset of the earlier timeline-only response (`reference`, `type`, `status`, `events` are unchanged). Provider order ids are never included. A reference belonging to another merchant returns 404.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Payment reference |

Responses: `200` (data: `merchant.PaymentDetail`); `401`; `403`; `404`; `503`.

#### `GET /merchant/payments/{reference}/documents`

**List a payment's documents.**

Returns the documents attached to one of the merchant's own payments -- by its staff or by the customer from their own app -- oldest first, each with a signed download `url` valid for 15 minutes. A reference belonging to another merchant returns 404.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Payment reference |

Responses: `200` (data: `list of `transaction.TransactionDocument`); `401`; `403`; `404`; `503`.

#### `POST /merchant/payments/{reference}/documents`

**Attach a document to a payment.**

Attaches a file -- typically the INVOICE a business payment settles, or a purchase order -- to one of the merchant's own payments, for cross-checking by both sides. multipart/form-data: `file` (required; PDF, JPEG, PNG, WebP, Word or Excel, at most 10 MB), `doc_type` (required: invoice | purchase_order | contract | proof_of_payment | other; an unknown type is 400), `name` (optional). At most 5 per payment (422 TOO_MANY_DOCUMENTS). Any status, including after completion. The customer sees the document on their own transfer (`uploaded_via: merchant`); the staff member's id is never shown. The response carries a signed `url` valid for 15 minutes. To put the invoice NUMBER on the payment itself, send `payment_reference` on POST /merchant/payments. A reference belonging to another merchant returns 404.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Payment reference |
| `file` | formData | file | yes | Document |
| `doc_type` | formData | string | yes | invoice \| purchase_order \| contract \| proof_of_payment \| other |
| `name` | formData | string | no | Display name |

Responses: `201` (data: `transaction.TransactionDocument`); `400`; `401`; `403`; `404`; `422` TOO_MANY_DOCUMENTS; `503`.

#### `GET /merchant/payments/{reference}/receipt`

**Get a payment receipt.**

Returns a printable receipt for one of the merchant's own COMPLETED payments; a payment that has not settled yet is refused, because a receipt for money that has not arrived is a document a customer will act on wrongly. A reference belonging to another merchant returns 404.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Payment reference |

Responses: `200` (data: `transaction.ReceiptResponse`); `401`; `403`; `404`; `422`; `503`.

### Merchant -- Profile and settings

#### `GET /merchant/profile`

**The merchant's own organisation profile.**

The caller's own organisation record: legal and trading name, partner code, referral code, country, contacts, tier, status and the commission arrangement in force. Readable by all merchant staff. This is a NARROW projection of what Syka holds - internal scores, risk level, status history and relationship notes are deliberately not included. `referral_code` is what attributes a customer who signs up themselves to this merchant. `can_transact` is false whenever the organisation is suspended, terminated or still pending, and is the thing to check before showing a "send payment" button.

Responses: `200` (data: `merchant.MerchantProfile`); `401`; `403`.

#### `GET /merchant/settings/controls`

**Approval authority settings.**

The risk thresholds in force for the caller's organisation, plus the range each one may be set within. Readable by all merchant staff, because these are what decide whether a given payment goes straight through, queues for a manager, asks for a security check, or is refused - a staff member whose payment queued deserves to see why. `configured` is false when nobody has ever set them, in which case the values shown are Syka's platform defaults rather than a choice somebody made. All amounts are decimal STRINGS in USDC and are compared against each payment's settled amount, which is the only unit every corridor shares; a threshold in local currency is not possible because nothing converts one at check time.

Responses: `200` (data: `channelpartner.ControlsView`); `401`; `403`; `503`.

#### `PUT /merchant/settings/controls`

**Update approval authority settings.**

Sets the risk thresholds for the caller's own organisation. MANAGER-ONLY; merchant staff receive 403. Every field is optional - omit one to leave it unchanged. Amounts are decimal STRINGS in USDC. `approval_threshold` is the amount above which a payment waits for a manager's decision; `security_check_threshold` the amount above which the submitting staff member must re-enter their password; `block_threshold` the amount above which a payment is refused outright (422 AMOUNT_BLOCKED) and has no default, because refusing a payment is something a partner opts into. The block threshold must be HIGHER than the approval threshold - otherwise every payment that would have queued is refused before a manager can see it, and the request returns 422 INVALID_CONTROLS. A value above the platform maximum returns 422 CONTROL_ABOVE_PLATFORM_MAXIMUM naming the ceiling; the ranges are in `limits` on the GET. The organisation this applies to is taken from your session, never from the request, so these settings can only ever be your own.

Request body (`channelpartner.UpdateControlsRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `approval_max_age_hours` | integer | no |  |
| `approval_threshold` | string | no |  |
| `block_threshold` | string | no |  |
| `requote_tolerance_bps` | integer | no |  |
| `security_check_threshold` | string | no |  |

Responses: `200` (data: `channelpartner.ControlsView`); `400`; `401`; `403` Manager-only; `422` Thresholds out of range or inconsistent; `503`.

### Merchant -- Reports

#### `GET /merchant/reports/branch-performance`

**Branch performance report.**

Side-by-side comparison of the merchant's branches: staff count, payments, completions, settled volume and fee contribution. Manager-only - merchant staff receive 403, because this exposes every branch's numbers to whoever runs it. A merchant with no branches configured sees a single "unattributed" row covering all its payments; branches are created by a Syka administrator.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `from` | query | string | no | From date |
| `to` | query | string | no | To date |

Responses: `200` (data: `merchant.ReportTable`); `400`; `401`; `403`; `500`.

#### `GET /merchant/reports/compliance`

**Compliance report.**

Verification status across the merchant's customers, customers the merchant has blocked, and payments held or refused for risk reasons. Verification is performed by Syka's identity provider, so these are the statuses recorded on each customer rather than an assessment made here. Payments held for compliance review are held by SYKA, not by the merchant, and are released by Syka after review - approving them in the merchant queue will not release them.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `from` | query | string | no | From date |
| `to` | query | string | no | To date |

Responses: `200` (data: `merchant.ReportTable`); `400`; `401`; `403`; `500`.

#### `POST /merchant/reports/custom/generate`

**Run an ad-hoc report.**

Builds a report from a chosen set of metrics, groupings and filters. Every metric, grouping and filter name must come from the closed catalogue returned by GET /merchant/reports/templates - an unrecognised name is rejected with 400 rather than ignored, because silently dropping a filter WIDENS the query and returns more than was asked for. Filter values are validated by type: a status must be a real status, a currency a three-letter code, and a branch, staff or customer id must belong to the caller's own merchant or the request returns 404. At most 2 groupings and 6 metrics; the window may not exceed 366 days; results are capped at 5,000 rows and the response says so when the cap is reached. Set output_format to csv, xlsx or pdf to download the file instead of JSON.

Request body (`merchant.CustomDefinition`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `group_by` | list of string | yes |  |
| `metrics` | list of string | yes |  |
| `filters` | object | no |  |
| `from` | string | no |  |
| `output_format` | string | no | One of `json`, `csv`, `xlsx`, `pdf`. |
| `to` | string | no |  |

Responses: `200` (data: `merchant.ReportTable`); `400`; `401`; `403`; `404`; `500`.

#### `POST /merchant/reports/custom/schedule`

**Schedule a recurring report.**

Sets up a report to be generated and emailed daily, weekly or monthly to named recipients. Supply either a saved template_id or an inline config; when a template is used its definition is COPIED, so later edits to the template do not silently change what a schedule already approved delivers. Each run covers the period that has just CLOSED - a daily report delivered on the 5th covers the 4th - so a delivered figure never changes afterwards. Runs are claimed atomically, so running more than one server cannot deliver the same report twice, and a run that fails records the reason on the schedule and retries at its next boundary rather than every minute. If the mail transport cannot attach files the report is emailed as a summary rather than not at all.

Request body (`merchant.ScheduleReportRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `format` | string | yes | One of `csv`, `xlsx`, `pdf`. |
| `frequency` | string | yes | One of `daily`, `weekly`, `monthly`. |
| `name` | string | yes | 1 to 100 characters. |
| `recipients` | list of string | yes |  |
| `config` | `merchant.CustomDefinition` | no |  |
| `template_id` | string | no |  |

Responses: `201` (data: `merchant.ReportSchedule`); `400`; `401`; `403`; `404`; `503`.

#### `GET /merchant/reports/customer-activity`

**Customer activity report.**

One row per customer who transacted in the window: payment count, settled volume, first and last payment, and days since their last one. Customers with no payment in the window are not listed, so this is an activity report rather than a directory - use the customer list for that. The summary counts customers with no payment in the last 30 days as at risk; that threshold is a judgement, stated in the report rather than hidden in it.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `from` | query | string | no | From date |
| `to` | query | string | no | To date |
| `branch_id` | query | string | no | Limit to one branch |

Responses: `200` (data: `merchant.ReportTable`); `400`; `401`; `403`; `404`; `500`.

#### `GET /merchant/reports/performance`

**Staff performance report.**

Per-staff-member payment counts, completions, settled volume and fee contribution, ordered by volume. Pass staff_id (or staffId) to narrow to one person. Payments taken before staff attribution existed, or by an account since removed, are grouped as "unattributed" rather than dropped, so the rows still add up to the merchant total. A staff id belonging to another merchant returns 404.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `staffId` | query | string | no | Limit to one staff member |
| `from` | query | string | no | From date |
| `to` | query | string | no | To date |
| `branch_id` | query | string | no | Limit to one branch |

Responses: `200` (data: `merchant.ReportTable`); `400`; `401`; `403`; `404`; `500`.

#### `GET /merchant/reports/revenue`

**Revenue report.**

Fee revenue over time, bucketed by day, week or month. The fee column is Syka's platform fee on the merchant's completed payments, in USDC - it is the base the merchant's commission is calculated from, not the commission itself, which is on the commission statement. Only completed payments count: a payment awaiting checkout has earned nothing. Filter by branch with ?branch= or ?branch_id=.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `period` | query | string | no | day, week or month (default day) |
| `branch` | query | string | no | Limit to one branch |
| `from` | query | string | no | From date |
| `to` | query | string | no | To date |

Responses: `200` (data: `merchant.ReportTable`); `400`; `401`; `403`; `404`; `500`.

#### `GET /merchant/reports/templates`

**List saved report templates.**

The merchant's own saved custom-report definitions and active schedules, plus the catalogue of metrics, groupings and filters a custom report may contain. The catalogue is generated from the same tables the server validates against, so a picker built from it cannot offer something the server will reject. It also carries the limits that apply: maximum groupings, maximum rows and the longest date range allowed.

Responses: `200` (data: `merchant.TemplatesResponse`); `401`; `403`; `500`.

#### `POST /merchant/reports/templates`

**Save a report template.**

Saves a custom-report definition under a name for reuse. The definition is validated against the metric, grouping and filter catalogue before it is stored, so an unrunnable template can never be saved and then fail every time somebody opens it. Template names are unique within a merchant; reusing one returns 409.

Request body (`merchant.SaveTemplateRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `config` | `merchant.CustomDefinition` | yes |  |
| `name` | string | yes | 1 to 100 characters. |

Responses: `201` (data: `merchant.ReportTemplate`); `400`; `401`; `403`; `409`; `500`.

#### `GET /merchant/reports/transaction-summary`

**Transaction summary report.**

Payment volume and counts broken down by status, followed by a breakdown by destination currency in the same table (destination rows are prefixed "to "). Money columns are USDC settled amounts, which is the only unit that can be added across corridors; send volumes are listed per currency and never summed together, because adding GHS to NGN produces a number that means nothing. Settled and fee figures count only completed payments. Defaults to the current calendar month; the window may not exceed 366 days.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `from` | query | string | no | From date (YYYY-MM-DD) |
| `to` | query | string | no | To date |
| `branch_id` | query | string | no | Limit to one branch |
| `staff_id` | query | string | no | Limit to one staff member |

Responses: `200` (data: `merchant.ReportTable`); `400`; `401`; `403`; `404`; `500`.

#### `GET /merchant/reports/trend-analysis`

**Trend analysis report.**

Payment counts and settled volume per period with the change against the previous period in the same table, so the first row has no change. Growth from zero is shown as "new" rather than as a percentage, because a first period of trading is not a percentage story. No forecast is produced: projecting from a single merchant's recent volume would be a guess presented as a figure, and a merchant would plan against it.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `period` | query | string | no | day, week or month (default day) |
| `from` | query | string | no | From date |
| `to` | query | string | no | To date |
| `branch_id` | query | string | no | Limit to one branch |

Responses: `200` (data: `merchant.ReportTable`); `400`; `401`; `403`; `404`; `500`.

#### `GET /merchant/reports/{type}/export`

**Export a report.**

Downloads one of the fixed reports as a file. The type must be one of transaction-summary, customer-activity, performance, revenue, trend-analysis, branch-performance or compliance, and it honours the same filters as the equivalent JSON endpoint. Formats are csv (default), xlsx and pdf; PDF is capped at 5,000 rows, which is the same cap every merchant report already carries, and its built-in fonts cannot render non-Latin text. branch-performance remains manager-only in this form too.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `type` | path | string | yes | Report type |
| `format` | query | string | no | csv (default), xlsx or pdf |
| `from` | query | string | no | From date |
| `to` | query | string | no | To date |
| `period` | query | string | no | day, week or month |
| `branch_id` | query | string | no | Limit to one branch |
| `staff_id` | query | string | no | Limit to one staff member |

Responses: `200`; `400`; `401`; `403`; `404`; `422`; `500`.

### Merchant -- Staff

#### `GET /merchant/roles`

**Merchant team roles.**

The two roles a merchant account can hold, with a label, a description and the exact list of permissions each one carries. Use it to populate the role picker when inviting a team member. MERCHANT_STAFF registers and serves customers and submits their payments; MERCHANT_MANAGER does all of that plus deciding queued approvals, blocking customers, setting their limits and comparing branches. The list is generated from the same permission catalogue the server enforces with, so it cannot describe access the guards do not actually grant.

Responses: `200` (data: `list of `auth.RoleInfo`); `401`; `403`.

#### `GET /merchant/staff`

**List the merchant's staff.**

Returns the merchant's own staff accounts (MERCHANT_STAFF and MERCHANT_MANAGER), optionally narrowed to one branch with branch_id. Only identity, role, status and branch are returned -- never credentials or two-factor state. A branch_id belonging to another merchant returns 404 rather than an empty list, so the endpoint cannot be used to probe for branch ids. Staff accounts are provisioned by a Syka administrator, not from this app.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `branch_id` | query | string | no | Limit to one branch |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `merchant.StaffMember`); `401`; `403`; `404`; `500`.

#### `POST /merchant/staff`

**Invite a team member.**

Creates a login for one of the caller's own people - the merchant equivalent of a teller account - and returns a temporary password that is shown ONCE and is also emailed to them. MANAGER-ONLY; merchant staff receive 403. Set `manager: true` for MERCHANT_MANAGER, otherwise the account is MERCHANT_STAFF (see GET /merchant/roles). `branch_id` is optional but matters: it is copied onto every customer that person registers and every payment they take, and the branch reports are built from those snapshots, so a staff member without one produces unattributed rows. A branch id that is not yours returns 404. The employer is taken from your session, never from the request, so a team member can only ever be created inside your own organisation. The email address must not already exist on the platform (409).

Request body (`merchant.CreateStaffRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `email` | string | yes | At most 200 characters. |
| `first_name` | string | yes | 1 to 50 characters. |
| `last_name` | string | yes | 1 to 50 characters. |
| `branch_id` | string | no |  |
| `country_code` | string | no |  |
| `manager` | boolean | no | Manager grants MERCHANT_MANAGER: deciding approvals, blocking customers, setting their limits and comparing branches. |
| `phone` | string | no | At most 30 characters. |

Responses: `201` (data: `channelpartner.StaffCreatedResponse`); `400`; `401`; `403` Manager-only; `404` Branch not found; `409` Email already in use; `503`.

## Reference: Merchant applications (public, no sign-in)

The self-registration wizard. Addressed by a tracking token, never by a session.

### Applicants -- Applications

#### `POST /merchant-applications`

**Start a merchant application (public).** No sign-in needed.

Step 1 of the public merchant registration wizard. Creates a DRAFT application and returns a `tracking_token` - an unguessable handle that addresses this application for an applicant who has no Syka account. There is no password and no account: keep the token, or use the recovery endpoints to have it re-sent. The token is also emailed as part of `status_url_path`. A draft is NOT visible to administrators until it is submitted, so an abandoned form never reaches the review queue. Returns 409 APPLICATION_EXISTS when an application for that email is already in progress (a rejected one does not block a new attempt). Rate limited per IP.

Request body (`channelpartner.PublicApplicationRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `business_name` | string | yes | 2 to 200 characters. |
| `business_type` | string | yes | At most 100 characters. |
| `country` | string | yes |  |
| `email` | string | yes | At most 200 characters. |
| `first_name` | string | yes | 1 to 50 characters. |
| `last_name` | string | yes | 1 to 50 characters. |
| `city` | string | no | At most 100 characters. |
| `phone` | string | no | At most 30 characters. |
| `target_audience` | string | no | At most 60 characters. |
| `trading_name` | string | no | At most 200 characters. |

Responses: `201` (data: `channelpartner.PublicApplicationCreated`); `400`; `409` An application for this email is already in progress; `429`.

#### `POST /merchant-applications/recover`

**Recover a merchant application link (public).** No sign-in needed.

Emails a six-digit code to the contact address on a live application, valid for ten minutes. Exchange it at /merchant-applications/recover/verify for the tracking token. ALWAYS returns 202 with the same body whether or not an application exists for that address - so this endpoint cannot be used to discover which businesses have applied. Rate limited per IP.

Request body (`channelpartner.RecoverRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `email` | string | yes | At most 200 characters. |

Responses: `202`; `400`; `429`; `503` Recovery not available on this deployment.

#### `POST /merchant-applications/recover/verify`

**Verify a merchant application recovery code (public).** No sign-in needed.

Exchanges the emailed six-digit code for the application's tracking token, so the applicant can continue where they left off. The code is single-use and expires after ten minutes; an invalid or expired one returns 400 INVALID_CODE. Tightly rate limited - this is the only endpoint that hands out a tracking token.

Request body (`channelpartner.RecoverVerifyRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `code` | string | yes | 4 to 10 characters. |
| `email` | string | yes | At most 200 characters. |

Responses: `200` (data: `channelpartner.PublicApplicationCreated`); `400` Invalid or expired code; `404`; `429`; `503`.

#### `GET /merchant-applications/requirements`

**Merchant application requirements (public).** No sign-in needed.

The reference data the public merchant registration form is built from: the documents that must be uploaded (with their codes, accepted content types and size cap), the business-type choices and the target-audience choices. Unauthenticated. Render the form from this rather than hardcoding the lists - the SAME document list decides whether an application may be submitted, so a hardcoded copy would go out of step with the rule the moment compliance asks for another document. The `code` of each document is what you send as `document_type` when uploading.

Responses: `200` (data: `channelpartner.Requirements`).

#### `GET /merchant-applications/{token}`

**Merchant application status (public).** No sign-in needed.

The applicant's view of their own application, addressed by the tracking token: their submitted details, which required documents are still missing, whether it can be submitted yet, and where the decision stands. Unauthenticated - the token is the credential, so treat it as one. Serves both the remaining wizard steps and the post-submission status page. `status_label` is a plain-English summary; the internal review stages (background check, interview) are deliberately collapsed into "Under review". Uploaded documents are listed by name and type only, with NO download links.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `token` | path | string | yes | Tracking token |

Responses: `200` (data: `channelpartner.PublicApplicationStatus`); `404` No application for that link; `503`.

#### `PUT /merchant-applications/{token}`

**Amend a merchant application (public).** No sign-in needed.

Replaces the details on a DRAFT application - the wizard's Back button. Send the whole form, as on create. Returns 422 APPLICATION_SUBMITTED once it has been submitted, because a reviewer may already be working from it; corrections after that go through support. Changing the contact email to one that already has an application in progress returns 409.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `token` | path | string | yes | Tracking token |

Request body (`channelpartner.PublicApplicationRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `business_name` | string | yes | 2 to 200 characters. |
| `business_type` | string | yes | At most 100 characters. |
| `country` | string | yes |  |
| `email` | string | yes | At most 200 characters. |
| `first_name` | string | yes | 1 to 50 characters. |
| `last_name` | string | yes | 1 to 50 characters. |
| `city` | string | no | At most 100 characters. |
| `phone` | string | no | At most 30 characters. |
| `target_audience` | string | no | At most 60 characters. |
| `trading_name` | string | no | At most 200 characters. |

Responses: `200` (data: `channelpartner.PublicApplicationStatus`); `400`; `404`; `409`; `422` Already submitted.

#### `POST /merchant-applications/{token}/documents`

**Upload a merchant application document (public).** No sign-in needed.

Step 2 of the wizard. Multipart: `file` plus `document_type`, whose value must be one of the `code`s from GET /merchant-applications/requirements - an unrecognised code is refused rather than filed as "other", because the reviewer's checklist is built from those codes and a mislabelled upload reads as a missing one. PDF, JPEG, PNG or WebP, 10 MB maximum. Uploading the same type again REPLACES the previous file, which is how a blurred photo is corrected. Returns the full application status so the progress bar can be redrawn from one response.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `token` | path | string | yes | Tracking token |
| `document_type` | formData | string | yes | Document code from /merchant-applications/requirements |
| `file` | formData | file | yes | The document |

Responses: `201` (data: `channelpartner.PublicApplicationStatus`); `400` Unknown document type, unsupported file type, or too large; `404`; `422` Already submitted; `503` Document storage not configured.

#### `POST /merchant-applications/{token}/submit`

**Submit a merchant application (public).** No sign-in needed.

Step 3 of the wizard. Moves the draft into the administrators' review queue, after which it can no longer be edited. Returns 422 MISSING_DOCUMENTS, naming each one in `details.missing_documents`, if any required document has not been uploaded - check `can_submit` on the status response before enabling the button. Approval happens in the Syka admin app; the applicant watches progress on the status endpoint.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `token` | path | string | yes | Tracking token |

Responses: `200` (data: `channelpartner.PublicApplicationStatus`); `404`; `422` Documents missing, or already submitted.

## Reference: Admin app

Syka administrators (`app_context: admin`). Five roles sign in here: ADMIN, SUPER_ADMIN, COMPLIANCE_OFFICER, FINANCE_ADMIN and SUPPORT_AGENT. Many endpoints admit only some of them, and the server answers 403 to the others; where the code's description names the roles, the entry repeats it. The role catalogue is `GET /admin/config/roles`.

### Admin -- Audit and security

#### `GET /admin/audit/api-keys`

**List API keys (admin).**

Returns issued API keys (metadata only -- the secret is never returned after creation).

Responses: `200` (data: `list of `admin.apiKeyDoc`).

#### `POST /admin/audit/api-keys`

**Create an API key (super-admin).**

Issues a new API key. The full secret is returned ONCE in the response (only its hash is stored). Use it as a Bearer token for programmatic/partner access.

Request body (`admin.createAPIKeyRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | yes |  |
| `scopes` | list of string | no |  |

Responses: `201`; `400`.

#### `DELETE /admin/audit/api-keys/{id}`

**Revoke an API key (super-admin).**

Deactivates an API key so it can no longer be used.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | API key id |

Responses: `200`; `404`.

#### `GET /admin/audit/failed-logins`

**List failed login attempts (admin).**

Returns audit entries for failed login attempts (login action with a 4xx status).

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `admin.auditView`).

#### `GET /admin/audit/logs`

**Query audit logs (admin).**

Returns immutable audit-log entries with optional user/action filters, newest first.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | query | string | no | Filter by user id |
| `action` | query | string | no | Filter by action (e.g. 'POST /auth/login') |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `admin.auditView`).

#### `GET /admin/audit/security-events`

**Security events (admin).**

Returns security-relevant audit entries -- authentication actions that failed (4xx) -- newest first.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `admin.auditView`).

### Admin -- Channel partners

#### `GET /admin/channel-partners`

**List channel partners (admin).**

Commercial channel partners -- the larger institutional relationships with a revenue-share agreement, as opposed to merchants. Same filters and shape as the merchant list; they share one collection discriminated by `kind`. NOTE: this is the COMMERCIAL partner CRM. `GET /admin/partners` is a different thing entirely -- the technical registry of payment providers we integrate with.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `search` | query | string | no | Match legal/trading name, code or referral code |
| `status` | query | string | no | pending \| approved \| active \| suspended \| terminated |
| `tier` | query | string | no | bronze \| silver \| gold \| platinum |
| `page` | query | integer | no | Page (default 1) |
| `limit` | query | integer | no | Page size (default 20, max 100) |

Responses: `200` (data: `list of `channelpartner.Partner`); `401`; `403`.

#### `POST /admin/channel-partners`

**Create a channel partner (admin).**

Registers a commercial channel partner. Identical to merchant creation except the record's `kind`, which determines which admin tree can see and edit it. Starts `pending` and earns nothing until approved.

Request body (`channelpartner.UpsertPartnerRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `country` | string | yes |  |
| `legal_name` | string | yes | 2 to 200 characters. |
| `address` | string | no | At most 300 characters. |
| `city` | string | no | At most 100 characters. |
| `code` | string | no | At most 40 characters. |
| `commission` | `commission.Config` | no |  |
| `contacts` | list of `channelpartner.Contact` | no |  |
| `referral_code` | string | no | At most 40 characters. |
| `risk_level` | string | no | One of `LOW`, `MEDIUM`, `HIGH`, `VERY_HIGH`. |
| `scores` | `channelpartner.Scores` | no |  |
| `tier` | string | no | One of `bronze`, `silver`, `gold`, `platinum`. |
| `trading_name` | string | no | At most 200 characters. |

Responses: `201` (data: `channelpartner.Partner`); `400`; `403`; `409`.

#### `GET /admin/channel-partners/onboarding`

**Channel partner onboarding pipeline (admin).**

Applications currently working through onboarding for the channel-partner track, newest first, with the same stage/status/search filters as the merchant applications list. Use /admin/merchants/applications for the merchant track -- both read one collection discriminated by `kind`.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `stage` | query | string | no | submitted \| background_check \| interview \| documents \| approved \| rejected \| onboarded |
| `status` | query | string | no | pending \| in_progress \| approved \| rejected |
| `search` | query | string | no | Match legal/trading name or contact |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `channelpartner.Application`).

#### `GET /admin/channel-partners/{id}`

**Channel partner detail (admin).**

Full commercial CRM profile for a channel partner: legal entity, contacts, tier, revenue-share arrangement, scores, status history and check-ins. Returns 404 for a merchant id.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Channel partner id |

Responses: `200` (data: `channelpartner.Partner`); `400`; `404`.

#### `GET /admin/channel-partners/{id}/customers`

**Customers referred by a channel partner (admin).**

The customers attributed to this channel partner, newest first. Same data and rules as the merchant client list.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Channel partner id |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `channelpartner.ReferredCustomer`); `404`.

#### `GET /admin/channel-partners/{id}/documents`

**Channel partner documents (admin).**

Agreements and due-diligence files held for a channel partner, newest first. Each carries a SHORT-LIVED presigned `url` valid for 15 minutes -- the storage bucket is private, so do not cache or share the link. A document whose `url` is absent could not be signed; the metadata is still returned. Returns metadata with no urls when document storage is not configured on this deployment.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Channel partner id |

Responses: `200` (data: `list of `channelpartner.Document`); `404`.

#### `POST /admin/channel-partners/{id}/documents`

**Upload a channel partner document (admin).**

Stores an agreement or due-diligence file (multipart `file`, max 10 MB). Accepts PDF, JPEG, PNG, Word and Excel only -- this is an agreements store, not a general file host. Optional `name` and `doc_type` form fields label the document; `name` defaults to the filename. The file goes to private object storage and only its key is recorded, so it is always served back through a short-lived presigned link. Returns 503 when document storage is not configured.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Channel partner id |
| `file` | formData | file | yes | Document |
| `name` | formData | string | no | Display name (defaults to the filename) |
| `doc_type` | formData | string | no | e.g. agreement, due_diligence, id |

Responses: `201` (data: `channelpartner.Document`); `400`; `404`; `503` Document storage not configured.

#### `GET /admin/channel-partners/{id}/payments`

**Channel partner revenue-share payout history (admin).**

The revenue-share position for a channel partner: earned, paid, outstanding, and the payout history. Same computation as merchant commission -- a share of our platform fee on completed attributed transactions, with reversed transactions excluded.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Channel partner id |
| `limit` | query | integer | no | Payout history rows |

Responses: `200` (data: `commission.Earnings`); `404`.

#### `GET /admin/channel-partners/{id}/performance`

**Channel partner performance (admin).**

Customer, volume and transaction trends for a channel partner. Same computation and caveats as merchant performance -- `scores` are admin judgement, the rest is derived from completed attributed transactions.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Channel partner id |
| `months` | query | integer | no | Months of trend (default 12, max 36) |

Responses: `200` (data: `channelpartner.Performance`); `404`.

#### `PUT /admin/channel-partners/{id}/status`

**Approve, suspend or terminate a channel partner (admin).**

Same lifecycle and rules as the merchant status change: guarded transitions, an audited reason, and commission accrual stopping the moment a partner leaves approved/active.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Channel partner id |

Request body (`channelpartner.UpdateStatusRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `reason` | string | yes | 5 to 500 characters. |
| `status` | string | yes | One of `approved`, `active`, `suspended`, `terminated`. |

Responses: `200` (data: `channelpartner.Partner`); `404`; `422`.

#### `GET /admin/channel-partners/{id}/transactions`

**Transactions attributed to a channel partner (admin).**

Transactions attributed to this channel partner at creation time. Same snapshot semantics as the merchant transaction list.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Channel partner id |
| `status` | query | string | no | Filter by transaction status |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200`; `404`.

### Admin -- Commissions

#### `GET /admin/commissions`

**Commission payouts (admin).**

Commission payouts across merchants and channel partners, newest first. Filter by `kind` (merchant | partner) and `status` (pending | paid | cancelled). Each row is a BATCH of accruals settled together, not one transaction's commission. Amounts are decimal strings in the settlement currency.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `kind` | query | string | no | merchant \| partner |
| `status` | query | string | no | pending \| paid \| cancelled |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `commission.Payout`); `401`; `403`.

#### `POST /admin/commissions/statement`

**Commission financial statement (admin).**

Generates a PDF summarising the platform-wide commission position -- paid this month, pending, total outstanding, lifetime earned and the count of partners currently owed. Returns a FILE download (Content-Disposition attachment), not the JSON envelope. For a single partner's statement use POST /admin/merchants/{id}/report instead. NOTE: the PDF uses Latin-1 core fonts, so characters outside that range render as "?".

Responses: `200`; `401`; `403`; `500`.

#### `GET /admin/commissions/summary`

**Commission summary (admin).**

Stat-card figures for the commissions screen: paid this month, pending payouts, total outstanding, partners with unpaid commission, and lifetime commission earned. `total_outstanding` is accrued-but-unsettled commission and should match the commission-payable balance in the ledger -- a persistent divergence means an accrual posted without its ledger pair and is worth investigating. Reversed accruals are excluded from every figure.

Responses: `200` (data: `commission.Summary`); `401`; `403`.

#### `POST /admin/commissions/{id}/mark-paid`

**Mark a commission payout paid (admin).**

Settles a pending payout: its accruals become paid and the commission-payable liability is discharged in the ledger. IDEMPOTENT -- marking an already-paid payout returns it unchanged rather than double-posting. Only a `pending` payout can be settled; anything else is 422. This RECORDS that money was sent -- it does not move money, because commission is paid out of band by finance. Pass `payment_reference` to record the bank or transfer reference.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Payout id |

Request body (`commission.MarkPaidRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `payment_reference` | string | no | At most 200 characters. |

Responses: `200` (data: `commission.Payout`); `400`; `403`; `404`; `422` Payout is not pending.

### Admin -- Compliance

#### `GET /admin/compliance/alerts`

**List AML alerts/cases (admin).**

Returns compliance cases raised by the monitoring rules / watchlist, optionally filtered by status (open|dismissed|escalated|held).

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `status` | query | string | no | Status filter |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `compliance.Case`).

#### `GET /admin/compliance/alerts/{id}`

**Get an AML case (admin).**

Returns a single compliance case with its action history.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Case id |

Responses: `200` (data: `compliance.Case`); `404`.

#### `POST /admin/compliance/alerts/{id}/action`

**Action an AML case (admin).**

Records a decision on a case: dismiss, escalate, or hold. The actor and note are stored on the case timeline.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Case id |

Request body (`compliance.CaseActionRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `action` | string | yes | One of `dismiss`, `escalate`, `hold`. |
| `note` | string | no |  |

Responses: `200`; `404`.

#### `GET /admin/compliance/risk/{user_id}`

**Get a user's risk profile (admin).**

Returns the AML risk profile (LOW|MEDIUM|HIGH|VERY_HIGH) for a user, or 404 if none has been set.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | User id |

Responses: `200` (data: `compliance.RiskProfile`); `404`.

#### `PUT /admin/compliance/risk/{user_id}`

**Override a user's risk profile (admin).**

Sets a manual compliance override of a user's AML risk level (LOW|MEDIUM|HIGH|VERY_HIGH). Upserts the risk profile and records the acting officer.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | User id |

Request body (`compliance.RiskOverrideRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `risk_level` | string | yes | One of `LOW`, `MEDIUM`, `HIGH`, `VERY_HIGH`. |
| `notes` | string | no |  |

Responses: `200` (data: `compliance.RiskProfile`); `400`.

#### `GET /admin/compliance/rules`

**List monitoring rules (admin).**

Returns the admin-configured transaction-monitoring rules (threshold/velocity/structuring/geo).

Responses: `200` (data: `list of `compliance.Rule`).

#### `POST /admin/compliance/rules`

**Create a monitoring rule (admin).**

Creates a transaction-monitoring rule. action=hold blocks a matching send (ON_HOLD + case); action=alert only raises a case. Evaluated at send time, on every send path (app, merchant, teller). `amount_threshold` is in USD: the threshold and structuring types compare it with the transfer's USDC value, so one rule means the same thing in every corridor (before 2026-10-08 it was compared with the send amount in the sender's own currency).

Request body (`compliance.RuleRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | yes |  |
| `type` | string | yes | One of `threshold`, `velocity`, `structuring`, `geo`. |
| `action` | string | no | One of `alert`, `hold`. |
| `active` | boolean | no |  |
| `amount_threshold` | string | no | AmountThreshold is in USD (compared with the transfer's USDC value), for the threshold and structuring types. Until 2026-10-08 it was compared with the SEND amount in the sender's own currency. |
| `countries` | list of string | no |  |
| `max_count` | integer | no |  |
| `priority` | integer | no |  |
| `window_hours` | integer | no |  |

Responses: `201` (data: `compliance.Rule`); `400`.

#### `PUT /admin/compliance/rules/{id}`

**Update a monitoring rule (admin).**

Replaces a monitoring rule's parameters. `amount_threshold` is in USD (compared with the transfer's USDC value).

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Rule id |

Request body (`compliance.RuleRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | yes |  |
| `type` | string | yes | One of `threshold`, `velocity`, `structuring`, `geo`. |
| `action` | string | no | One of `alert`, `hold`. |
| `active` | boolean | no |  |
| `amount_threshold` | string | no | AmountThreshold is in USD (compared with the transfer's USDC value), for the threshold and structuring types. Until 2026-10-08 it was compared with the SEND amount in the sender's own currency. |
| `countries` | list of string | no |  |
| `max_count` | integer | no |  |
| `priority` | integer | no |  |
| `window_hours` | integer | no |  |

Responses: `200`; `404`.

#### `DELETE /admin/compliance/rules/{id}`

**Delete a monitoring rule (admin).**

Removes a monitoring rule.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Rule id |

Responses: `200`; `404`.

#### `GET /admin/compliance/sar`

**List SARs (admin).**

Returns Suspicious Activity Report drafts and submissions.

Responses: `200` (data: `list of `compliance.SAR`).

#### `POST /admin/compliance/sar`

**Create a SAR draft (admin).**

Creates a Suspicious Activity Report draft.

Request body (`compliance.SARRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `narrative` | string | no |  |
| `subject` | string | no |  |
| `submit` | boolean | no |  |
| `user_id` | string | no |  |

Responses: `201` (data: `compliance.SAR`); `400`.

#### `PUT /admin/compliance/sar/{id}`

**Update / submit a SAR (admin).**

Edits a SAR draft, or submits it when submit=true.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | SAR id |

Request body (`compliance.SARRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `narrative` | string | no |  |
| `subject` | string | no |  |
| `submit` | boolean | no |  |
| `user_id` | string | no |  |

Responses: `200`; `404`.

#### `POST /admin/compliance/screen`

**Manual sanctions/watchlist screen (admin).**

Screens a name/phone/email/country against the internal watchlist and returns any hits. (TransFi performs the regulated sanctions screening; this is our additional internal layer.) Every screen is recorded to the screening history and is retrievable per user via GET /admin/users/{user_id}/screening.

Request body (`compliance.ScreenRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `country` | string | no |  |
| `email` | string | no |  |
| `name` | string | no |  |
| `phone` | string | no |  |

Responses: `200` (data: `compliance.ScreenResult`); `400`; `401`; `403`; `500`.

#### `GET /admin/compliance/watchlist`

**List watchlist (admin).**

Returns the internal AML watchlist entries.

Responses: `200` (data: `list of `compliance.WatchlistEntry`).

#### `POST /admin/compliance/watchlist`

**Add a watchlist entry (admin).**

Adds an internal watchlist entry (kind name|phone|email|country). Matching beneficiaries are held at send time.

Request body (`compliance.WatchlistRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `kind` | string | yes | One of `name`, `phone`, `email`, `country`. |
| `value` | string | yes |  |
| `reason` | string | no |  |

Responses: `201` (data: `compliance.WatchlistEntry`); `400`.

#### `DELETE /admin/compliance/watchlist/{id}`

**Remove a watchlist entry (admin).**

Removes an internal watchlist entry.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Entry id |

Responses: `200`; `404`.

### Admin -- Configuration: Corridors

#### `GET /admin/config/corridors`

**Deprecated.** **List corridor configs (admin).**

DEPRECATED: never read by routing. Which provider carries a corridor is set by routing rules (`/admin/config/routing/rules`); these rows are kept so existing screens keep working, and will never start moving money. Returns the configured send-to-receive corridors and the partners listed for each.

Responses: `200` (data: `list of `admin.CorridorConfig`).

#### `POST /admin/config/corridors`

**Deprecated.** **Create a corridor config (admin).**

DEPRECATED: never read by routing -- use `POST /admin/config/routing/rules`. Stores a send-to-receive corridor, its delivery methods and a partner list. ADMIN or SUPER_ADMIN only.

Request body (`admin.CorridorRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `receive_country` | string | yes | Example: `CA`. |
| `send_country` | string | yes | Example: `GH`. |
| `active` | boolean | no |  |
| `delivery_methods` | list of string | no |  |
| `partners` | list of string | no |  |
| `priority` | integer | no |  |

Responses: `201` (data: `admin.CorridorConfig`); `400`; `403` ADMIN or SUPER_ADMIN only.

#### `PUT /admin/config/corridors/{id}`

**Deprecated.** **Update a corridor config (admin).**

DEPRECATED: never read by routing -- use `PUT /admin/config/routing/rules/{id}`. Replaces a corridor's delivery methods, partners, priority and active flag. ADMIN or SUPER_ADMIN only.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Corridor ID |

Request body (`admin.CorridorRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `receive_country` | string | yes | Example: `CA`. |
| `send_country` | string | yes | Example: `GH`. |
| `active` | boolean | no |  |
| `delivery_methods` | list of string | no |  |
| `partners` | list of string | no |  |
| `priority` | integer | no |  |

Responses: `200`; `403` ADMIN or SUPER_ADMIN only; `404`.

#### `DELETE /admin/config/corridors/{id}`

**Deprecated.** **Delete a corridor config (admin).**

DEPRECATED: never read by routing. Removes a corridor configuration. ADMIN or SUPER_ADMIN only.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Corridor ID |

Responses: `200`; `403` ADMIN or SUPER_ADMIN only; `404`.

### Admin -- Configuration: Countries

#### `GET /admin/config/countries`

**List supported countries (admin).**

Returns the admin-managed supported-country list (send/receive flags, currency, dial code).

Responses: `200` (data: `list of `settings.SupportedCountry`).

#### `POST /admin/config/countries`

**Add/update a supported country (admin).**

Creates or updates a supported country (keyed by ISO alpha-2 code), including its send/receive availability.

Request body (`settings.UpsertCountryRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `code` | string | yes |  |
| `active` | boolean | no |  |
| `currency` | string | no |  |
| `dial_code` | string | no |  |
| `name` | string | no |  |
| `receive` | boolean | no |  |
| `send` | boolean | no |  |

Responses: `200` (data: `settings.SupportedCountry`); `400`.

#### `PUT /admin/config/countries/{code}`

**Update a supported country by code (admin).**

Updates a supported country identified by the path code.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `code` | path | string | yes | ISO alpha-2 code |

Request body (`settings.UpsertCountryRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `code` | string | yes |  |
| `active` | boolean | no |  |
| `currency` | string | no |  |
| `dial_code` | string | no |  |
| `name` | string | no |  |
| `receive` | boolean | no |  |
| `send` | boolean | no |  |

Responses: `200` (data: `settings.SupportedCountry`); `400`.

#### `DELETE /admin/config/countries/{code}`

**Remove a supported country (admin).**

Removes a supported country by ISO alpha-2 code.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `code` | path | string | yes | ISO alpha-2 code |

Responses: `200`; `404`.

### Admin -- Configuration: Feature flags

#### `GET /admin/config/feature-flags`

**List feature flags (admin).**

Returns all feature flags and their enabled state.

Responses: `200` (data: `list of `settings.FeatureFlag`).

#### `POST /admin/config/feature-flags`

**Create a feature flag (admin).**

Creates a feature flag with a unique name and initial enabled state.

Request body (`settings.UpsertFlagRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | yes |  |
| `description` | string | no |  |
| `enabled` | boolean | no |  |

Responses: `201` (data: `settings.FeatureFlag`); `400`.

#### `PUT /admin/config/feature-flags/{id}`

**Update a feature flag (admin).**

Replaces a feature flag's name, description, and enabled state.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Flag ID |

Request body (`settings.UpsertFlagRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | yes |  |
| `description` | string | no |  |
| `enabled` | boolean | no |  |

Responses: `200`; `404`.

#### `DELETE /admin/config/feature-flags/{id}`

**Delete a feature flag (admin).**

Permanently removes a feature flag.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Flag ID |

Responses: `200`; `404`.

#### `PUT /admin/config/feature-flags/{id}/toggle`

**Enable/disable a feature flag (admin).**

Sets a feature flag's enabled state without other changes.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Flag ID |

Request body (`settings.ToggleRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `enabled` | boolean | no |  |

Responses: `200`; `404`.

### Admin -- Configuration: Financial partners

#### `GET /admin/config/financial-partners`

**List financial partners / KYC providers (admin).**

Returns the configured financial partners (or KYC providers), priority-ordered. Descriptive records only: routing does NOT read them. Which provider carries a transfer is decided by the routing policy and rules (`GET`/`PUT /admin/config/routing/policy`, `/admin/config/routing/rules`), and what each registered provider can do and whether it is in service is on `GET /admin/partners`. The same holds for KYC providers (`/admin/config/kyc-providers`): which company verifies a country's customers is set by the verification policy (`GET`/`PUT /admin/config/verification/policy`).

Responses: `200` (data: `list of `partnercfg.PartnerConfig`).

#### `POST /admin/config/financial-partners`

**Create a financial partner / KYC provider (admin).**

Registers a partner/provider config (name, countries, payment methods, priority, non-secret config). Secrets stay in env/Vault, not here.

Request body (`partnercfg.PartnerRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | yes |  |
| `active` | boolean | no |  |
| `config` | object | no |  |
| `countries` | list of string | no |  |
| `display_name` | string | no |  |
| `payment_methods` | list of string | no |  |
| `priority` | integer | no |  |

Responses: `201` (data: `partnercfg.PartnerConfig`); `400`.

#### `PUT /admin/config/financial-partners/{id}`

**Update a financial partner / KYC provider (admin).**

Replaces a partner/provider config.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Partner id |

Request body (`partnercfg.PartnerRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | yes |  |
| `active` | boolean | no |  |
| `config` | object | no |  |
| `countries` | list of string | no |  |
| `display_name` | string | no |  |
| `payment_methods` | list of string | no |  |
| `priority` | integer | no |  |

Responses: `200`; `404`.

#### `DELETE /admin/config/financial-partners/{id}`

**Delete a financial partner / KYC provider (admin).**

Removes a partner/provider config.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Partner id |

Responses: `200`; `404`.

### Admin -- Configuration: Fx markups

#### `GET /admin/config/fx-markups`

**List FX markup rules (admin).**

Returns the configured fee rules that use the fx_markup model (a convenience view over the fee engine).

Responses: `200` (data: `list of `fee.FeeRule`).

### Admin -- Configuration: Kyc providers

#### `GET /admin/config/kyc-providers`

**List financial partners / KYC providers (admin).**

Returns the configured financial partners (or KYC providers), priority-ordered. Descriptive records only: routing does NOT read them. Which provider carries a transfer is decided by the routing policy and rules (`GET`/`PUT /admin/config/routing/policy`, `/admin/config/routing/rules`), and what each registered provider can do and whether it is in service is on `GET /admin/partners`. The same holds for KYC providers (`/admin/config/kyc-providers`): which company verifies a country's customers is set by the verification policy (`GET`/`PUT /admin/config/verification/policy`).

Responses: `200` (data: `list of `partnercfg.PartnerConfig`).

#### `POST /admin/config/kyc-providers`

**Create a financial partner / KYC provider (admin).**

Registers a partner/provider config (name, countries, payment methods, priority, non-secret config). Secrets stay in env/Vault, not here.

Request body (`partnercfg.PartnerRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | yes |  |
| `active` | boolean | no |  |
| `config` | object | no |  |
| `countries` | list of string | no |  |
| `display_name` | string | no |  |
| `payment_methods` | list of string | no |  |
| `priority` | integer | no |  |

Responses: `201` (data: `partnercfg.PartnerConfig`); `400`.

#### `PUT /admin/config/kyc-providers/{id}`

**Update a financial partner / KYC provider (admin).**

Replaces a partner/provider config.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Partner id |

Request body (`partnercfg.PartnerRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | yes |  |
| `active` | boolean | no |  |
| `config` | object | no |  |
| `countries` | list of string | no |  |
| `display_name` | string | no |  |
| `payment_methods` | list of string | no |  |
| `priority` | integer | no |  |

Responses: `200`; `404`.

#### `DELETE /admin/config/kyc-providers/{id}`

**Delete a financial partner / KYC provider (admin).**

Removes a partner/provider config.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Partner id |

Responses: `200`; `404`.

### Admin -- Configuration: Limits

#### `GET /admin/config/limits`

**KYC tier transaction limits (admin).**

Current per-tier daily/monthly limits (USD). Static config (auth.TierLimits). ENFORCED since 2026-10-29: every individual send is checked against them (rolling 24 h and the calendar month, UTC); over the limit is 422 TIER_LIMIT_EXCEEDED.

Responses: `200`.

### Admin -- Configuration: Partner matrix

#### `GET /admin/config/partner-matrix`

**List partner-country matrix (admin).**

Returns the country-to-provider matrix. NOT read by any routing today. Its financial rows are superseded by routing rules (`/admin/config/routing/rules`) and will never be read, so stale rows cannot start moving money; `kind=kyc` rows are kept for future KYC-provider routing.

Responses: `200` (data: `list of `partnercfg.MatrixEntry`).

#### `POST /admin/config/partner-matrix`

**Add a partner-country matrix entry (admin).**

Maps a country to a provider (financial or kyc) with a priority. NOT read by any routing: for financial providers use routing rules (`POST /admin/config/routing/rules`); `kind=kyc` rows are kept for future KYC-provider routing.

Request body (`partnercfg.MatrixRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `country` | string | yes |  |
| `kind` | string | yes | One of `financial`, `kyc`. |
| `provider` | string | yes |  |
| `active` | boolean | no |  |
| `priority` | integer | no |  |

Responses: `201` (data: `partnercfg.MatrixEntry`); `400`.

#### `PUT /admin/config/partner-matrix/{id}`

**Update a partner-country matrix entry (admin).**

Replaces a matrix entry. NOT read by any routing (see `GET /admin/config/partner-matrix`).

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Entry id |

Request body (`partnercfg.MatrixRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `country` | string | yes |  |
| `kind` | string | yes | One of `financial`, `kyc`. |
| `provider` | string | yes |  |
| `active` | boolean | no |  |
| `priority` | integer | no |  |

Responses: `200`; `404`.

#### `DELETE /admin/config/partner-matrix/{id}`

**Delete a partner-country matrix entry (admin).**

Removes a matrix entry. NOT read by any routing (see `GET /admin/config/partner-matrix`).

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Entry id |

Responses: `200`; `404`.

### Admin -- Configuration: Roles

#### `GET /admin/config/roles`

**Role catalogue / RBAC (admin).**

Every role the platform defines, grouped by the app context it can log in through, with a human label, a description and the permissions that role currently holds. Use it to drive role pickers and to decide which admin controls to render. IMPORTANT: `permissions` is ADVISORY -- the only authorization enforced at request time is the role allow-list on each route, so the permission list describes what the routes accept today rather than a separately enforced policy. `permission_catalogue` returns every permission code with its label so a UI can render a legend.

Responses: `200`; `401`; `403`.

### Admin -- Configuration: Settings

#### `GET /admin/config/settings`

**List system settings (admin).**

Returns all runtime system settings (key/value), sorted by key.

Responses: `200` (data: `list of `settings.SystemSetting`).

#### `PUT /admin/config/settings`

**Upsert system settings (admin).**

Creates or updates a batch of system settings (key/value/description). Takes effect immediately.

Request body (`settings.UpsertSettingsRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `settings` | list of `settings.SettingItem` | yes |  |

Responses: `200` (data: `list of `settings.SystemSetting`); `400`.

#### `GET /admin/config/settings/{key}`

**Get a system setting (admin).**

Returns one system setting by key.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `key` | path | string | yes | Setting key |

Responses: `200` (data: `settings.SystemSetting`); `404`.

#### `DELETE /admin/config/settings/{key}`

**Delete a system setting (admin).**

Removes a system setting by key.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `key` | path | string | yes | Setting key |

Responses: `200`; `404`.

### Admin -- Configuration: fees

#### `GET /admin/config/fee-rules`

**List fee rules (admin).**

Returns all configured fee/markup rules (active and inactive), highest priority first.

Responses: `200` (data: `list of `fee.FeeRule`).

#### `POST /admin/config/fee-rules`

**Create a fee rule (admin).**

Creates a fee/markup rule. Takes effect on the next quote -- no deployment needed. Model is one of fx_markup, flat, percentage, tiered, combo.

Request body (`fee.UpsertFeeRuleRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `model` | string | yes | Example: `combo`. |
| `name` | string | yes |  |
| `active` | boolean | no |  |
| `flat_amount` | string | no | Example: `1.50`. |
| `flat_currency` | string | no | Example: `GHS`. |
| `markup_rate` | string | no | Example: `0.005`. |
| `percentage` | string | no | Example: `0.01`. |
| `priority` | integer | no | Example: `100`. |
| `receive_country` | string | no | Example: `CA`. |
| `receive_currency` | string | no | Example: `CAD`. |
| `send_country` | string | no | Example: `GH`. |
| `send_currency` | string | no | Example: `GHS`. |
| `tiers` | list of `fee.Tier` | no |  |
| `user_type` | string | no | Example: `individual`. |

Responses: `201` (data: `fee.FeeRule`); `400`.

#### `PUT /admin/config/fee-rules/{id}`

**Update a fee rule (admin).**

Replaces a fee rule's matchers, model, and parameters. Takes effect on the next quote.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Fee rule ID |

Request body (`fee.UpsertFeeRuleRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `model` | string | yes | Example: `combo`. |
| `name` | string | yes |  |
| `active` | boolean | no |  |
| `flat_amount` | string | no | Example: `1.50`. |
| `flat_currency` | string | no | Example: `GHS`. |
| `markup_rate` | string | no | Example: `0.005`. |
| `percentage` | string | no | Example: `0.01`. |
| `priority` | integer | no | Example: `100`. |
| `receive_country` | string | no | Example: `CA`. |
| `receive_currency` | string | no | Example: `CAD`. |
| `send_country` | string | no | Example: `GH`. |
| `send_currency` | string | no | Example: `GHS`. |
| `tiers` | list of `fee.Tier` | no |  |
| `user_type` | string | no | Example: `individual`. |

Responses: `200`; `404`.

#### `DELETE /admin/config/fee-rules/{id}`

**Delete a fee rule (admin).**

Permanently removes a fee rule.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Fee rule ID |

Responses: `200`; `404`.

#### `PUT /admin/config/fee-rules/{id}/toggle`

**Enable/disable a fee rule (admin).**

Activates or deactivates a fee rule without deleting it.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Fee rule ID |

Request body (`fee.ToggleRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `active` | boolean | no |  |

Responses: `200`; `404`.

### Admin -- Configuration: payout rails

#### `GET /admin/config/payout-rails`

**Payout rail mappings (admin).**

Lists the mappings from OUR recipient rails (a country and the payment code saved on beneficiaries) to the payout networks of providers that pay to their own networks (Blinx). The router offers such a provider a payout only when the recipient's rail is mapped and active, so with no mappings it pays out nothing. Filter with provider and country. All admin roles.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `provider` | query | string | no | Provider name |
| `country` | query | string | no | ISO 3166-1 alpha-2 country |

Responses: `200` (data: `list of `routing.PayoutRail`); `401`; `403`; `500`.

#### `PUT /admin/config/payout-rails`

**Map a recipient rail to a payout network (admin).**

Creates or changes the mapping for (provider, country, payment_code): one recipient rail points at exactly one network. network_id must be in the provider's live list for the country (GET /admin/partners/{name}/networks) or it is 422 UNKNOWN_NETWORK; the network's name and channel are taken from that list, never from the request. active false switches a mapping off (it is kept, and new transfers on that rail are no longer offered to the provider). Applies to the next quote; a transfer already created keeps the network it was sent with, except that an admin release of a held payout re-reads the mapping. One code that covers many banks cannot be mapped. reason is recorded. ADMIN, SUPER_ADMIN or FINANCE_ADMIN.

Request body (`routing.RailRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `country` | string | yes | Example: `KE`. |
| `payment_code` | string | yes | PaymentCode is OUR recipient payment code (as saved on beneficiaries). At most 60 characters. Example: `mpesa`. |
| `provider` | string | yes | At most 40 characters. Example: `blinx`. |
| `reason` | string | yes | 5 to 500 characters. Example: `M-PESA recipients in Kenya are paid on Blinx's M-PESA network`. |
| `active` | boolean | no | Active defaults to true. false switches the mapping off (it is kept). |
| `network_id` | string | no | NetworkID is one of the provider's networks for the country (GET /admin/partners/{name}/networks). Required unless active is false. At most 80 characters. Example: `net_cb9da1d0e8bd453e823fa38ac9a45b43`. |

Responses: `200` (data: `routing.PayoutRail`); `400`; `401`; `403`; `404` PARTNER_NOT_FOUND; `422` UNKNOWN_NETWORK, PROVIDER_HAS_NO_NETWORKS or UNSUPPORTED_CORRIDOR; `503` Provider unavailable.

### Admin -- Configuration: routing

#### `GET /admin/config/routing/policy`

**Routing policy (admin).**

Returns the routing settings: how a transfer's two legs combine (split_mode: when_needed, the default, keeps one provider end to end whenever one can serve both legs; never refuses rather than split; by_rules takes each leg's own first choice), and per provider its priority in the platform default order (higher first), its declared collect/payout countries, and any availability switch an admin has thrown. version is what PUT must send back. A deployment that never saved a policy returns version 0 and every default.

Responses: `200` (data: `routing.Policy`); `401`; `403`; `500`.

#### `PUT /admin/config/routing/policy`

**Replace the routing policy (admin).**

Replaces split_mode and each provider's priority and declared countries. Send the version you read: a save against an older version is refused with 409 POLICY_CONFLICT, so two admins cannot silently undo each other. Availability switches are NOT changed here (use PUT /admin/partners/{name}/availability), so saving the policy never undoes an outage switch. A provider not registered on this server is 422 UNKNOWN_PROVIDER. Applies to the next quote. ADMIN or SUPER_ADMIN.

Request body (`routing.PolicyRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `providers` | object | no |  |
| `split_mode` | string | no | One of `when_needed`, `never`, `by_rules`. Example: `when_needed`. |
| `version` | integer | no |  |

Responses: `200` (data: `routing.Policy`); `400`; `401`; `403`; `409` POLICY_CONFLICT; `422` UNKNOWN_PROVIDER; `500`.

#### `GET /admin/config/routing/rules`

**List routing rules (admin).**

Returns every routing rule, active and inactive, most recently changed first. Precedence when routing a transfer: a matching BLOCKED rule refuses it; otherwise the most specific live override (the global switch) applies, then the most specific live rule, then the platform default order from the policy. Specificity: countries outweigh currencies, which outweigh rails, channel and user type. A pinned rule or override uses its providers only and never falls back.

Responses: `200` (data: `list of `routing.Rule`); `401`; `403`; `500`.

#### `POST /admin/config/routing/rules`

**Create a routing rule (admin).**

Adds a routing rule; it applies to the next quote, while a quote already issued keeps the route it was priced on -- except that a BLOCK also refuses quotes already issued, at send (422 CORRIDOR_BLOCKED). kind "rule" is an ordinary rule (ADMIN or SUPER_ADMIN); kind "override" is the global switch, e.g. everything through one provider until a time (SUPER_ADMIN only, otherwise 403 OVERRIDE_REQUIRES_SUPER_ADMIN). leg chooses the collection, the payout or both. match narrows the transfers it covers (empty fields match anything). providers is the order of preference; pinned means those providers only. blocked refuses matching transfers and takes no providers. canary narrows the rule to listed users and a stable percentage of others. A provider not registered on this server is 422 UNKNOWN_PROVIDER; an active rule matching exactly the same transfers with the same priority as another is 409 RULE_CONFLICT.

Request body (`routing.RuleRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `kind` | string | yes | Kind: "override" is the global switch (SUPER_ADMIN only); "rule" is an ordinary rule. One of `override`, `rule`. Example: `rule`. |
| `leg` | string | yes | Leg the providers apply to. One of `collect`, `payout`, `both`. Example: `both`. |
| `name` | string | yes | 3 to 120 characters. Example: `Ghana via TransFi`. |
| `providers` | list of string | yes | Providers in order of preference. Required unless Blocked. Example: `[transfi]`. |
| `reason` | string | yes | Reason is recorded on the rule: why it exists, for whoever reads it next. 5 to 500 characters. Example: `TransFi is the only provider collecting GHS mobile money for us`. |
| `active` | boolean | no | Active defaults to true. |
| `blocked` | boolean | no | Blocked: refuse matching transfers outright. |
| `canary` | `routing.Canary` | no |  |
| `match` | `routing.Match` | no |  |
| `pinned` | boolean | no | Pinned: these providers only, never the platform default. |
| `priority` | integer | no |  |
| `valid_until` | string | no |  |

Responses: `201` (data: `routing.Rule`); `400`; `401`; `403` OVERRIDE_REQUIRES_SUPER_ADMIN; `409` RULE_CONFLICT; `422` UNKNOWN_PROVIDER; `500`.

#### `PUT /admin/config/routing/rules/{id}`

**Replace a routing rule (admin).**

Replaces a routing rule; it applies to the next quote. A transfer already quoted keeps the route it was priced on, unless the rule now BLOCKS it (refused at send with 422 CORRIDOR_BLOCKED) or its recipient is in another country than the quote was made for (that country's pinned rules then apply). Changing an override, or turning a rule into one, is SUPER_ADMIN only. Same validation as create.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Rule id |

Request body (`routing.RuleRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `kind` | string | yes | Kind: "override" is the global switch (SUPER_ADMIN only); "rule" is an ordinary rule. One of `override`, `rule`. Example: `rule`. |
| `leg` | string | yes | Leg the providers apply to. One of `collect`, `payout`, `both`. Example: `both`. |
| `name` | string | yes | 3 to 120 characters. Example: `Ghana via TransFi`. |
| `providers` | list of string | yes | Providers in order of preference. Required unless Blocked. Example: `[transfi]`. |
| `reason` | string | yes | Reason is recorded on the rule: why it exists, for whoever reads it next. 5 to 500 characters. Example: `TransFi is the only provider collecting GHS mobile money for us`. |
| `active` | boolean | no | Active defaults to true. |
| `blocked` | boolean | no | Blocked: refuse matching transfers outright. |
| `canary` | `routing.Canary` | no |  |
| `match` | `routing.Match` | no |  |
| `pinned` | boolean | no | Pinned: these providers only, never the platform default. |
| `priority` | integer | no |  |
| `valid_until` | string | no |  |

Responses: `200` (data: `routing.Rule`); `400`; `401`; `403`; `404` RULE_NOT_FOUND; `409` RULE_CONFLICT; `422` UNKNOWN_PROVIDER; `500`.

#### `DELETE /admin/config/routing/rules/{id}`

**Delete a routing rule (admin).**

Removes a routing rule; the next quote no longer sees it. To stop a rule but keep its record, save it with active false instead. Deleting an override is SUPER_ADMIN only.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Rule id |

Responses: `200`; `400`; `401`; `403`; `404` RULE_NOT_FOUND; `500`.

#### `POST /admin/config/routing/simulate`

**Explain where a transfer would go (admin).**

Runs the router on a described transfer, against a fresh read of the configuration, without creating anything. Returns the decision (the collect and payout providers, and whether that is a split) and every candidate considered for each leg in order, with where it came from (an override, a rule, or the default order) and why it was rejected (not_registered, capability_missing, customer_not_registered, rail_not_mapped, down, maintenance, unhealthy, country_not_declared, corridor_refused). Send payout_code (the recipient's payment code) to see whether a provider that pays to its own networks has that code mapped. When the transfer would be refused, refused is true and error holds the code a client would get (UNSUPPORTED_CORRIDOR, PROVIDER_UNAVAILABLE or CORRIDOR_BLOCKED). channel teller routes the payout only. All admin roles.

Request body (`routing.SimulateRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `receive_currency` | string | yes | Example: `NGN`. |
| `send_currency` | string | yes | Example: `GHS`. |
| `channel` | string | no | One of `user`, `teller`, `merchant`. Example: `user`. |
| `payout_code` | string | no | PayoutCode is the recipient's payment code, when known. Example: `mpesa`. |
| `payout_rail` | string | no | Example: `bank_transfer`. |
| `receive_country` | string | no | Example: `NG`. |
| `send_country` | string | no | Example: `GH`. |
| `send_rail` | string | no | Example: `local_wallet`. |
| `user_id` | string | no |  |
| `user_type` | string | no | One of `individual`, `business`. Example: `individual`. |

Responses: `200` (data: `routing.SimulateResult`); `400`; `401`; `403`; `503` Routing configuration unreadable.

### Admin -- Configuration: verification policy

#### `GET /admin/config/verification/policy`

**Verification policy (admin).**

Returns, per country and account type, whether a sender must be verified before sending (KYC for a person, KYB for a business) and which verification company does it. `default` applies to every country without a rule; out of the box it is `required` via `transfi` (TransFi's hosted KYC/KYB), which is the behaviour the platform always had. A rule for a country, or for a country and account_type (individual or corporate), overrides it -- the most specific rule wins. Where `requirement` is `not_required`, a sender who has not verified may still send, capped at `unverified_daily_usd` / `unverified_monthly_usd` (default: the tier-0 limits, $100 a day and $300 a month), and only through payment providers that serve unregistered customers; where none can carry the transfer the send is refused with 422 VERIFICATION_REQUIRED. `version` is what PUT must send back. A deployment that never saved a policy returns version 0 and the default.

Responses: `200` (data: `verification.Policy`); `401`; `403`; `500`.

#### `PUT /admin/config/verification/policy`

**Save the verification policy (admin).**

Replaces the whole verification policy (read it with GET, change it, send it back with the same `version`). Applies to the next send within about 15 seconds; a quote already issued is re-checked at send. `requirement` is `required` or `not_required`. `provider` must be `transfi` or a verification company registered on this server (GET /admin/config/verification/providers), else 422 UNKNOWN_PROVIDER. Caps for unverified senders may not exceed the tier-1 limits ($500 a day, $2,000 a month). One rule per country and account type. `reason` is required and stored with every version, which is kept forever. A stale `version` is 409 VERSION_CONFLICT: reload and re-apply. SUPER_ADMIN or COMPLIANCE_OFFICER. Get a legal view before making verification optional anywhere real customers send money.

Request body (`verification.PolicyRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `default` | `verification.Rule` | yes |  |
| `reason` | string | yes | Reason is required: this setting decides who may send money unverified. 5 to 500 characters. |
| `rules` | list of `verification.Rule` | no |  |
| `version` | integer | no | Version is the version read with GET; a stale one is 409. |

Responses: `200` (data: `verification.Policy`); `400`; `401`; `403`; `409`; `422`; `500`.

#### `GET /admin/config/verification/providers`

**Verification companies (admin).**

Lists the verification companies a policy may name: `transfi` (built in: TransFi's hosted KYC/KYB) and every vendor adapter registered on this server, each with what it verifies (`kyc` people, `kyb` businesses). A new verification company appears here once its adapter is deployed; choosing where it is used is then a policy change, not code.

Responses: `200` (data: `list of `verification.ProviderInfo`); `401`; `403`.

### Admin -- Dashboard and search

#### `GET /admin/dashboard`

**Admin dashboard.**

Platform metrics: user counts (by status + KYC tier), the KYC funnel, transaction volume/value by status, fee revenue (USDC), and registered partners. Filter the transaction window with ?period=24h|7d|30d|90d|all (default 30d).

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `period` | query | string | no | 24h \| 7d \| 30d \| 90d \| all (default 30d) |

Responses: `200` (data: `admin.AdminDashboard`).

#### `GET /admin/search`

**Global search (admin).**

Cross-entity search for the admin top-nav box. Matches users (email, phone, first/last name), transactions (exact reference then reference prefix), beneficiaries (name, nickname) and compliance cases (case id, transaction reference, user id). Query must be at least 2 characters; `limit` is per section (default 5, max 20). Sections run concurrently under a 3s budget each: a section that fails or times out returns an empty array AND is named in `sections_failed`, so an empty list there does not mean "no matches". `sections_omitted` names sections the caller's role may not see -- compliance cases are hidden from SUPPORT_AGENT and FINANCE_ADMIN. NOTE: beneficiary bank details are NOT searchable by design -- payout details are stored encrypted, so an account number cannot be matched.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `q` | query | string | yes | Search term (min 2 characters) |
| `limit` | query | integer | no | Max hits per section (default 5, max 20) |

Responses: `200` (data: `admin.SearchResponse`); `400`; `401`; `403`.

### Admin -- Identity verification reviews

#### `GET /admin/kyc/applications`

**List KYC applications for review (admin).**

Returns KYC/KYB applications, paginated, newest first. Defaults to status=manual_review, which is what this endpoint has always returned. Pass status to reach the others: pending is the important one, because a customer registered by a merchant or a teller who is stuck at in_progress holds a pending application that never becomes manual_review, so until now they appeared in no admin queue and there was no way to find the record at all. An unrecognised status falls back to manual_review rather than returning an empty page that would read as "nothing to review". Note that approve and reject act on an application id and only make sense for an application awaiting a decision; to clear a stuck customer use POST /admin/kyc/users/{user_id}/reset, which is keyed by user.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `status` | query | string | no | Application status One of `pending`, `manual_review`, `approved`, `rejected`. |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `kyc.AdminApplicationView`).

#### `POST /admin/kyc/users/{user_id}/reset`

**Reset a stuck KYC state (admin).**

Clears a verification that is wedged in a non-final state so the user can start again, and expires the pending application. This is the manual escape hatch: the user-facing flow already resumes an interrupted session and reconciles against the provider on its own, so reach for this only when the provider itself is stuck or reconciliation cannot resolve the state. Refuses with 422 KYC_ALREADY_APPROVED for a verified user -- resetting them would silently strip their tier entitlement; use the KYC tier controls instead. The reason is recorded in the audit log.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | User ID |

Request body (`admin.reasonRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `reason` | string | no |  |

Responses: `200`; `400`; `401`; `403`; `404`; `422`.

#### `POST /admin/kyc/{id}/approve`

**Approve a KYC application (admin).**

Approves an application and sets the user's KYC tier and status accordingly.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Application ID |

Responses: `200`; `404`.

#### `POST /admin/kyc/{id}/reject`

**Reject a KYC application (admin).**

Rejects an application and marks the user's KYC status as rejected. The reason is stored on the application with the reviewer's id (shown to administrators as decision_reason on GET /admin/kyc/applications) and never shown to the user.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Application ID |

Request body (`admin.reasonRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `reason` | string | no |  |

Responses: `200`; `404`.

### Admin -- Merchants

#### `GET /admin/merchants`

**List merchants (admin).**

Merchants in the referral network, newest first, with search/status/tier filters and pagination. `search` matches legal name, trading name, partner code or referral code. Merchants and commercial partners share one collection discriminated by `kind`, so this returns ONLY merchants -- a commercial partner will not appear here and its id will 404 on these routes; use /admin/channel-partners for those.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `search` | query | string | no | Match legal/trading name, code or referral code |
| `status` | query | string | no | pending \| approved \| active \| suspended \| terminated |
| `tier` | query | string | no | bronze \| silver \| gold \| platinum |
| `page` | query | integer | no | Page (default 1) |
| `limit` | query | integer | no | Page size (default 20, max 100) |

Responses: `200` (data: `list of `channelpartner.Partner`); `401`; `403`.

#### `POST /admin/merchants`

**Create a merchant (admin).**

Registers a merchant in the referral network. `code` and `referral_code` are generated when omitted, so a merchant is always attributable -- the referral code is what links a customer to them at registration. The merchant starts in `pending` status and earns NOTHING until it is moved to approved or active, so a mistyped commission rate cannot start paying out immediately. Set the commission arrangement here or later via PUT /admin/merchants/{id}/commission-rate.

Request body (`channelpartner.UpsertPartnerRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `country` | string | yes |  |
| `legal_name` | string | yes | 2 to 200 characters. |
| `address` | string | no | At most 300 characters. |
| `city` | string | no | At most 100 characters. |
| `code` | string | no | At most 40 characters. |
| `commission` | `commission.Config` | no |  |
| `contacts` | list of `channelpartner.Contact` | no |  |
| `referral_code` | string | no | At most 40 characters. |
| `risk_level` | string | no | One of `LOW`, `MEDIUM`, `HIGH`, `VERY_HIGH`. |
| `scores` | `channelpartner.Scores` | no |  |
| `tier` | string | no | One of `bronze`, `silver`, `gold`, `platinum`. |
| `trading_name` | string | no | At most 200 characters. |

Responses: `201` (data: `channelpartner.Partner`); `400`; `403`; `409` Code or referral code already used.

#### `GET /admin/merchants/applications`

**Merchant applications (admin).**

The onboarding pipeline for the merchant track, newest first. Filter by `stage` (submitted, background_check, interview, documents, approved, rejected, onboarded), by coarse `status`, or search legal/trading name and contact. Stage movement is guarded -- an application cannot skip straight to approved, and rejected/onboarded are terminal.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `stage` | query | string | no | Pipeline stage |
| `status` | query | string | no | pending \| in_progress \| approved \| rejected |
| `search` | query | string | no | Match legal/trading name or contact |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `channelpartner.Application`); `401`.

#### `POST /admin/merchants/applications`

**Open a merchant application (admin).**

Starts an application at the `submitted` stage with every background check pending. Creating an application does NOT create a merchant -- that happens at onboarding, so an approval can still be reviewed before credentials and a live commission arrangement exist.

Request body (`channelpartner.CreateApplicationRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `contact` | `channelpartner.Contact` | yes |  |
| `country` | string | yes |  |
| `legal_name` | string | yes | 2 to 200 characters. |
| `business_type` | string | no | At most 100 characters. |
| `city` | string | no | At most 100 characters. |
| `trading_name` | string | no | At most 200 characters. |

Responses: `201` (data: `channelpartner.Application`); `400`; `403`.

#### `GET /admin/merchants/applications/stats`

**Application pipeline counts (admin).**

Counts of merchant applications broken down by stage and by status, for the pipeline stat cards. A stage with no applications is simply absent from the map rather than reported as zero, so read it defensively.

Responses: `200` (data: `channelpartner.ApplicationStats`); `401`.

#### `GET /admin/merchants/applications/{id}`

**Application detail (admin).**

One application with its full onboarding record: background-check findings, interview checklist and notes, requested documents, and the stage history showing who moved it and when.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Application id |

Responses: `200` (data: `channelpartner.Application`); `400`; `404`.

#### `POST /admin/merchants/applications/{id}/approve`

**Approve an application (admin).**

Marks the application approved, optionally recording the tier and commission arrangement the resulting partner should start on. This does NOT create the merchant or issue credentials -- call /onboard for that. Separating the two means an approval can be reviewed before anything goes live and before any commission can accrue.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Application id |

Request body (`channelpartner.ApproveRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `commission` | `commission.Config` | no |  |
| `note` | string | no | At most 1000 characters. |
| `tier` | string | no | One of `bronze`, `silver`, `gold`, `platinum`. |

Responses: `200` (data: `channelpartner.Application`); `400`; `404`; `422` Illegal stage transition.

#### `PUT /admin/merchants/applications/{id}/background-check`

**Record background-check findings (admin).**

Saves due-diligence results and moves the application to `background_check`. Send only the checks you are recording -- omitted fields keep their existing result, so this can be filled in over several passes. IMPORTANT: every field here is a MANUALLY RECORDED admin finding. PEP, sanctions and adverse-media are NOT automated screening -- we have no screening vendor connected, so these record what a reviewer checked, not what a system verified.

Request body (`channelpartner.BackgroundCheckRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `adverse_media` | `channelpartner.CheckItemRequest` | no |  |
| `business_check` | `channelpartner.CheckItemRequest` | no |  |
| `id_check` | `channelpartner.CheckItemRequest` | no |  |
| `location_check` | `channelpartner.CheckItemRequest` | no |  |
| `pep` | `channelpartner.CheckItemRequest` | no |  |
| `sanctions` | `channelpartner.CheckItemRequest` | no |  |

Responses: `200` (data: `channelpartner.Application`); `400`; `404`; `422` Illegal stage transition.

#### `GET /admin/merchants/applications/{id}/documents`

**List an application's documents (admin).**

The files a merchant applicant uploaded during self-registration, newest first, each with a short-lived (15 minute) presigned download link. Without this the uploads on a self-registered application cannot be reviewed at all - the partner-side document list is keyed on the partner id, which does not exist until the application is onboarded. At onboarding these same documents are re-stamped onto the new partner record, so nothing is lost or duplicated.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Application ID |

Responses: `200` (data: `list of `channelpartner.Document`); `401`; `403`; `404`.

#### `POST /admin/merchants/applications/{id}/documents/request`

**Request documents from an applicant (admin).**

Records the documents asked for and moves the application to the `documents` stage, emailing the applicant. Requests are APPENDED to any earlier ones, so asking for more paperwork never erases what was already requested or received.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Application id |

Request body (`channelpartner.RequestDocumentsRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `documents` | list of string | yes |  |
| `note` | string | no | At most 1000 characters. |

Responses: `200` (data: `channelpartner.Application`); `400`; `404`; `422`.

#### `PUT /admin/merchants/applications/{id}/interview`

**Save the interview checklist (admin).**

Records the interview and training checklist plus free-text notes, and moves the application to the `interview` stage. `conducted_at` defaults to now. The checklist is REPLACED by what you send, so submit the full list rather than a delta.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Application id |

Request body (`channelpartner.InterviewRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `checklist` | list of `channelpartner.ChecklistItem` | no |  |
| `conducted_at` | string | no |  |
| `interviewer` | string | no | At most 120 characters. |
| `notes` | string | no | At most 5000 characters. |

Responses: `200` (data: `channelpartner.Application`); `400`; `404`; `422`.

#### `POST /admin/merchants/applications/{id}/interview/schedule`

**Schedule the applicant interview (admin).**

Books the interview and moves the application to the `interview` stage, emailing the applicant's contact. `scheduled_at` must be in the future. Delivery of the notification is best-effort and does not affect the booking.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Application id |

Request body (`channelpartner.ScheduleInterviewRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `scheduled_at` | string | yes |  |
| `interviewer` | string | no | At most 120 characters. |

Responses: `200` (data: `channelpartner.Application`); `400`; `404`; `422`.

#### `POST /admin/merchants/applications/{id}/onboard`

**Onboard an approved applicant (admin).**

Turns an approved application into a live partner. Creates the channel-partner record with a generated partner code and REFERRAL CODE, provisions a merchant-context manager login, emails a welcome message with both, and schedules a first check-in (default 30 days). Only an `approved` application can be onboarded, and only once -- 422 otherwise. The response carries a ONE-TIME password in `manager_login.temp_password` (also at top-level `temp_password` for older clients) that is never retrievable again; share it securely. The manager's email and phone (`manager_email`/`manager_phone`, defaulting to the application contact) are checked BEFORE anything is written: one already used by any Syka account is 409 MANAGER_LOGIN_CONFLICT with `details.field` naming which, an invalid phone is 400 INVALID_PHONE, and a missing email is 400 MANAGER_EMAIL_REQUIRED -- in each case nothing is created; onboard again with a different value. If the login still cannot be created after the partner exists (a race or an outage), the partner stays live and `manager_login` says `created: false` with `reason_code`, `reason` and `next_step` (POST /admin/merchants/{id}/staff with manager: true). Always read `manager_login.created` -- never assume a password was issued.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Application id |

Request body (`channelpartner.OnboardRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `check_in_days` | integer | no | CheckInDays schedules the first relationship call. Defaults to 30. |
| `commission` | `commission.Config` | no |  |
| `country_code` | string | no |  |
| `manager_email` | string | no |  |
| `manager_first_name` | string | no | ManagerFirstName/LastName/Email/Phone identify the person who receives the manager login. Defaults to the application's primary contact. At most 50 characters. |
| `manager_last_name` | string | no | At most 50 characters. |
| `manager_phone` | string | no |  |
| `tier` | string | no | Tier and Commission override the terms recorded at approval. Both are OPTIONAL: left out, the application's approved_tier / approved_commission are used, which is the normal path. They exist so a last-minute correction does not require re-approving. One of `bronze`, `silver`, `gold`, `platinum`. |

Responses: `201` (data: `channelpartner.OnboardResponse`); `400`; `403`; `404`; `409` MANAGER_LOGIN_CONFLICT -- the manager email/phone already has a Syka account; nothing was created; `422` Not approved, or already onboarded; `500`.

#### `POST /admin/merchants/applications/{id}/reject`

**Reject an application (admin).**

Declines an application with a required reason and notifies the applicant. Rejection is TERMINAL -- a rejected application cannot be reopened or approved later; start a new application instead.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Application id |

Request body (`channelpartner.RejectRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `reason` | string | yes | 5 to 500 characters. |

Responses: `200` (data: `channelpartner.Application`); `400`; `404`; `422`.

#### `POST /admin/merchants/applications/{id}/toolkit`

**Send the partner toolkit (admin).**

Emails the onboarding toolkit to the applicant and stamps `toolkit_sent_at`. Deliberately does NOT move the pipeline stage -- the toolkit can legitimately be sent at several points, so sending it is recorded on the history without disturbing where the application sits.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Application id |

Responses: `200` (data: `channelpartner.Application`); `404`.

#### `GET /admin/merchants/{id}`

**Merchant detail (admin).**

Full merchant profile: identity, contacts, status and its audit trail, tier, risk level, commission arrangement, admin-maintained scores, training record and scheduled check-ins. Returns 404 for a commercial partner id -- use /admin/channel-partners/{id} for those.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Merchant id |

Responses: `200` (data: `channelpartner.Partner`); `400`; `404`.

#### `GET /admin/merchants/{id}/branches`

**List a merchant's branches (admin).**

Every branch belonging to one merchant, including closed ones. Branches are the merchant's own physical locations; a branch id is stamped onto every customer registered and every payment taken there, and the merchant app's branch reports are built from those snapshots. A merchant with no branches still works - its customers and payments are simply recorded without one and appear as "unattributed" in branch reports.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Merchant ID |

Responses: `200` (data: `list of `channelpartner.Branch`); `401`; `403`; `404`; `500`.

#### `POST /admin/merchants/{id}/branches`

**Add a branch to a merchant (admin).**

Creates a branch for one merchant. The code is the merchant's own label for the location and must be unique WITHIN that merchant - two different merchants may both have a branch called HQ. Branches are created here rather than by the merchant because a branch id is snapshotted onto every customer and payment, and letting a merchant invent branches freely would make their own reporting history unstable. Assign staff to a branch when provisioning their account.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Merchant ID |

Request body (`channelpartner.CreateBranchRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `code` | string | yes | 1 to 20 characters. |
| `name` | string | yes | 1 to 120 characters. |
| `address` | string | no | At most 300 characters. |
| `city` | string | no | At most 100 characters. |
| `phone` | string | no | At most 30 characters. |

Responses: `201` (data: `channelpartner.Branch`); `400`; `401`; `403`; `404`; `409`; `500`.

#### `PUT /admin/merchants/{id}/branches/{branch_id}`

**Edit a merchant's branch (admin).**

Updates a branch's name, city, address, phone or open/closed state. Only fields present in the body are written. The code cannot be changed: it is the branch's stable identifier within the merchant and every export the merchant has already filed refers to it. Setting active=false closes the branch - it stops appearing in the merchant's pickers, but customers and payments already attributed to it keep that attribution, so historical branch reports do not change. A branch id belonging to a different merchant returns 404.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Merchant ID |
| `branch_id` | path | string | yes | Branch ID |

Request body (`channelpartner.UpdateBranchRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `active` | boolean | no | Active false closes a branch: it stops appearing in the merchant's pickers, but every customer and payment already attributed to it keeps that attribution, so historical branch reports do not change. |
| `address` | string | no | At most 300 characters. |
| `city` | string | no | At most 100 characters. |
| `name` | string | no | 1 to 120 characters. |
| `phone` | string | no | At most 30 characters. |

Responses: `200` (data: `channelpartner.Branch`); `400`; `401`; `403`; `404`; `500`.

#### `POST /admin/merchants/{id}/checkin`

**Schedule a merchant check-in call (admin).**

Records a scheduled relationship call against the merchant. `scheduled_at` must be in the future. NOTE: this RECORDS the commitment for a relationship manager to work from -- nothing fires on the due date, because there is no scheduler for partner check-ins. Do not build a reminder UX expecting a notification.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Merchant id |

Request body (`channelpartner.CheckInRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `scheduled_at` | string | yes |  |
| `note` | string | no | At most 1000 characters. |

Responses: `201` (data: `channelpartner.CheckIn`); `400`; `404`.

#### `GET /admin/merchants/{id}/clients`

**Customers referred by a merchant (admin).**

The customers attributed to this merchant, newest first. Attribution is set by the merchant's referral code at registration or by an admin via PUT /admin/users/{user_id}/channel-partner. Merchant staff accounts are excluded -- an employee is not a referred customer.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Merchant id |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `channelpartner.ReferredCustomer`); `404`.

#### `GET /admin/merchants/{id}/commission`

**Merchant commission earnings and payouts (admin).**

What this merchant has earned, been paid and is still owed, plus their payout history. Commission is a share of OUR platform fee on completed attributed transactions -- never a share of the transfer amount, and never the provider's fee. `outstanding` is accrued-but-unsettled commission and matches the commission-payable balance in the ledger. Reversed transactions are excluded: their accrual is marked reversed and drops out of every figure. Amounts are decimal strings in the settlement currency.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Merchant id |
| `limit` | query | integer | no | Payout history rows (default 20, max 100) |

Responses: `200` (data: `commission.Earnings`); `404`; `503` Commission service not wired.

#### `PUT /admin/merchants/{id}/commission-rate`

**Adjust a merchant's commission rate (admin).**

Sets the commission arrangement. `percentage` takes a flat `rate` as a decimal FRACTION of our platform fee ("0.20" = 20% of the fee, not 20% of the transfer). `tiered` takes brackets matched on the partner's lifetime referred volume, where an omitted or "0" max_volume is the open-ended top bracket. The rate is capped at 1 (100% of our fee). IMPORTANT: this is FORWARD-LOOKING ONLY -- every accrual snapshots the rate in force when it was earned, so changing the rate never rewrites past commission or an already-issued statement.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Merchant id |

Request body (`channelpartner.UpdateCommissionRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `model` | string | yes | One of `percentage`, `tiered`. |
| `rate` | string | no |  |
| `tiers` | list of `commission.Tier` | no |  |

Responses: `200` (data: `channelpartner.Partner`); `400` Unusable commission arrangement; `404`.

#### `POST /admin/merchants/{id}/commission/pay`

**Pay a merchant's outstanding commission (admin).**

Batches every outstanding accrual for this merchant into a payout record and marks it paid, discharging the commission-payable liability in the ledger. Accruals are CLAIMED ATOMICALLY, so two admins clicking at once cannot pay the same commission twice -- the second gets 422 NOTHING_TO_PAY. This records that the money was sent; it does NOT move money, because commission is settled out of band by finance. Pass `payment_reference` to record the bank/transfer reference alongside it.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Merchant id |

Request body (`channelpartner.PayCommissionRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `note` | string | no | At most 1000 characters. |
| `payment_reference` | string | no | At most 200 characters. |

Responses: `201` (data: `commission.Payout`); `403`; `404`; `422` Nothing outstanding to pay; `503`.

#### `POST /admin/merchants/{id}/message`

**Message a merchant (admin).**

Sends a message to the merchant's primary contact (falling back to the first contact with an address for the channel). Defaults to email; `sms` requires a contact phone. Delivery is BEST-EFFORT and dispatched in the background -- a 200 means queued, not delivered. Returns 422 NO_CONTACT when the merchant has no address on record for the channel, and 503 when no delivery provider is configured on this deployment.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Merchant id |

Request body (`channelpartner.MessageRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `body` | string | yes | 2 to 5000 characters. |
| `subject` | string | yes | 2 to 200 characters. |
| `channel` | string | no | Channel defaults to email. SMS requires a contact phone. One of `email`, `sms`. |

Responses: `200`; `400`; `404`; `422` No contact on record; `503` Messaging not configured.

#### `GET /admin/merchants/{id}/performance`

**Merchant performance (admin).**

Computed activity for a merchant: total and newly-referred customers, customers active in the last 30 days, a retention rate, and a monthly acquisition/volume/fee trend. `scores` are the ADMIN-MAINTAINED judgement ratings from the merchant record, not computed -- everything else is derived from completed transactions attributed to this merchant. Volume and fees are in the settlement currency.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Merchant id |
| `months` | query | integer | no | Months of trend (default 12, max 36) |

Responses: `200` (data: `channelpartner.Performance`); `404`.

#### `POST /admin/merchants/{id}/report`

**Merchant / commission statement (admin).**

Generates a branded PDF statement for a merchant covering their profile, commission position and recent payouts. Returns a FILE download (Content-Disposition attachment), not the JSON envelope, so do not parse it as JSON. NOTE: the PDF uses Latin-1 core fonts, so characters outside that range in a legal name render as "?".

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Merchant id |

Responses: `200`; `404`; `500`.

#### `POST /admin/merchants/{id}/staff`

**Provision a merchant staff login (admin).**

Creates an additional login for one of a merchant's people and returns a temporary password that is shown ONCE. Set manager=true for MERCHANT_MANAGER, which additionally allows deciding payment approvals, blocking customers, setting their limits and comparing branches; otherwise the account is MERCHANT_STAFF. Assigning branch_id is what makes a branch more than a label: it is copied onto every customer that person registers and every payment they take, and the merchant's branch reports are built from those snapshots. A branch id belonging to a different merchant returns 404. Onboarding creates only the first manager, before any branch exists - everyone after that is created here.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Merchant ID |

Request body (`channelpartner.CreateStaffRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `country_code` | string | yes |  |
| `email` | string | yes |  |
| `first_name` | string | yes | 1 to 100 characters. |
| `last_name` | string | yes | 1 to 100 characters. |
| `phone` | string | yes |  |
| `branch_id` | string | no | BranchID is what makes a branch more than a label: it is copied onto every customer this person registers and every payment they take, which is what the branch reports are built from. Optional -- a merchant with no branches is legitimate, and their rows simply report as unattributed. |
| `manager` | boolean | no | Manager grants MERCHANT_MANAGER instead of MERCHANT_STAFF: the difference is deciding payment approvals, blocking customers, setting their limits and comparing branches. |

Responses: `201` (data: `channelpartner.StaffCreatedResponse`); `400`; `401`; `403`; `404`; `409`; `503`.

#### `PUT /admin/merchants/{id}/status`

**Approve, suspend or terminate a merchant (admin).**

Moves a merchant through its lifecycle, recording who changed it and why on an immutable status history. Legal moves: pending->approved/terminated, approved->active/suspended/terminated, active->suspended/terminated, suspended->active/terminated. Anything else is 422 INVALID_STATE_TRANSITION; terminated is final. IMPORTANT: a merchant only EARNS commission while approved or active -- suspending stops accrual on the next transaction immediately, though commission already earned is untouched and still payable. Terminating also deactivates the record.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Merchant id |

Request body (`channelpartner.UpdateStatusRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `reason` | string | yes | 5 to 500 characters. |
| `status` | string | yes | One of `approved`, `active`, `suspended`, `terminated`. |

Responses: `200` (data: `channelpartner.Partner`); `400`; `403`; `404`; `422` Illegal status transition.

#### `PUT /admin/merchants/{id}/tier`

**Upgrade or downgrade a merchant tier (admin).**

Moves a merchant between bronze, silver, gold and platinum. Tier is a commercial label used for reporting and banding; it does NOT itself change what the merchant earns -- commission comes from the arrangement set on /commission-rate. Change both if the tier is meant to carry a different rate.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Merchant id |

Request body (`channelpartner.UpdateTierRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `tier` | string | yes | One of `bronze`, `silver`, `gold`, `platinum`. |
| `reason` | string | no | At most 500 characters. |

Responses: `200` (data: `channelpartner.Partner`); `400`; `404`.

#### `GET /admin/merchants/{id}/training`

**Merchant training record (admin).**

Training modules, certifications and any expiry alerts for a merchant. This is REFERENCE DATA maintained by admins -- nothing here is delivered or assessed by the platform, and no module is automatically marked complete. `alerts` lists certifications and modules that have expired or expire within 30 days.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Merchant id |

Responses: `200`; `404`.

#### `GET /admin/merchants/{id}/transactions`

**Transactions attributed to a merchant (admin).**

Transactions whose sender was attributed to this merchant WHEN THE TRANSFER WAS CREATED. Attribution is snapshotted onto each transaction, not looked up live, so reassigning a customer never changes which merchant a past transfer counted for. Equivalent to GET /admin/transactions?channel_partner_id=. Optional status filter.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Merchant id |
| `status` | query | string | no | Filter by transaction status |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200`; `404`; `503` Transaction reader not wired.

### Admin -- Notifications and alerts

#### `POST /admin/broadcast`

**Send a broadcast (admin).**

Sends an in-app + out-of-band notification to all users matching an optional audience filter (account_type / kyc_status / country / min_tier). Records the broadcast.

Request body (`admin.broadcastRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `body` | string | yes |  |
| `title` | string | yes |  |
| `account_type` | string | no |  |
| `country` | string | no |  |
| `kyc_status` | string | no |  |
| `min_tier` | integer | no |  |

Responses: `200`; `400`.

#### `GET /admin/notification-preferences`

**Get admin alert preferences.**

Returns the SIGNED-IN admin's own event-alert settings: `channels` (the shared in-app/email/SMS/push toggles), `alerts` (per-alert-type in-app/email settings, defaults merged under any saved values so the object is always fully populated), and `catalogue` (every alert type with its label, description, whether it takes a threshold, and its default) so the UI renders toggles from the API instead of hardcoding them. These are per-admin and self-scoped -- there is no endpoint to read another admin's preferences. IMPORTANT: only `partner_down` is sent today -- when a payment provider's circuit breaker opens: once per outage for each provider and leg (again only after the provider has answered, or after 24 hours). The other alert types have no sender yet, so changing them has no delivery effect.

Responses: `200` (data: `notification.AdminPreferencesResponse`); `401`; `403`; `500`.

#### `PUT /admin/notification-preferences`

**Update admin alert preferences.**

Patches the signed-in admin's own alert settings. PARTIAL by design -- send only what changed. Omitted channels and omitted alert types are left untouched, and within an alert type an omitted field is untouched, so two admins editing different alerts cannot clobber each other and an older client cannot wipe an alert type it does not know about. `threshold_usd` is a decimal STRING and is only accepted on alert types whose catalogue entry has `supports_threshold: true`. An unknown alert code is a 400 rather than a silently ignored setting. Returns the full merged preferences.

Request body (`notification.UpdateAdminPreferencesRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `alerts` | object | no |  |
| `email` | boolean | no |  |
| `in_app` | boolean | no |  |
| `push` | boolean | no |  |
| `sms` | boolean | no |  |

Responses: `200` (data: `notification.AdminPreferencesResponse`); `400`; `401`; `403`; `500`.

#### `GET /admin/notification-templates`

**List notification templates (admin).**

Returns admin-managed notification templates (email/sms/in-app).

Responses: `200` (data: `list of `admin.templateDoc`).

#### `POST /admin/notification-templates`

**Create a notification template (admin).**

Creates an admin-managed notification template.

Request body (`admin.templateRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `body` | string | yes |  |
| `channel` | string | yes | One of `email`, `sms`, `in_app`. |
| `name` | string | yes |  |
| `subject` | string | no |  |

Responses: `201` (data: `admin.templateDoc`); `400`.

#### `PUT /admin/notification-templates/{id}`

**Update a notification template (admin).**

Replaces a notification template.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Template id |

Request body (`admin.templateRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `body` | string | yes |  |
| `channel` | string | yes | One of `email`, `sms`, `in_app`. |
| `name` | string | yes |  |
| `subject` | string | no |  |

Responses: `200`; `404`.

#### `DELETE /admin/notification-templates/{id}`

**Delete a notification template (admin).**

Removes a notification template.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Template id |

Responses: `200`; `404`.

### Admin -- Offices

#### `GET /admin/offices`

**List offices (admin).**

Returns all physical offices.

Responses: `200` (data: `list of `office.Office`).

#### `POST /admin/offices`

**Create an office (admin).**

Creates a physical office (unique code).

Request body (`office.OfficeRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `code` | string | yes |  |
| `country` | string | yes |  |
| `name` | string | yes |  |
| `active` | boolean | no |  |
| `address` | string | no |  |
| `city` | string | no |  |

Responses: `201` (data: `office.Office`); `400`; `409`.

#### `PUT /admin/offices/{id}`

**Update an office (admin).**

Replaces an office's details.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Office id |

Request body (`office.OfficeRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `code` | string | yes |  |
| `country` | string | yes |  |
| `name` | string | yes |  |
| `active` | boolean | no |  |
| `address` | string | no |  |
| `city` | string | no |  |

Responses: `200`; `404`.

#### `DELETE /admin/offices/{id}`

**Delete an office (admin).**

Removes an office.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Office id |

Responses: `200`; `404`.

#### `POST /admin/offices/{id}/assign-teller`

**Assign a teller to an office (admin).**

Assigns a teller account to this office (sets office_id on the teller).

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Office id |

Request body (`office.AssignTellerRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `teller_user_id` | string | yes |  |

Responses: `200`; `404`; `422` Target is not a teller.

#### `GET /admin/offices/{id}/tellers`

**List the tellers assigned to an office.**

Returns the staff assigned to one office - tellers and supervisors, with their role and account status. Nothing else ever answered "who works at this branch": assignment was writable through POST /admin/offices/{id}/assign-teller but not readable back, so there was no way to confirm it had worked or to see a branch roster. Identity and status only, deliberately - this is a staffing view, not a user record, so it carries no KYC, address or verification data. Capped at 200; an office with more staff than that needs a paged endpoint, which nothing has asked for.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Office ID |

Responses: `200` (data: `list of `office.TellerListItem`); `401`; `403`; `404` No such office.

### Admin -- Payment providers

#### `GET /admin/partners`

**List financial partners (admin).**

Returns the registered financial partners, in name order, with the corridors each declares and a `routing` block: `capabilities` (what the adapter can do -- quote, collect, payout, order_status, ...), `can_collect` / `can_payout` (whether the router may give it each leg at all), `priority` (its place in the platform default, higher first), `availability` (the admins' switch as it applies now: auto, down, maintenance or up -- an override whose end time has passed reads auto), the declared coverage, and `breaker` per leg (closed, or open while new transfers are routed away from it). `routing` is absent when the routing configuration could not be read; the list itself still returns. Since 2026-10-31 each row also has `environment` (sandbox or production: the provider environment the adapter calls) and `float` {currency, available} -- the provider's live available USDC balance, read best-effort with a 4-second limit (`float.error` says "timeout" or "balance unavailable" instead; absent for a provider with no balance read).

Responses: `200` (data: `list of `admin.PartnerInfo`); `401`; `403`.

#### `GET /admin/partners/health`

**Partner health (admin).**

Pings every registered partner with a lightweight read and reports up/degraded/down with latency. Use for the partner monitoring dashboard.

Responses: `200` (data: `list of `admin.PartnerHealth`).

#### `PUT /admin/partners/{name}/availability`

**Take a provider in or out of service (admin).**

The kill switch. state down or maintenance takes the provider out of service for NEW transfers (quotes route elsewhere, or get 503 PROVIDER_UNAVAILABLE when nothing else qualifies); up keeps it in service whatever its health shows; auto (the default) follows health. until, when set, ends the switch automatically. Transfers already created at the provider are not moved: their status reads, reconciliation and payout resolution continue there, because moving a transfer after an order may exist is how a recipient gets paid twice. ADMIN or SUPER_ADMIN; recorded with your reason.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `name` | path | string | yes | Provider name (e.g. transfi) |

Request body (`routing.AvailabilityRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `reason` | string | yes | 5 to 500 characters. Example: `Provider incident INC-42`. |
| `state` | string | yes | State: auto (follow health), down, maintenance, or up (keep in service whatever health says). One of `auto`, `down`, `maintenance`, `up`. Example: `down`. |
| `until` | string | no | Until, when set, ends the override automatically. |

Responses: `200` (data: `routing.Policy`); `400`; `401`; `403`; `404` PARTNER_NOT_FOUND; `409` POLICY_CONFLICT; `500`.

#### `GET /admin/partners/{name}/balance`

**A provider's float (admin).**

Returns the balance a provider's payouts draw on, per currency (for TransFi: the MCA prefunding balance -- available prefunding, collections, payouts, unsettled). Optionally filter with ?currency=USDC. A provider whose adapter does not report balances answers 422 CAPABILITY_UNSUPPORTED; an unregistered name is 404 PARTNER_NOT_FOUND. The read is bounded at 15 seconds.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `name` | path | string | yes | Provider name (e.g. transfi) |
| `currency` | query | string | no | ISO/crypto currency filter, e.g. USDC |

Responses: `200` (data: `list of `financial.Balance`); `401`; `403`; `404` Provider not registered; `422` Provider does not report balances; `503` Provider error.

#### `GET /admin/partners/{name}/networks`

**A provider's payout networks in a country (admin).**

Lists, live from the provider, the banks and mobile-money operators it pays out to in a country (for Blinx: GET /network/{country}?side=send), so an administrator can map our payment codes to them (PUT /admin/config/payout-rails). Each network shows mapped_codes: our payment codes already pointing at it. With payment_code, networks whose name resembles it are marked suggested and listed first -- a hint for a person, never applied automatically. 422 PROVIDER_HAS_NO_NETWORKS for a provider that takes our payment codes directly (TransFi); 422 UNSUPPORTED_CORRIDOR for a country the provider does not serve; 404 PARTNER_NOT_FOUND. All admin roles.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `name` | path | string | yes | Provider name (e.g. blinx) |
| `country` | query | string | yes | ISO 3166-1 alpha-2 country |
| `payment_code` | query | string | no | Our payment code to suggest networks for |

Responses: `200` (data: `routing.NetworksResponse`); `400`; `401`; `403`; `404` PARTNER_NOT_FOUND; `422` PROVIDER_HAS_NO_NETWORKS or UNSUPPORTED_CORRIDOR; `503` Provider unavailable.

#### `POST /admin/partners/{name}/test`

**Test partner connectivity (admin).**

Runs a live connectivity test against a single registered partner by name.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `name` | path | string | yes | Partner name (e.g. transfi) |

Responses: `200` (data: `admin.PartnerHealth`); `404` Partner not registered.

### Admin -- Reports

#### `GET /admin/reports`

**List report jobs (admin).**

Returns previously requested async report jobs (without the file payload), newest first.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `report.Job`).

#### `POST /admin/reports/generate`

**Queue an async report (admin).**

Queues a report for asynchronous generation by the worker (use for large exports). Returns the job; poll GET /admin/reports/{id} and download via GET /admin/reports/{id}/download when ready.

Request body (`report.GenerateRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `type` | string | yes | Example: `transactions`. |
| `format` | string | no | Format is csv (default), xlsx or pdf. One of `csv`, `xlsx`, `pdf`. Example: `xlsx`. |
| `from` | string | no |  |
| `status` | string | no |  |
| `to` | string | no |  |

Responses: `202` (data: `report.Job`); `400`; `422` Async generation unavailable.

#### `GET /admin/reports/kyc`

**Download a report (admin).**

Generates and streams a report synchronously as CSV (default), XLSX (?format=xlsx) or PDF (?format=pdf). Filter with ?from=&to= (RFC3339 or YYYY-MM-DD) and ?status=. Report kinds: transactions, users, revenue, kyc, partner-settlement. PDF is for printing and sign-off, not bulk data: a report over 5,000 rows returns 422 REPORT_TOO_LARGE_FOR_PDF and should be requested as XLSX instead. PDF also uses Latin-1 core fonts, so characters outside that range render as "?".

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `format` | query | string | no | csv \| xlsx \| pdf (default csv) |
| `from` | query | string | no | Start date |
| `to` | query | string | no | End date |
| `status` | query | string | no | Status filter |

Responses: `200`; `422` Too many rows for PDF.

#### `GET /admin/reports/partner-settlement`

**Download a report (admin).**

Generates and streams a report synchronously as CSV (default), XLSX (?format=xlsx) or PDF (?format=pdf). Filter with ?from=&to= (RFC3339 or YYYY-MM-DD) and ?status=. Report kinds: transactions, users, revenue, kyc, partner-settlement. PDF is for printing and sign-off, not bulk data: a report over 5,000 rows returns 422 REPORT_TOO_LARGE_FOR_PDF and should be requested as XLSX instead. PDF also uses Latin-1 core fonts, so characters outside that range render as "?".

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `format` | query | string | no | csv \| xlsx \| pdf (default csv) |
| `from` | query | string | no | Start date |
| `to` | query | string | no | End date |
| `status` | query | string | no | Status filter |

Responses: `200`; `422` Too many rows for PDF.

#### `GET /admin/reports/revenue`

**Download a report (admin).**

Generates and streams a report synchronously as CSV (default), XLSX (?format=xlsx) or PDF (?format=pdf). Filter with ?from=&to= (RFC3339 or YYYY-MM-DD) and ?status=. Report kinds: transactions, users, revenue, kyc, partner-settlement. PDF is for printing and sign-off, not bulk data: a report over 5,000 rows returns 422 REPORT_TOO_LARGE_FOR_PDF and should be requested as XLSX instead. PDF also uses Latin-1 core fonts, so characters outside that range render as "?".

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `format` | query | string | no | csv \| xlsx \| pdf (default csv) |
| `from` | query | string | no | Start date |
| `to` | query | string | no | End date |
| `status` | query | string | no | Status filter |

Responses: `200`; `422` Too many rows for PDF.

#### `GET /admin/reports/transactions`

**Download a report (admin).**

Generates and streams a report synchronously as CSV (default), XLSX (?format=xlsx) or PDF (?format=pdf). Filter with ?from=&to= (RFC3339 or YYYY-MM-DD) and ?status=. Report kinds: transactions, users, revenue, kyc, partner-settlement. PDF is for printing and sign-off, not bulk data: a report over 5,000 rows returns 422 REPORT_TOO_LARGE_FOR_PDF and should be requested as XLSX instead. PDF also uses Latin-1 core fonts, so characters outside that range render as "?".

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `format` | query | string | no | csv \| xlsx \| pdf (default csv) |
| `from` | query | string | no | Start date |
| `to` | query | string | no | End date |
| `status` | query | string | no | Status filter |

Responses: `200`; `422` Too many rows for PDF.

#### `GET /admin/reports/users`

**Download a report (admin).**

Generates and streams a report synchronously as CSV (default), XLSX (?format=xlsx) or PDF (?format=pdf). Filter with ?from=&to= (RFC3339 or YYYY-MM-DD) and ?status=. Report kinds: transactions, users, revenue, kyc, partner-settlement. PDF is for printing and sign-off, not bulk data: a report over 5,000 rows returns 422 REPORT_TOO_LARGE_FOR_PDF and should be requested as XLSX instead. PDF also uses Latin-1 core fonts, so characters outside that range render as "?".

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `format` | query | string | no | csv \| xlsx \| pdf (default csv) |
| `from` | query | string | no | Start date |
| `to` | query | string | no | End date |
| `status` | query | string | no | Status filter |

Responses: `200`; `422` Too many rows for PDF.

#### `GET /admin/reports/{id}`

**Get a report job (admin).**

Returns an async report job's status and metadata.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Job ID |

Responses: `200` (data: `report.Job`); `404`.

#### `GET /admin/reports/{id}/download`

**Download a generated report (admin).**

Streams the file for a ready async report job. Returns 422 if the job is not yet ready.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `id` | path | string | yes | Job ID |

Responses: `200`; `404`; `422` Report not ready.

### Admin -- Revenue analytics

#### `GET /admin/revenue/by-country`

**Revenue by country (admin).**

Revenue and settled volume grouped by the RECIPIENT's country, highest revenue first, capped at 100 rows. Onramp and offramp transactions have no recipient country and are grouped under `UNKNOWN` rather than being dropped, so the rows still reconcile to the summary total.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `period` | query | string | no | today \| week \| month (default) \| 90d \| year \| all |
| `from` | query | string | no | Start date; overrides period |
| `to` | query | string | no | End date; overrides period |

Responses: `200` (data: `analytics.RevenueByDimension`); `400`; `401`; `403`.

#### `GET /admin/revenue/by-partner`

**Revenue by partner (admin).**

Revenue and settled volume grouped by the financial partner that settled each transfer. NOTE: all traffic currently routes through a single partner, so expect exactly one row -- the endpoint is shaped as a breakdown so the view need not change when multi-partner routing lands.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `period` | query | string | no | today \| week \| month (default) \| 90d \| year \| all |
| `from` | query | string | no | Start date; overrides period |
| `to` | query | string | no | End date; overrides period |

Responses: `200` (data: `analytics.RevenueByDimension`); `400`; `401`; `403`.

#### `GET /admin/revenue/by-source`

**Revenue by source (admin).**

Splits revenue by HOW it was charged, using the fee engine's own `fee_mode`: `transaction_fees` is the fee the sender saw itemised, `fx_spread` is the markup folded into the quoted rate. `partner_fees` is flagged `is_cost: true` -- it is the provider's charge to us and is subtracted from gross to give net, so a UI must not sum it with the others. `treasury_management` is always zero and reported for completeness: Syka holds no customer balances, so there is no treasury product to earn on.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `period` | query | string | no | today \| week \| month (default) \| 90d \| year \| all |
| `from` | query | string | no | Start date (YYYY-MM-DD or RFC3339); overrides period |
| `to` | query | string | no | End date (YYYY-MM-DD or RFC3339); overrides period |

Responses: `200` (data: `analytics.RevenueBySource`); `400`; `401`; `403`.

#### `GET /admin/revenue/summary`

**Revenue summary (admin).**

Headline revenue for today, this week, this month and all time, side by side for the dashboard stat row. `gross_revenue` is OUR platform fee (the explicit fee plus any FX markup) in the settlement currency; `provider_cost` is what the payment provider charges us and is SUBTRACTED to give `net_revenue` -- never render it as income. Only COMPLETED transactions count, so a failed or pending transfer never inflates the figure. All amounts are decimal strings in USDC because that is the only currency every transaction shares.

Responses: `200` (data: `analytics.RevenueSummary`); `401`; `403`; `500`.

#### `GET /admin/revenue/top-customers`

**Top customers by revenue (admin).**

Senders ranked by the revenue they generated in the window, with lifetime volume, average fee per transaction and transaction count. Names and emails are joined from the user record; a sender whose account has since been removed shows as "(unknown)" rather than being dropped from the ranking.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `period` | query | string | no | today \| week \| month (default) \| 90d \| year \| all |
| `from` | query | string | no | Start date; overrides period |
| `to` | query | string | no | End date; overrides period |
| `limit` | query | integer | no | Rows to return (default 20, max 100) |

Responses: `200` (data: `list of `analytics.TopCustomer`); `400`; `401`; `403`.

#### `GET /admin/revenue/trend`

**Revenue trend (admin).**

Revenue as a dated time series for charting, bucketed by day (default), week or month. Each point carries gross revenue, provider cost, net revenue, settled volume and transaction count. Buckets with no completed transactions are omitted rather than emitted as zero -- plot against the returned dates rather than assuming a contiguous range.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `period` | query | string | no | today \| week \| month (default) \| 90d \| year \| all |
| `from` | query | string | no | Start date; overrides period |
| `to` | query | string | no | End date; overrides period |
| `granularity` | query | string | no | day (default) \| week \| month |

Responses: `200` (data: `analytics.RevenueTrend`); `400`; `401`; `403`.

### Admin -- TransFi operations

#### `GET /admin/transfi/balance`

**Provider prefunding balance (admin).**

Returns our TransFi MCA / prefunding balances (available prefunding, collections, payouts, unsettled) per currency. Use it to confirm a prefund landed and how much float is available to cover payouts. Optionally filter with ?currency=USDC. Kept as an alias of `GET /admin/partners/transfi/balance`, which works for any provider.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `currency` | query | string | no | ISO/crypto currency filter, e.g. USDC |

Responses: `200` (data: `list of `financial.Balance`); `401`; `403`; `503` Provider error.

#### `POST /admin/transfi/prefund`

**Create a prefund order (admin).**

Tops up our provider prefunding (MCA) balance -- the pool that payouts draw from -- via a fiat_prefund (fiat funding -> stablecoin float). source_currency defaults to USD (payment_code ach), dest_currency to USDC; source_details supplies the funding account's email + bank fields. In sandbox the balance lands once the returned order is simulated to "completed" via POST /admin/transfi/simulate-order (which fires a prefund webhook and posts the ledger top-up). Super-admin or finance-admin only.

Request body: `admin.PrefundRequest`.

Responses: `201` (data: `transaction.PrefundOrder`); `400` Validation error; `503` Provider error.

#### `POST /admin/transfi/simulate-order`

**Simulate an order/prefund status (admin, sandbox only).**

Sandbox-only: drives an existing order (OR-*) or prefund (PF-*) to a target status, which fires the corresponding signed webhook to our receiver. Use it to complete a prefund ("completed") or settle a payout ("fund_settled") end-to-end without real money. Returns 403 SIMULATION_DISABLED in production. Super-admin only. Route: /admin/transfi/simulate-order.

Request body (`admin.SimulateOrderRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `provider_order_id` | string | yes | Example: `PF-2510030851533851158`. |
| `status` | string | yes | Example: `completed`. |
| `error_code` | string | no |  |

Responses: `200`; `400` Validation error; `403` Simulation disabled (production).

### Admin -- Transfers

#### `GET /admin/transactions`

**List transactions (admin).**

Returns all transactions across users with optional status/type/sender/teller/provider filters, paginated. `teller_id` scopes to the transactions a given teller processed (teller-assisted sends only, since only those carry a teller). `provider` (e.g. `transfi`) scopes to transactions either leg of which that provider carried; transfers from before providers were recorded count as `transfi`, which carried all of them. Each row names `payin_provider` and `payout_provider` (no `payin_provider` on a teller send: the customer paid cash).

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `status` | query | string | no | Filter by status |
| `type` | query | string | no | Filter by type |
| `sender_id` | query | string | no | Filter by sender id |
| `teller_id` | query | string | no | Filter by the teller who processed the transaction |
| `channel_partner_id` | query | string | no | Filter by the merchant/channel partner the sender was attributed to |
| `provider` | query | string | no | Filter by the payment provider that carried either leg (e.g. transfi) |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `transaction.AdminTransactionView`).

#### `GET /admin/transactions/{reference}`

**Get a transaction (admin).**

Returns full detail for any transaction by reference (not owner-scoped).

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Transaction reference |

Responses: `200` (data: `transaction.AdminTransactionView`); `404`.

#### `POST /admin/transactions/{reference}/adopt-payout`

**Attach an existing provider payout order to a transfer (admin).**

The way out of a payout hold the automatic resolver could not settle -- "payout outcome ambiguous" (several matching orders) or "the provider reports an order already exists ... but no matching order was found". Attaches the named payout order, already made at the payment provider, to this transfer and immediately applies its real status, so a payout the provider has settled completes the transfer (ledger, commission, notifications) without anything being re-sent. The order is checked, never trusted blind: it must be a payout of the same provider user, in the transfer's receive currency, near the transfer's time, and not already recorded against another transfer -- otherwise 422 ADOPTION_REFUSED with the eligible order ids in details. The amount need not match exactly (that is often why the automatic match failed); a mismatch is logged and recorded in the adoption evidence with the admin's id. SUPER_ADMIN and FINANCE_ADMIN only.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Transaction reference |

Request body (`admin.adoptPayoutRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `provider_order_id` | string | yes | Example: `OR-260921140004343164448143655`. |

Responses: `200`; `400` provider_order_id missing; `401`; `403`; `404` Transaction not found; `409` PAYOUT_BUSY: a release or the resolver is working on this payout; `422` ADOPTION_REFUSED / PAYOUT_ALREADY_RECORDED / NO_PAYOUT_LEG / INVALID_STATE_TRANSITION; `500`; `503` PAYOUT_LOOKUP_FAILED: the provider could not be searched.

#### `GET /admin/transactions/{reference}/documents`

**List a transaction's documents (admin).**

Returns the documents attached to any transfer -- invoices, purchase orders, contracts the sender or their merchant uploaded -- oldest first, each with a signed download `url` valid for 15 minutes. Mainly for compliance review of business payments. Empty list when there are none.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Transaction reference |

Responses: `200` (data: `list of `transaction.TransactionDocument`); `401`; `403`; `404`; `500`.

#### `POST /admin/transactions/{reference}/hold`

**Place a transaction on hold (admin).**

Moves a non-terminal transaction to ON_HOLD for compliance review.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Transaction reference |

Request body (`admin.reasonRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `reason` | string | no |  |

Responses: `200`; `422` Invalid state transition.

#### `POST /admin/transactions/{reference}/refund`

**Record a refund made outside Syka (admin).**

Records that the sender of a HELD transfer was refunded at the provider (a send from the Blinx dashboard, or a TransFi support refund; neither provider refunds through its API). Make the refund first, then record it here: the transfer moves from ON_HOLD to REVERSED with the refund on it (GET /admin/transactions/{reference} shows it under refund), the sender is notified, and the refund is booked (ledger &lt;reference>-RFD). amount is what actually left the provider account, in the settlement currency (USDC), fees included: the vault reconciliation (GET /admin/treasury/reconciliation) is computed from it. provider_reference is the provider's id for the refund, kept for audit and disputes. Refused whenever a payout might still reach the recipient, because a refund would then pay the money out twice: 409 ALREADY_PAID_OUT, PAYOUT_IN_FLIGHT (an order is live at the provider) or PAYOUT_OUTCOME_UNKNOWN (the resolver is still confirming a create). 422 NOTHING_COLLECTED when no collection settled; 409 REFUND_NOT_ALLOWED when the transfer is not ON_HOLD. Safe to retry: the same provider_reference again returns the transfer and re-posts the booking; a different one is 409 REFUND_ALREADY_RECORDED. SUPER_ADMIN and FINANCE_ADMIN only.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Transaction reference |

Request body (`transaction.RefundInput`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `amount` | string | yes | Example: `100.90`. |
| `provider_reference` | string | yes | At most 128 characters. Example: `5e1c...-send-id`. |
| `note` | string | no | At most 500 characters. Example: `Recipient's account closed; refunded to the sender's M-PESA.`. |

Responses: `200` (data: `transaction.AdminTransactionView`); `400` INVALID_AMOUNT or PROVIDER_REFERENCE_REQUIRED; `401`; `403`; `404` Transaction not found; `409` REFUND_NOT_ALLOWED, ALREADY_PAID_OUT, PAYOUT_IN_FLIGHT, PAYOUT_OUTCOME_UNKNOWN or REFUND_ALREADY_RECORDED; `422` NOTHING_COLLECTED; `500`.

#### `POST /admin/transactions/{reference}/release`

**Release a held transaction (admin).**

Releases an ON_HOLD transaction. For a remittance held by the compliance hook before any funds were collected, this creates the collection order and returns the transaction to PENDING with a fresh `checkout_url` for the sender; otherwise it restores the status implied by how far the transfer had already got. Safe to retry: a release that failed at the payment provider can be attempted again, and a transaction that is already resumed is left alone. When the customer's money is collected (or, for a teller send, the cash taken) and the payout has no order at the provider, the release does NOT re-send blindly. It first searches the payment provider for a payout it already made under this transfer's reference (a create that timed out on our side can still have succeeded): one match is ADOPTED and its real status applied; several return 409 PAYOUT_AMBIGUOUS with the candidate order ids (use adopt-payout); none means the payout is re-sent under the same reference, which the provider refuses to duplicate. If the provider cannot be searched, 503 PAYOUT_LOOKUP_FAILED and nothing is sent. If the re-send's outcome is itself unknown, the transfer returns to PENDING and is confirmed automatically. Returns 422 CANNOT_RESUME when the transfer cannot be restarted -- the sender is no longer eligible (account or verification status), or the transfer predates the `send_payment_type` requirement and has no payment method stored, in which case the sender must start a new transfer.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Transaction reference |

Responses: `200`; `400` INVALID_PAYOUT_DETAILS: the stored recipient details do not meet the payout rail's rules; nothing was sent; `401`; `403`; `404` Transaction not found; `409` PAYOUT_AMBIGUOUS: several provider payouts match; use adopt-payout; `422` Invalid state transition / CANNOT_RESUME; `500`; `503` PAYOUT_LOOKUP_FAILED: the provider could not be searched; nothing was sent.

#### `POST /admin/transactions/{reference}/reverse`

**Reverse a transaction (admin).**

Reverses a COMPLETED transaction on our books -- posts compensating double-entry ledger entries and sets the status to REVERSED. NOTE: TransFi has no programmatic refund, so the actual return of funds is a TransFi-support action; the reason is recorded for follow-up. Idempotent.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `reference` | path | string | yes | Transaction reference |

Request body (`admin.reasonRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `reason` | string | no |  |

Responses: `200`; `404`; `422` Only a COMPLETED transaction can be reversed.

### Admin -- Treasury flow

#### `GET /admin/treasury/cash-flow`

**Cash flow (admin).**

Value collected from senders versus value delivered to recipients, with a per-send-currency breakdown and a daily series. EXPECT NET ~ 0: in the pass-through model every completed transfer moves value straight through to the recipient, so inflow and outflow track each other by construction and the margin appears under revenue, not here. A persistently non-zero net indicates stranded value worth investigating rather than profit.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `period` | query | string | no | today \| week \| month (default) \| 90d \| year \| all |
| `from` | query | string | no | Start date; overrides period |
| `to` | query | string | no | End date; overrides period |

Responses: `200` (data: `analytics.CashFlow`); `400`; `401`; `403`.

#### `GET /admin/treasury/fx-activity`

**FX activity (admin).**

Fiat-to-stablecoin-to-fiat conversion activity per corridor: send and receive volume, settled amount, average realised rate and the spread we kept. `spread_captured` counts ONLY rate-haircut pricing -- an explicit fee is reported under revenue instead, so the two figures never double-count the same margin. This shows FLOW, not balances: per-chain and per-partner-bank balances need custody and partner data we do not hold; the live provider float is at GET /admin/transfi/balance.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `period` | query | string | no | today \| week \| month (default) \| 90d \| year \| all |
| `from` | query | string | no | Start date; overrides period |
| `to` | query | string | no | End date; overrides period |

Responses: `200` (data: `analytics.FXActivity`); `400`; `401`; `403`.

#### `GET /admin/treasury/reconciliation`

**Reconcile a Syka-held provider account (admin).**

Compares what the account Syka holds at a provider SHOULD contain, from our own records, with what the provider says it contains. Today that is the Blinx USDC vault (provider=blinx); a provider that holds no money of Syka's (TransFi) is 422 NOT_A_SYKA_ACCOUNT. expected = movements_in - movements_out + collected - payout_costs - refunds - in_flight_payouts. collected and payout_costs are the USDC Blinx reported for every settled collection and payout (recorded on each leg since 2026-11-27); refunds are those recorded with POST /admin/transactions/{reference}/refund; movements are opening balances, top-ups and withdrawals recorded with POST /admin/treasury/vault-movements; in-flight payouts are estimated from their settle amounts (Blinx takes a payout's USDC when it is created). status is balanced (the difference is within tolerance, 0.05 USDC: Blinx truncates its balance to two decimals), difference, or unavailable (the provider's balance could not be read; provider_balance_error says why). settled_without_amount and payouts_open_over_an_hour list the transfers that need a person (at most 50 each); notes explain what the figures cannot. ledger_balance is the account in our books, which differs from expected by the platform fees and refund holds booked out of the account but still in it. Run it daily. Read-only. SUPER_ADMIN, FINANCE_ADMIN and ADMIN.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `provider` | query | string | yes | Provider holding money for Syka Default `blinx`. |

Responses: `200` (data: `treasury.Reconciliation`); `400` provider missing; `401`; `403`; `404` PARTNER_NOT_FOUND: not registered on this server; `422` NOT_A_SYKA_ACCOUNT; `500`.

#### `GET /admin/treasury/transactions`

**Treasury ledger movements (admin).**

Internal double-entry ledger movements, newest first, each labelled with the system account it hit (settlement, payout, fee income, teller cash, office float, refunds payable, bank funding). Filter to one account with `account=<id>`. These are OUR positions, not customer balances -- user wallets are pass-through and always read zero.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `period` | query | string | no | today \| week \| month (default) \| 90d \| year \| all |
| `from` | query | string | no | Start date; overrides period |
| `to` | query | string | no | End date; overrides period |
| `account` | query | string | no | Filter to one internal account id |
| `page` | query | integer | no | Page (default 1) |
| `limit` | query | integer | no | Page size (default 50, max 200) |

Responses: `200` (data: `analytics.TreasuryLedger`); `400`; `401`; `403`.

#### `GET /admin/treasury/vault-movements`

**List vault movements (admin).**

The money moved by hand into or out of a Syka-held provider account (the Blinx vault): opening balances, top-ups and withdrawals, newest first, at most 500. Each one's reference is also its ledger reference. SUPER_ADMIN, FINANCE_ADMIN and ADMIN.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `provider` | query | string | yes | Provider holding money for Syka Default `blinx`. |

Responses: `200` (data: `list of `treasury.Movement`); `400` provider missing; `401`; `403`; `404` PARTNER_NOT_FOUND; `422` NOT_A_SYKA_ACCOUNT; `500`.

#### `POST /admin/treasury/vault-movements`

**Record money moved into or out of a vault by hand (admin).**

Records, and books, money an administrator moved into or out of a Syka-held provider account outside any transfer: kind opening_balance (what the vault already held when records began -- record it once, or the reconciliation is short by it), top_up (USDC sent to the vault, for example a buffer for price moves between the legs), or withdrawal (USDC moved out to Syka's own wallet, for example fees earned). amount is in USDC. external_reference is the on-chain transaction or the provider's id, for audit. The ledger pair is posted first (reference VM-..., against the bank funding account) and the movement saved after, so the two cannot disagree. Nothing moves money: this records what a person already did. SUPER_ADMIN and FINANCE_ADMIN only.

Request body (`treasury.MovementInput`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `amount` | string | yes | Example: `250.00`. |
| `kind` | string | yes | One of `opening_balance`, `top_up`, `withdrawal`. Example: `top_up`. |
| `provider` | string | yes | Example: `blinx`. |
| `external_reference` | string | no | At most 200 characters. Example: `0x5c1e...on-chain tx`. |
| `note` | string | no | At most 500 characters. Example: `Buffer for price moves between the legs`. |

Responses: `201` (data: `treasury.Movement`); `400` INVALID_KIND or INVALID_AMOUNT; `401`; `403`; `404` PARTNER_NOT_FOUND; `422` NOT_A_SYKA_ACCOUNT; `500`.

### Admin -- Users and staff

#### `GET /admin/users`

**List users (admin).**

Returns a paginated list of all users with optional filters

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `account_type` | query | string | no | Filter by account type One of `individual`, `corporate`, `teller`, `admin`. |
| `status` | query | string | no | Filter by status One of `pending`, `active`, `suspended`, `frozen`, `closed`. |
| `kyc_status` | query | string | no | Filter by KYC status |
| `kyc_tier` | query | integer | no | Filter by KYC tier |
| `search` | query | string | no | Search by email/phone/name |
| `country` | query | string | no | Filter by country code (ISO-3166 alpha-2) |
| `page` | query | integer | no | Page number Default `1`. |
| `limit` | query | integer | no | Page size Default `20`. |
| `sort_by` | query | string | no | Sort field Default `created_at`. |
| `sort_order` | query | string | no | Sort order One of `asc`, `desc`. Default `desc`. |

Responses: `200` (data: `list of `user.UserListItem`); `401`; `403`.

#### `POST /admin/users/staff`

**Create an admin/staff account (super admin).**

Provisions an internal admin-context account (ADMIN, COMPLIANCE_OFFICER, FINANCE_ADMIN or SUPPORT_AGENT) and returns a ONE-TIME temporary password that is never retrievable again -- share it securely and require a change on first login. Also creates the account's admin profile with the role's default permissions (advisory; route-level role guards remain the enforcement point). SUPER_ADMIN cannot be created here -- super admins are seeded at deployment. Restricted to SUPER_ADMIN. To list staff accounts use GET /admin/users?account_type=admin.

Request body (`user.CreateStaffRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `country_code` | string | yes |  |
| `email` | string | yes |  |
| `first_name` | string | yes | 2 to 50 characters. |
| `last_name` | string | yes | 2 to 50 characters. |
| `phone` | string | yes |  |
| `role` | string | yes | One of `ADMIN`, `COMPLIANCE_OFFICER`, `FINANCE_ADMIN`, `SUPPORT_AGENT`. |
| `department` | string | no | At most 100 characters. |
| `permissions` | list of string | no | Permissions overrides the role's default permission set. Advisory only -- nothing evaluates it at request time yet. |

Responses: `201` (data: `user.StaffCreatedResponse`); `400`; `401`; `403`; `409`; `422`; `500`.

#### `POST /admin/users/tellers`

**Create teller account (admin).**

Provisions a new teller account and returns a one-time temporary password to share with them. Optional `role` selects TELLER (default) or TELLER_SUPERVISOR; any other role is rejected. Note that TELLER_SUPERVISOR currently grants exactly the same access as TELLER -- it is a reporting label, not an extra permission set. Callable by ADMIN or SUPER_ADMIN.

Request body (`user.CreateTellerRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `country_code` | string | yes |  |
| `email` | string | yes |  |
| `first_name` | string | yes | 2 to 50 characters. |
| `last_name` | string | yes | 2 to 50 characters. |
| `phone` | string | yes |  |
| `department` | string | no | At most 100 characters. |
| `employee_id` | string | no | At most 50 characters. |
| `office_id` | string | no |  |
| `role` | string | no | Role defaults to TELLER. TELLER_SUPERVISOR is a teller-context role that currently carries the SAME permissions as TELLER -- it is a reporting label until supervisor-only behaviour exists. One of `TELLER`, `TELLER_SUPERVISOR`. |
| `shift_end` | string | no | "17:00" |
| `shift_start` | string | no | "09:00" |

Responses: `201` (data: `user.TellerCreatedResponse`); `400`; `401`; `403`; `409`.

#### `GET /admin/users/{user_id}`

**Get user detail (admin).**

Returns full user details including profile, for admin review

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | User ID |

Responses: `200` (data: `user.UserDetailResponse`); `401`; `403`; `404`.

#### `PUT /admin/users/{user_id}`

**Update a user's details (admin).**

Edits a user's identity, contact, address and document identity. All fields are optional (partial update); omitted fields are left unchanged, and re-sending a field unchanged does not count as changing it. Email/phone must be unique -- a duplicate returns 409. For corporate accounts, pass the `corporate` block to edit company details. This is the ONLY route for changing a VERIFIED identity: self-service, teller and merchant edits refuse it with 422 IDENTITY_LOCKED once kyc_status is approved or pending_review. Changing any identity field -- first_name, last_name, dob, gender, country, id_type, id_number, id_expiry, id_country, nationality, place_of_birth, or a company's name, registration or tax details -- REQUIRES `reason` (400 REASON_REQUIRED) and writes an immutable before/after record (ID and registration numbers masked to their last four). On a verified account it also places an identity review: the person cannot send money (422 IDENTITY_REVIEW_REQUIRED) until a DIFFERENT officer clears it with POST /admin/users/{user_id}/identity-review/clear. Contact and address edits need no reason and raise no review. Admin/super-admin only.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | User ID |

Request body (`user.AdminUpdateUserRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `address` | `user.AddressRequest` | no | individual residential address |
| `corporate` | `user.UpdateCorporateProfileRequest` | no | corporate accounts only |
| `country` | string | no |  |
| `country_code` | string | no | ISO-3166-1 alpha-2; parses phone + sets user country |
| `dob` | string | no | YYYY-MM-DD |
| `email` | string | no |  |
| `first_name` | string | no | 1 to 100 characters. |
| `gender` | string | no | One of `male`, `female`, `other`, `prefer_not_to_say`. |
| `id_country` | string | no |  |
| `id_expiry` | string | no | YYYY-MM-DD |
| `id_number` | string | no | 3 to 50 characters. |
| `id_type` | string | no | Document identity (individuals). Before 2026-09-19 an administrator could not change these at all -- so once self-service editing was locked after verification, a verified person with a renewed passport would have had no route to correct their record. One of `national_id`, `passport`, `drivers_license`. |
| `last_name` | string | no | 1 to 100 characters. |
| `nationality` | string | no |  |
| `phone` | string | no | E.164 (e.g. +233...) or local when country_code is set |
| `place_of_birth` | string | no | At most 100 characters. |
| `reason` | string | no | Reason is REQUIRED whenever an identity field actually changes -- name, date of birth, gender, country, any document field, or a company's registered identity. It is written to the immutable change record. Contact and address edits need none. 5 to 500 characters. |

Responses: `200` (data: `user.UserDetailResponse`); `400`; `401`; `403`; `404`; `409` Email or phone already registered.

#### `POST /admin/users/{user_id}/2fa/reset`

**Reset a user's two-factor authentication (account recovery).**

Turns 2FA OFF for a user who has lost their authenticator and has no backup codes left, so they can sign in with their password and enrol again. Clears the method, the TOTP secret and every backup code. Revokes all of the user's sessions and emails them. The `reason` (10-500 characters) is written to the immutable change log with your id. Refused for your own account (403 SAME_ACTOR), for an ADMIN or SUPER_ADMIN target unless you are SUPER_ADMIN (403), and when 2FA is not enabled (409 2FA_NOT_ENABLED). Verify the person's identity out of band before calling this: it leaves the account protected by the password alone until they re-enrol. ADMIN and SUPER_ADMIN only.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | User ID |

Request body (`user.Reset2FARequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `reason` | string | yes | 10 to 500 characters. |

Responses: `200` (data: `user.UserDetailResponse`); `400`; `401`; `403` Own account, or an administrator's 2FA without SUPER_ADMIN; `404`; `409` 2FA is not enabled; `422`; `500`.

#### `GET /admin/users/{user_id}/activity`

**User activity timeline (admin).**

Unified reverse-chronological feed of one user's recent transactions and notifications -- the admin view of the same feed the user sees at /users/me/activity.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | User id |
| `limit` | query | integer | no | Max items (default 30, max 100) |

Responses: `200` (data: `list of `user.ActivityItem`); `400`; `401`; `403`; `404`.

#### `PUT /admin/users/{user_id}/channel-partner`

**Attribute a customer to a merchant or channel partner (admin).**

Links a customer to the merchant or channel partner that referred them, which is what commission is earned on. Send an empty or omitted `channel_partner_id` to CLEAR the attribution. IMPORTANT: this affects FUTURE transactions only. Attribution is snapshotted onto each transaction when it is created, so reassigning a customer never rewrites commission already earned or a statement already issued. The usual path is the partner's referral code at registration; this endpoint is the manual correction.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | User id |

Request body (`channelpartner.AssignCustomerRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `channel_partner_id` | string | no |  |

Responses: `200`; `400`; `403`; `404`.

#### `GET /admin/users/{user_id}/financial-summary`

**User financial summary (admin).**

Lifetime transaction totals for one account: counts by status, sent volume and platform fees broken down BY CURRENCY (send amounts are denominated in their own send currency and are never summed across currencies), the settlement-currency lifetime volume and fees (USDC -- the one legitimately summable figure), and the user's KYC tier limits alongside usage in the last 24 hours and this calendar month (UTC). `limits.enforced` is true for an individual on a tier with a fixed limit: every send path refuses a transfer that would pass either limit (422 TIER_LIMIT_EXCEEDED), and the usage shown is exactly the figure it checks -- transfers started in the window, including unpaid checkouts until they are cancelled, in USDC treated 1:1 as USD. Business accounts and tier 4 report `enforced: false`, with the reason in `limits.note`.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | User id |

Responses: `200` (data: `user.UserFinancialSummary`); `400`; `401`; `403`; `404`; `500`.

#### `POST /admin/users/{user_id}/identity-review/clear`

**Clear an identity review (compliance).**

Signs off an administrator's change to a VERIFIED identity, re-enabling sends. While a review is open the person is refused with 422 IDENTITY_REVIEW_REQUIRED on every send path. Clear it once the provider's record has been brought into line with the change through the provider's support -- Syka cannot update the provider's copy of a person itself. FOUR-EYES: the officer clearing it must not be the person who made the change (403 SAME_REVIEWER). The note is required and is written to the immutable change record. 422 NO_IDENTITY_REVIEW when nothing is awaiting review. Compliance officer and super-admin only.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | User ID |

Request body (`user.ClearIdentityReviewRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `note` | string | yes | 5 to 1000 characters. |

Responses: `200` (data: `user.UserDetailResponse`); `400`; `401`; `403` Not a compliance role, or you made the change; `404`; `422` No review is open; `500`.

#### `PUT /admin/users/{user_id}/kyc-tier`

**Update user KYC tier (admin).**

Manually sets a user's KYC tier and status

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | User ID |

Request body (`user.UpdateKYCTierRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `kyc_status` | string | yes | One of `not_started`, `in_progress`, `pending_review`, `approved`, `rejected`. |
| `kyc_tier` | integer | yes | A pointer so tier 0 can be set: `required` on a plain int refuses its zero value, which made "take this account back to tier 0" impossible. |
| `reason` | string | yes | 5 to 500 characters. |

Responses: `200`; `400`; `401`; `403`; `404`.

#### `GET /admin/users/{user_id}/notes`

**Get user notes (admin).**

Returns all internal notes for a user

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | User ID |

Responses: `200` (data: `list of `user.NoteResponse`); `401`; `403`; `404`.

#### `POST /admin/users/{user_id}/notes`

**Add note to user (admin).**

Appends an internal note to a user's account

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | User ID |

Request body (`user.AddNoteRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `content` | string | yes | 5 to 2000 characters. |

Responses: `201` (data: `user.NoteResponse`); `400`; `401`; `403`.

#### `GET /admin/users/{user_id}/reviews`

**Periodic compliance reviews (admin).**

Returns a user's periodic KYC/compliance review history, newest first, plus `next_scheduled_date` and a `review_due` flag so the UI can badge overdue accounts. A user who has never been reviewed is reported as due.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | User id |
| `limit` | query | integer | no | Max records (default 50, max 100) |

Responses: `200` (data: `user.ReviewListResponse`); `400`; `401`; `403`; `500`.

#### `POST /admin/users/{user_id}/reviews`

**Record a periodic compliance review (admin).**

Records an ad-hoc or scheduled compliance review for a user. When `next_scheduled_date` is omitted it is derived from `risk_level` -- VERY_HIGH 3 months, HIGH 6 months, MEDIUM (default) 12 months, LOW 24 months. Restricted to ADMIN, SUPER_ADMIN and COMPLIANCE_OFFICER.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | User id |

Request body (`user.CreateReviewRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `notes` | string | yes | 5 to 2000 characters. |
| `outcome` | string | yes | One of `satisfactory`, `follow_up`, `escalated`. |
| `next_scheduled_date` | string | no | NextScheduledDate overrides the risk-derived cadence. |
| `risk_level` | string | no | RiskLevel drives the default review cadence when next_scheduled_date is omitted. Optional; falls back to MEDIUM. One of `LOW`, `MEDIUM`, `HIGH`, `VERY_HIGH`. |

Responses: `201` (data: `user.UserReview`); `400`; `401`; `403`; `404`; `500`.

#### `PUT /admin/users/{user_id}/role`

**Change an account's role (super admin).**

Changes a user's role WITHIN its existing app context. Because the role is carried in the access token, every session and refresh token for that user is invalidated immediately -- the target must sign in again and their current access token stops working on the next request. Refusals: 403 CANNOT_MODIFY_SELF, 422 ROLE_CONTEXT_MISMATCH (the new role cannot log in through this account's app context -- moving between contexts is not supported, close the account and create a new one), 422 LAST_SUPER_ADMIN (cannot demote the only active super admin), 422 ROLE_UNCHANGED. The required `reason` is stored as an internal user note, since audit logs do not retain request bodies. Restricted to SUPER_ADMIN.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | User id |

Request body (`user.ChangeRoleRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `reason` | string | yes | 5 to 500 characters. |
| `role` | string | yes |  |

Responses: `200`; `400`; `401`; `403`; `404`; `422`; `500`.

#### `GET /admin/users/{user_id}/screening`

**Screening history (admin).**

Persisted internal-watchlist screening history for a user, newest first. Records are written by manual screens (POST /admin/compliance/screen) and by the send-path compliance hook. CAVEATS: (1) this is our INTERNAL watchlist only -- regulated sanctions/PEP screening is performed by TransFi and is not mirrored here; (2) teller-assisted sends do not currently run the compliance hook, so walk-in customers will show only manual screens.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | User id |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `compliance.Screening`); `400`; `401`; `403`; `503`.

#### `PUT /admin/users/{user_id}/status`

**Update user status (admin).**

Activates, suspends, freezes, or closes a user account

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | User ID |

Request body (`user.UpdateUserStatusRequest`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `reason` | string | yes | 5 to 500 characters. |
| `status` | string | yes | One of `active`, `suspended`, `frozen`, `closed`. |

Responses: `200`; `400`; `401`; `403`; `404`.

#### `GET /admin/users/{user_id}/teller-shifts`

**A teller's shifts (admin).**

Admin view of the shifts worked by a teller account, newest first, with lifetime shift/send/cash totals in `summary`. Returns 422 NOT_A_TELLER when the target account is not a TELLER or TELLER_SUPERVISOR.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | Teller user id |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `user.TellerShiftsResponse`); `400`; `401`; `403`; `404`; `422`.

#### `GET /admin/users/{user_id}/teller-transactions`

**A teller's processed transactions (admin).**

Admin view of the transactions a teller processed (teller-assisted sends), newest first, with an optional status filter. Returns 422 NOT_A_TELLER when the target account is not a TELLER or TELLER_SUPERVISOR. Equivalent to GET /admin/transactions?teller_id=.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `user_id` | path | string | yes | Teller user id |
| `status` | query | string | no | Filter by status |
| `page` | query | integer | no | Page |
| `limit` | query | integer | no | Limit |

Responses: `200` (data: `list of `transaction.AdminTransactionView`); `400`; `401`; `403`; `404`; `422`.

## Reference: Webhooks (server to server)

Called by the payment providers, not by any app. Secured by signature, not by a session.

### Webhooks -- Webhooks

#### `POST /webhooks/blinx`

**Blinx webhook receiver.** No sign-in needed.

Server-to-server endpoint called by Blinx, NOT by frontend apps. Register https://&lt;host>/api/v1/webhooks/blinx in the Blinx dashboard. Security: every request must carry X-Blinx-Signature: "t=&lt;unix milliseconds>,v1=&lt;hex>", where v1 is the hex HMAC-SHA256 of "&lt;t>.&lt;raw request body>" keyed with our Blinx API secret (the same secret that signs our calls to Blinx, so rotating it changes both). A delivery whose timestamp is more than 5 minutes from our clock is rejected. A missing or invalid signature is a 401. Body: Blinx's envelope {topic, tenantId, data}; topic PAYMENT_UPDATE covers collections (payments) and payouts (sends) alike. At most 1 MB. Answered 202 as soon as the event is recorded and processed in the background, because Blinx counts only a quick 202 and never retries. An exact redelivery is acknowledged without reprocessing. The event is a hint: the reconciliation sweep reads the transfer back from Blinx, so a lost delivery delays a status change but never loses it.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `X-Blinx-Signature` | header | string | yes | t=&lt;unix ms>,v1=&lt;hex HMAC-SHA256 of \ |

Responses: `202` Webhook accepted; `400` Malformed payload; `401` Missing or invalid signature; `500` Event could not be recorded.

#### `POST /webhooks/kyc/{vendor}`

**Verification company webhook.** No sign-in needed.

Receives status notifications from a verification (KYC/KYB) company other than TransFi, one URL per company: /webhooks/kyc/{vendor}, where vendor is the name in GET /admin/config/verification/providers. Unauthenticated: the company's adapter verifies the signature on the raw body and refuses anything it cannot verify (401). An unknown company is 404. A verified notification is applied to the person the company knows by its reference and acknowledged with 200; one naming nobody we know is acknowledged too. Register this URL in the company's dashboard when it is enabled.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `vendor` | path | string | yes | Verification company name |

Responses: `200`; `400`; `401`; `404`; `500`.

#### `POST /webhooks/transfi`

**TransFi webhook receiver.** No sign-in needed.

Server-to-server endpoint called by TransFi, NOT by frontend apps. Frontend developers do not need to call this -- it is invoked automatically by TransFi's infrastructure when payment or KYC events occur. Security: every request must include a valid HMAC-SHA256 signature in the X-Transfi-Hmac-Hash header (hex digest over the raw request body, keyed with the shared webhook secret). Requests without a valid signature are rejected with 401. Every event is recorded for audit and de-duplicated by eventId (TransFi retries up to 8x/2h). Already-processed events are acknowledged with 200 without reprocessing; a processing failure returns a non-2xx so TransFi retries delivery. Events handled -- User: kyc_success, kyc_failed, kyc_manual_review, kyc_rejected, kyb_success, user_approved, user_rejected. Orders: fund_settled, fund_failed, fund_scheduled, asset_settled, manual_review, expired.

| Parameter | In | Type | Required | Notes |
|---|---|---|---|---|
| `X-Transfi-Hmac-Hash` | header | string | yes | HMAC-SHA256 hex signature of the raw request body |

Responses: `200` Webhook acknowledged; `400` Malformed payload; `401` Missing or invalid signature; `500`.


<!-- END GENERATED REFERENCE -->
