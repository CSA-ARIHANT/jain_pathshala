# Jain Pathshala v19 — Deploy Guide

## क्या बदला
1. **ऑफलाइन / ऑनलाइन विद्यार्थी अलग** — विद्यार्थी सूची (Admin व Teacher) में दो अलग तालिकाएँ + फ़िल्टर (सभी / ऑफलाइन / ऑनलाइन)। उपस्थिति व रेटिंग की सूची में भी पहले ऑफलाइन, फिर ऑनलाइन (अलग heading व अलग क्रम-संख्या)। ऑनलाइन प्रवेश आवेदन Approve होने पर विद्यार्थी अपने-आप "ऑनलाइन" बनता है; Admin/Teacher द्वारा जोड़ा गया "ऑफलाइन"।
2. **हटाने का अधिकार केवल Admin** — Teacher की सूची से 🗑️ हटा दिया गया। Admin की सूची में अब ✏️ संपादन, ⏸ Inactive और 🗑️ हटाना तीनों हैं।
3. **Teacher केवल एक बार संपादन** — Teacher के सहेजते ही रिकॉर्ड 🔒 Lock हो जाता है। Admin सूची में 🔓 Unlock दबाए तो Teacher फिर एक बार संपादित कर सकता है। Admin का अपना संपादन कभी Lock नहीं होता।

## Deploy क्रम (इसी क्रम में)
1. GitHub repo और Supabase (students table) का backup/CSV लें।
2. Supabase → SQL Editor → `supabase/student-source-lock.sql` चलाएँ। यह `students` में 2 नए column (`source`, `edit_locked`) जोड़ता है, पुराने ऑनलाइन-स्वीकृत विद्यार्थियों को "ऑनलाइन" चिह्नित करता है और Approve function अपडेट करता है।
3. इस ZIP के files GitHub repo में upload/commit करें (`index.html`, `sw.js`, `supabase/…`)। Edge Function दोबारा deploy करने की ज़रूरत नहीं।
4. 1–2 मिनट बाद site खोलें; footer में **v19** दिखे।

## जाँच
- Admin → विद्यार्थी: दो अलग सूचियाँ और 🗑️/🔓 बटन दिखें।
- Teacher → किसी विद्यार्थी को ✏️ से बदलें → सहेजें → बटन "🔒 Locked" हो जाए।
- Admin → 🔓 Unlock → Teacher को फिर ✏️ दिखे।
- एक test आवेदन Approve करें → विद्यार्थी "ऑनलाइन" सूची में आए।

## ध्यान दें
यह साइट सीधे Supabase से बात करती है (anon key), इसलिए Lock/Delete की रोक अभी ऐप के भीतर है। सामान्य उपयोग में पूरी तरह काम करती है, पर कोई तकनीकी व्यक्ति browser से सीधे database को call करे तो रोक नहीं पाएगी। पूरी सुरक्षा के लिए student बदलाव Edge Function के रास्ते करने होंगे — चाहें तो अगला कदम बन सकता है।
