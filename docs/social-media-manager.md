# Social Media Manager — Foundation

Status: foundation implemented; external publishing remains disabled until official OAuth integrations are connected and platform permissions are verified.

## Owner-approved baseline
- Scope: personal Owner accounts plus NUSATEK 77 and its business units.
- Platforms: Instagram, Facebook, TikTok, YouTube, WhatsApp Business, LinkedIn, X.
- Default timezone: Asia/Makassar (WITA).
- Schedule mode: recommended; baseline slots 08:00 and 19:00; target 2 posts/day/account.
- AI may recommend slot changes based on verified account analytics, but must not exceed the Owner-approved daily frequency.
- Auto-eligible categories: education, general information, brand, engagement.
- Promotion, official announcements, sensitive/legal/financial statements, and personal Owner content require Owner approval.
- Emergency Stop is Owner-controlled and cancels pending scheduled queue entries.

## Data model
Neon tables: social_settings, social_accounts, social_posts, social_publish_logs.
This migration is additive and does not modify agent skill memory, existing AI runs, or existing business data.

## Important limitation
The current stage stores account profiles and content schedules only. No social account is treated as connected, and no content is sent to a platform. Each platform requires its own official OAuth app credentials, scopes, app review/eligibility, and compliant publishing adapter. Never request or store platform passwords. Paid services are not enabled.
