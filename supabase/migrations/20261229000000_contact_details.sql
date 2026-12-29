-- Contact details: replace stored placeholders with the published values.
-- Each statement only touches a row that still holds a known placeholder, so
-- values already corrected in the admin panel are kept. Safe to run twice.

UPDATE public.site_settings
SET url = 'info@sarasolars.com', updated_at = now()
WHERE key = 'contact_email'
  AND url IN ('info@sarapowersolution.com', 'mube@gmail.com', 'mube123@gmail.com');

UPDATE public.site_settings
SET url = 'https://wa.me/251910809090', updated_at = now()
WHERE key = 'contact_whatsapp'
  AND url = 'https://wa.me/251911234567';

UPDATE public.site_settings
SET url = 'Addis Ababa, Bole Road, Dhabi Building, 4th Floor, Office 422', updated_at = now()
WHERE key = 'contact_address'
  AND url = 'Sara Building, Lideta Sub-City, Addis Ababa, Ethiopia';

UPDATE public.site_settings
SET url = 'Mon - Sat: 8:30 AM - 6:00 PM', updated_at = now()
WHERE key = 'contact_business_hours'
  AND url = 'Mon - Sat: 8:00 AM - 6:00 PM (Local Time)';

-- The seeded social profiles are unverified placeholder accounts. An empty
-- value hides the link; real URLs can be published from the admin panel.
UPDATE public.site_settings
SET url = '', updated_at = now()
WHERE key IN ('social_telegram', 'social_instagram', 'social_tiktok', 'social_linkedin')
  AND url IN (
    'https://t.me/sarapower',
    'https://instagram.com/sarapower',
    'https://tiktok.com/@sarapower',
    'https://linkedin.com/company/sarapower'
  );
