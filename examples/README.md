# Minuteform examples

Base URL: `https://minuteform.pages.dev`

- `html-form.html` — drop-in contact form (`POST /f/<id>`).
- `fetch.js` — JSON intake from the browser or Node.
- `python_submit.py` — JSON intake in Python.
- `export-and-delete.sh` — account export, CSV export, account deletion.
- `verify-webhook.js` / `verify-webhook.py` — verify `X-Minuteform-Signature`.

OpenAPI: <https://minuteform.pages.dev/openapi.json>

## Free tools (no signup)

- [Contact form generator](https://minuteform.pages.dev/tools/form-generator/) for HTML, Hugo, Jekyll, Astro, Next.js and 11ty
- [Form endpoint tester](https://minuteform.pages.dev/tools/form-tester/)
- [Spam-protection snippets](https://minuteform.pages.dev/tools/honeypot-snippets/) (honeypot, time trap)
- Template repo: [static-site-contact-form](https://github.com/vedetile-code/static-site-contact-form)

Disclosure: I maintain Minuteform and run the hosted service. The code is MIT and you can self-host the worker on your own Cloudflare account.
