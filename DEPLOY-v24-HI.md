# Jain Pathshala v24 — ऑनलाइन कक्षा सुरक्षा (JaaS)

## क्या नया है
1. **ऑनलाइन कक्षा अब App की अपनी पेज `live-class.html` में** (8x8 JaaS पर, public meet.jit.si पर नहीं)। कक्षा का link पहले जैसा WhatsApp पर भेजा जाता है।
2. **शिक्षक/Admin** — "शिक्षक / Admin" टैब में मोबाइल+PIN से प्रवेश; Google/GitHub Sign-in की ज़रूरत नहीं। शिक्षक अपनी ही कक्षा में आ सकता है (Admin किसी में भी)।
3. **Lobby अपने-आप चालू** — विद्यार्थी तभी अंदर आते हैं जब शिक्षक Admit करे।
4. **विद्यार्थी की सीमाएँ** — माइक/कैमरा बंद से शुरू; Screen-share, participants सूची, Invite के बटन नहीं। शिक्षक के पास: सबकी Video बंद, सबका Mic बंद, Security (Lobby/हटाना)।
5. **⚠️ असामान्य घटना रिपोर्ट** — कक्षा में हर किसी के पास बटन। रिपोर्ट Admin/Teacher के मेनू **"आवेदन, बदलाव व रिपोर्ट"** में सबसे नीचे दिखती है; "देख लिया / बंद करें" से निपटाएँ।
6. कक्षा का समय: विद्यार्थी शुरू होने से 30 मिनट पहले से, समाप्ति के 1 घंटे बाद तक जुड़ सकते हैं; शिक्षक/Admin 2 घंटे पहले से।

> **अभी शामिल नहीं:** वीडियो में अश्लील सामग्री की स्वचालित पहचान/Blur (वह अगला चरण v25 है)। अभी सुरक्षा Lobby + शिक्षक की निगरानी + रिपोर्ट बटन से है।

## JaaS सेटअप (एक बार)
1. https://jaas.8x8.vc → **API keys** → *Add API key* / *Generate API key pair*। **Private key फ़ाइल** डाउनलोड करें और **Key ID** देखें। (पूरा "kid" `vpaas-magic-cookie-xxxxxxxx/yyyyyy` जैसा दिखता है — यही पूरा दें।)
2. Supabase → Project → **Edge Functions → Secrets** में दो secrets जोड़ें:
   - `JAAS_KID` = `vpaas-magic-cookie-xxxxxxxx/yyyyyy`
   - `JAAS_PRIVATE_KEY` = private key फ़ाइल की पूरी सामग्री (`-----BEGIN PRIVATE KEY-----` से `-----END …-----` तक)
   - (वैकल्पिक) `SITE_URL` = आपकी site का पता, जैसे `https://csa-arihant.github.io/jain_pathshala` — न देने पर यही मान लिया जाता है।
   - CLI से: `supabase secrets set JAAS_KID="…"` और `supabase secrets set JAAS_PRIVATE_KEY="$(cat jaas.pk)"`
3. **Private key किसी को न भेजें, GitHub या chat में न डालें।** App ID गुप्त नहीं है, पर private key गुप्त है।

## Deploy क्रम
1. GitHub व Supabase का backup लें।
2. SQL Editor में `supabase/live-class-safety.sql` चलाएँ।
3. ऊपर के JaaS secrets जोड़ें।
4. `supabase functions deploy parent-registration`
5. Files GitHub में upload करें (`live-class.html` नई है; `index.html`, `parent-approvals.html`, `sw.js`, `supabase/…`)।
6. 1–2 मिनट बाद footer में **v24**।

## पहली बार जाँच (ज़रूरी)
- शिक्षक से नई कक्षा Schedule करवाएँ → link खोलें → "शिक्षक / Admin" से प्रवेश → Lobby चालू दिखे।
- दूसरे फ़ोन से link खोलें → "विद्यार्थी" नाम डालकर जाएँ → शिक्षक को Admit का संदेश आए → स्वीकार करें।
- विद्यार्थी फ़ोन से ⚠️ रिपोर्ट दबाएँ → Admin मेनू में रिपोर्ट दिखे।
- ध्यान दें: **पुरानी (v23 से पहले बनी) कक्षाओं के link भी अब नए पेज पर खुलेंगे**; पुराने meet.jit.si link काम करना बंद समझें।

## सीमाएँ
- JaaS Free में लगभग **25 उपयोगकर्ता (उपकरण) प्रति माह** शामिल हैं; शिक्षक भी गिने जाते हैं। सीमा बढ़ने पर JaaS की शर्तें देखें।
- बटन छिपाना interface स्तर की रोक है; Lobby और शिक्षक का Remove असली सुरक्षा हैं। कक्षा में नए नाम पर हमेशा ध्यान दें।
