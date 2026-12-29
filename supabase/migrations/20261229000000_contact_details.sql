-- Contact details: store the values the owner confirmed on 2026-12-29.
-- These rows override the defaults in the code, and the live rows held a
-- different address, different opening hours and a WhatsApp link with spaces.
-- Whatever is stored for these five settings is replaced. Safe to run twice.

UPDATE public.site_settings AS s
SET url = v.url, updated_at = now()
FROM (VALUES
    ('contact_address', 'Addis Ababa, Bole Road, Dhabi Building, 4th Floor, Office 422'),
    ('contact_business_hours', 'Mon - Sat: 8:30 AM - 6:00 PM'),
    ('contact_phone_primary', '+251 91 080 9090'),
    ('contact_email', 'info@sarasolars.com'),
    ('contact_whatsapp', 'https://wa.me/251910809090')
) AS v(key, url)
WHERE s.key = v.key
  AND s.url IS DISTINCT FROM v.url;

-- The originally seeded social profiles are unverified placeholder accounts.
-- An empty value hides the link. Links set in the admin panel are kept.
UPDATE public.site_settings
SET url = '', updated_at = now()
WHERE key IN ('social_telegram', 'social_instagram', 'social_tiktok', 'social_linkedin')
  AND url IN (
    'https://t.me/sarapower',
    'https://instagram.com/sarapower',
    'https://tiktok.com/@sarapower',
    'https://linkedin.com/company/sarapower'
  );
