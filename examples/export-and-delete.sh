#!/bin/bash
# Export everything, then (optionally) delete the account. Requires MF_KEY.
set -e
B=${B:-https://minuteform.pages.dev}
: "${MF_KEY:?Set MF_KEY to your Minuteform API key}"
curl -fsSL "$B/api/export" -H "Authorization: Bearer $MF_KEY" -o minuteform-export.json
echo "Wrote minuteform-export.json"
# Per-form CSV: curl -fsSL "$B/api/forms/frm_YOUR_ID/submissions.csv" -H "Authorization: Bearer $MF_KEY" -o leads.csv
# Irreversible:
# curl -fsSL -X DELETE "$B/api/account" -H "Authorization: Bearer $MF_KEY" \
#   -H 'Content-Type: application/json' -d '{"confirm":"DELETE"}'
