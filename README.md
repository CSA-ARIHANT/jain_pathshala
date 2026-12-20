# 🙏 जैन पाठशाला (Jain Pathshala)

**श्री अरिहन्त विकास समिति, चन्द्र शेखर आज़ाद नगर, भीलवाड़ा (राजस्थान)** की जैन पाठशाला का प्रबंधन App।
मोबाइल पर App की तरह चलता है (PWA) — Android और iPhone दोनों पर Home Screen में Install किया जा सकता है।

> Management web app for the Jain Pathshala run by Shri Arihant Vikas Samiti, Bhilwara. Static site (GitHub Pages) + Supabase backend. Hindi first, English toggle, dark mode.

---

## ✨ विशेषताएँ

| भूमिका | क्या कर सकते हैं |
|---|---|
| **अभिभावक (Parent)** | बच्चे की उपस्थिति, रेटिंग और मासिक पुरस्कार देखना; नए विद्यार्थी का ऑनलाइन प्रवेश आवेदन; **बच्चे का विवरण सुधारने का अनुरोध** (Admin/Teacher की स्वीकृति के बाद ही लागू) |
| **शिक्षक (Teacher)** | मोबाइल + PIN से लॉगिन; उपस्थिति व रेटिंग भरना (ऑफलाइन / ऑनलाइन चुनकर); विद्यार्थी जोड़ना और हर विद्यार्थी का डेटा **एक बार** संपादित करना (फिर 🔒 Lock); ऑनलाइन कक्षा Schedule करना और WhatsApp पर भेजना; कक्षा की फोटो अपलोड; प्रवेश आवेदन की समीक्षा |
| **प्रशासक (Admin)** | शिक्षक व विद्यार्थी प्रबंधन; **अभिभावक को प्रगति रिपोर्ट की Image (समिति Logo + पंजीयन संख्या सहित) WhatsApp पर भेजना**; 🔓 Unlock; 🗑️ हटाना और 🔀 डुप्लीकेट Merge (केवल Admin); मासिक पुरस्कार चयन; सेटिंग्स / Reset; WhatsApp संदेश; पोस्टर |

अन्य:
- 🏫 / 🌐 / 🏫🌐 **ऑफलाइन, ऑनलाइन, दोनों** — विद्यार्थी व शिक्षक का तरीका हाथ से चुनें या उपस्थिति के हिसाब से अपने-आप तय हो
- 🏆 मासिक पुरस्कार (उपस्थिति + प्रदर्शन) — सभी विद्यार्थी एक रैंकिंग में
- ⚠️ डुप्लीकेट एंट्री की चेतावनी (नया विद्यार्थी / संपादन / आवेदन Approve)
- 📝 ऑनलाइन प्रवेश आवेदन → Admin/Teacher की स्वीकृति के बाद ही सूची में
- 📅 जैन पंचांग link, दैनिक सुविचार, जन्मदिन, कक्षा की फोटो, पुरस्कार विजेता
- 📤 Login से पहले **App शेयर / Install guide** (Android और iPhone के अलग-अलग steps)
- 🌗 हिंदी / English, डार्क मोड, Offline-friendly (Service Worker)

## 🧱 तकनीक

- **Frontend:** एक static site — `index.html` (मुख्य App), `parent-registration.html`, `parent-approvals.html`, `prabhavana.html`, `theme.css`
- **Backend:** [Supabase](https://supabase.com) (Postgres + Edge Functions)
- **Hosting:** GitHub Pages
- **PWA:** `manifest.json`, `sw.js`, `icons/`

## 📁 Files

```
index.html                 मुख्य App (Login, Admin, Teacher, Parent)
parent-registration.html   नए विद्यार्थी का प्रवेश आवेदन (सार्वजनिक)
parent-approvals.html      आवेदन की समीक्षा (Admin/Teacher पैनल में खुलता है)
prabhavana.html            प्रभावना आवंटन सूची
theme.css, logo.png, icons/   Design व icons
manifest.json, sw.js       PWA / Service Worker
config.js                  Supabase URL + publishable key
supabase/
  parent-registration.sql  प्रवेश आवेदन table + Approve function + login guard
  online-classes.sql       ऑनलाइन कक्षा table
  student-source-lock.sql  ऑफलाइन/ऑनलाइन स्रोत + शिक्षक के एक बार संपादन का Lock
  student-mode.sql         ऑफलाइन / ऑनलाइन / दोनों (विद्यार्थी, शिक्षक, उपस्थिति)
  student-update-requests.sql  अभिभावक के विवरण-सुधार अनुरोध table + Approve function (v23)
  functions/parent-registration/index.ts   Edge Function
DEPLOY-*.md, *-SETUP*.md   Deploy व setup guides (हिंदी)
```

## 🚀 Deploy / Update कैसे करें

1. GitHub repo और Supabase (tables का CSV) का **backup** लें।
2. Supabase → SQL Editor में `supabase/` की SQL files **क्रम से** चलाएँ (नई release के `DEPLOY-*.md` में बताया क्रम)।
3. अगर `supabase/functions/` बदला हो तो:
   ```bash
   supabase login
   supabase link --project-ref <आपका-project-ref>
   supabase functions deploy parent-registration
   ```
4. नई files GitHub में upload/commit करें (repo के root में)।
5. 1–2 मिनट बाद site खोलें; पृष्ठ के नीचे version (जैसे **v23**) देखें।

`sw.js` में `VERSION` हर release पर बढ़ाएँ ताकि users को अपने-आप नया version मिले।

## 📲 Phone में Install करें

**Android:** Chrome में link खोलें → ⋮ → *Install app / Add to Home screen* → *Install*.

**iPhone:** link केवल **Safari** में खोलें → Share ⬆️ → *Add to Home Screen* → *Add*.

(App के अंदर भी Login से पहले "📤 App शेयर करें" बटन में यही steps और WhatsApp पर भेजने की सुविधा है।)

## 🔐 सुरक्षा पर ध्यान

- `config.js` में केवल Supabase का **publishable (anon)** key रखें। **Service Role key कभी** GitHub, `index.html` या `config.js` में न डालें — वह केवल Edge Function के secrets में रहती है।
- Admin/Teacher PIN की जाँच Edge Function में होती है, और गलत PIN पर IP-आधारित रोक (10 मिनट / 24 घंटे) लगती है।
- विद्यार्थी का Lock / Delete / Merge के नियम अभी App के भीतर लागू हैं। इन्हें सीधे database call से भी रोकने के लिए Supabase RLS policies या Edge Function के रास्ते बदलाव चाहिए।
- विद्यार्थियों व अभिभावकों का निजी डेटा (नाम, मोबाइल, पता) है — repo में कोई CSV/backup commit न करें।

## 🛠️ ज़रूरी सावधानियाँ

- हर बड़े बदलाव से पहले Supabase का backup लें।
- Online class (Jitsi) का link केवल पाठशाला के परिवारों के साथ साझा करें।

---

🙏 *ज्ञान • संस्कार • सेवा* — श्री अरिहन्त विकास समिति, 7-H-15, चन्द्र शेखर आज़ाद नगर, भीलवाड़ा (राज.) 311001
