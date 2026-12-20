# Jain Pathshala – Online Class Setup (Hindi)

यह बदलाव मौजूदा वेबसाइट में अलग Online Class Module जोड़ता है। मौजूदा Student, Attendance, Teacher और Parent Registration data/table को बदलता या हटाता नहीं है।

## प्रकाशित करने से पहले

1. GitHub repository का पूरा backup लें।
2. Supabase Dashboard से database backup/export रखें।
3. ZIP के अंदर `jain_pathshala-main` folder के contents को अपने GitHub repository के root में update करें।

## Supabase में SQL चलाएँ

1. Supabase Dashboard खोलें।
2. सही project `rddnneoeanzbcjyekxli` चुनें।
3. SQL Editor → New Query खोलें।
4. `supabase/online-classes.sql` की पूरी सामग्री paste करें।
5. Run दबाएँ।
6. `online_classes` table बननी चाहिए। यह नई table है; existing tables पर कोई ALTER/DROP नहीं है।

## Edge Function Update करें

क्योंकि Online Class की Schedule और Cancel requests को server-side PIN verification चाहिए, इसलिए existing `parent-registration` Edge Function को updated code के साथ redeploy करना जरूरी है।

अपने computer पर Supabase CLI से project folder में चलाएँ:

```bash
supabase login
supabase link --project-ref rddnneoeanzbcjyekxli
supabase functions deploy parent-registration
```

`SUPABASE_URL` और `SUPABASE_SERVICE_ROLE_KEY` secrets पहले से configured होने चाहिए। Service Role Key को `config.js`, `index.html` या GitHub में कभी न डालें।

## GitHub Pages पर Publish करें

1. ZIP extract करें।
2. उसके अंदर `jain_pathshala-main` folder खोलें।
3. उसके सभी files/folders (index.html, config.js, supabase folder, etc.) को existing `jain_pathshala` repository के root में upload/commit करें।
4. GitHub Pages deploy होने दें।

## पहली Online Class कैसे बनाएं

1. Jain Pathshala website खोलें।
2. Teacher Login करें।
3. Sidebar में **ऑनलाइन कक्षा** खोलें।
4. (PIN दोबारा नहीं माँगा जाएगा — Login वाला PIN ही उपयोग होता है।)
5. कक्षा का नाम, दिनांक, समय और अवधि चुनकर Schedule करें।
6. **Copy Link** दबाकर link अभिभावकों/विद्यार्थियों को WhatsApp पर भेजें।
7. Teacher को सबसे पहले Jitsi room खोलना चाहिए। meet.jit.si पर room बनाने वाले पहले व्यक्ति को host बनने के लिए Google, GitHub या Facebook account से sign in करना पड़ सकता है।
8. Teacher के room में आने के बाद विद्यार्थी link से जुड़ें।

## जरूरी सीमाएँ

- शुरुआती Pilot 5 विद्यार्थियों से करें; फिर 15, 30 और अंत में 50 पर test करें।
- Public meet.jit.si service shared capacity पर चलती है; 50 participants की quality/capacity की guarantee नहीं है।
- meet.jit.si पर 9 October 2026 से meeting duration 95 minutes तक सीमित है।
- Meeting link जिसके पास होगा, वह room में प्रवेश की कोशिश कर सकता है। इसे public post न करें; केवल संबंधित परिवारों को भेजें।
- इस पहले version में student-specific login, online attendance, recording और automatic meeting password नहीं हैं।
- इस ZIP को update करने से Supabase या GitHub अपने-आप deploy नहीं होते। ऊपर के SQL, Edge Function और GitHub steps पूरे करना आवश्यक है।
