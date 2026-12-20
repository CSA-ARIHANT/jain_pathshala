# Jain Pathshala v18 — Deploy Guide (ज़रूरी क्रम)

v18 = आपका चालू **v17** + Online Class module + नीचे के सुधार। (Pilot ZIP पुराने v16 पर बना था, उसे सीधे upload करने से v17 के fixes — scroll-jump fix, duplicate-student guard, सुरक्षित delete — चले जाते। इसलिए दोनों merge किए गए हैं। Pilot ZIP को अब upload न करें।)

## क्या बदला
1. **Home / Back buttons** — Admin व Teacher sidebar में "🏠 मुख्य पृष्ठ"; विद्यार्थी जोड़ने के बाद "एक और जोड़ें / सूची देखें / मुख्य पृष्ठ"; `parent-registration.html` पर ऊपर "← मुख्य पृष्ठ" और आवेदन के बाद "मुख्य पृष्ठ पर जाएँ" button; Login होने पर Landing पर "← अपने पैनल पर लौटें".
2. **दोबारा PIN नहीं** — "प्रवेश आवेदन" screen अब Login का PIN अपने-आप उपयोग करती है; Online Class में भी PIN prompt नहीं।
3. **Teacher Login** — अब *मोबाइल नंबर + PIN*. शिक्षकों के नाम Login से पहले कहीं नहीं दिखते/लोड नहीं होते। (दो शिक्षकों का PIN एक जैसा हो सकता है, इसलिए मोबाइल ज़रूरी है।)
4. **ऑनलाइन कक्षा** tab (Admin + Teacher) — Schedule, Link Copy, **WhatsApp पर सीधे भेजें**, Cancel।
5. Approve करने पर विद्यार्थी सूची अपने-आप refresh।

## Deploy क्रम (इसी क्रम में)
1. GitHub repo और Supabase का backup लें।
2. Supabase → SQL Editor → `supabase/online-classes.sql` चलाएँ (सिर्फ़ नई table बनती है)।
3. **Edge Function redeploy (पहले, website से पहले)** — इसमें mobile-login और online actions हैं:
   ```bash
   supabase login
   supabase link --project-ref rddnneoeanzbcjyekxli
   supabase functions deploy parent-registration
   ```
4. GitHub repo के root में इस ZIP के सब files upload/commit करें (`index.html`, `parent-approvals.html`, `parent-registration.html`, `sw.js`, `supabase/…`)।
5. 1–2 मिनट बाद site खोलें; footer में **v18** दिखे।

## Login के बाद जाँच
- सभी शिक्षकों के `teachers.phone` में सिर्फ़ 10 अंक हों (बिना +91/space) और कोई दो शिक्षकों का नंबर एक न हो।
- शिक्षक का पुराना session खुला हो तो एक बार Logout → Login करें (नए session में PIN रहता है)।
- Teacher login → ऑनलाइन कक्षा → 1 test class → WhatsApp button → 5 बच्चों के साथ test।
