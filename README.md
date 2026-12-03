# Minuteform

Form backend that pushes website leads to your phone (ntfy), Slack, Microsoft Teams, Discord, Google Chat or any HMAC-signed webhook in seconds.
Hosted at **https://minuteform.pages.dev** (Free plan, Pro $19/mo, Agency $59/mo).

- `src/worker.js` — the whole backend: a Cloudflare Pages advanced-mode worker (`_worker.js`) using D1. No dependencies.
- `migrations/` — D1 schema. `build_site.py` — generates the static site into `public/`.
- `test/` — `node --test` suite with a D1 shim on `node:sqlite`; Checkout Session creation is tested against [stripe-mock](https://github.com/stripe/stripe-mock).

```
python3 build_site.py && npm test              # Node >= 22.5
STRIPE_MOCK_URL=http://localhost:12111 npm test  # with stripe-mock running
```

Payments: Stripe Payment Links carry a one-time `client_reference_id` claim; the signed `checkout.session.completed` webhook provisions
the account and the buyer's browser redeems the claim for an API key (shown once, stored as SHA-256). Subscription updates/cancellations
change the plan automatically. Setting `STRIPE_SECRET_KEY` switches to API-created Checkout Sessions.

Security notes and what is *not* claimed: https://minuteform.pages.dev/security/ · Report issues: timwvedco+minuteform@gmail.com
