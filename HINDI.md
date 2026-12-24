# FramePilot को अपने AI असिस्टेंट से जोड़ें

[ZIP डाउनलोड करें](https://github.com/hemantlohar388/framepilot-mcp/archive/refs/heads/main.zip) · [विस्तृत गाइड](CONNECT.md)

1. कंप्यूटर पर [Node.js 22+](https://nodejs.org/), [Google Chrome](https://www.google.com/chrome/) और [FFmpeg व ffprobe](https://ffmpeg.org/download.html) इंस्टॉल करें।
2. ZIP को एक स्थायी फ़ोल्डर में निकालें। Windows पर **Connect FramePilot.cmd** और Mac पर **Connect FramePilot.command** खोलें। दूसरा तरीका है कि उसी फ़ोल्डर में टर्मिनल खोलकर `node scripts/connect.mjs` चलाएँ।
3. अपना ऐप चुनें। 1 ChatGPT Desktop (लोकल Codex होस्ट), 2 Codex, 3 Claude Desktop, 4 Claude Code, 5 Antigravity, 6 ChatGPT Web या 7 सिर्फ़ Studio। प्रस्तावित बदलाव पढ़कर ही **y** दबाएँ।
4. Chrome की अलग विंडो में अपने Google खाते से लॉग इन करें और Flow प्रोजेक्ट खोलें। ऐप को दोबारा खोलकर असिस्टेंट से कहें, “flow_status से कनेक्शन चेक करो। अभी कोई वीडियो मत बनाना।”

**ChatGPT Web** के लिए [Secure MCP Tunnel](CONNECT.md#chatgpt-web) और खाते की अनुमति चाहिए। GitHub लिंक पेस्ट करने भर से कनेक्शन नहीं बनेगा। अपना पासवर्ड, API key या Studio का एक्सेस किसी से शेयर न करें।

## अपनी भाषा में वीडियो बनवाएँ

**शॉर्ट वीडियो**

> flow_movie से 20 सेकंड की realistic vertical reel का प्लान बनाओ। सुबह की रोशनी में कुम्हार चाक पर मिट्टी का कप बना रहा है। तीन अलग शॉट रखो। पहले क्रेडिट का अनुमान दिखाओ और मेरी मंज़ूरी का इंतज़ार करो।

**लंबी फ़िल्म**

> पहाड़ों से समुद्र तक नदी की यात्रा पर 5 मिनट की realistic 16:9 डॉक्यूमेंट्री का प्लान बनाओ। 30 अलग शॉट रखो। पहले flow_movie का प्रीव्यू दिखाओ। अभी क्रेडिट खर्च मत करना।

प्लान पसंद आने पर बजट तय करके मंज़ूरी दें। असिस्टेंट से कहें कि वह एक बार ही काम शुरू करे और `flow_wait` से नतीजा ले। कंप्यूटर चालू और वही Flow प्रोजेक्ट खुला रखें। पूरी फ़िल्म आपके कंप्यूटर पर MP4 में सेव होगी। बहुत लंबी फ़िल्म के लिए अलग अध्याय बनाकर Studio के Cut पैनल में जोड़ें। हर यूज़र अपने खाते के क्रेडिट इस्तेमाल करता है।
