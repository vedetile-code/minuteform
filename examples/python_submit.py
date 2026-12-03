import requests

url = "https://minuteform.pages.dev/f/YOUR_FORM_ID"
r = requests.post(url, json={"name": "Jane", "phone": "555-0100", "message": "Quote please"})
if r.status_code == 429:
    raise SystemExit(f"Rate limited, retry after {r.headers.get('Retry-After')}s")
r.raise_for_status()
print(r.status_code, r.text[:200])
