export type RefusalCode = "otp_or_password"|"submit_for_me"|"change_date"|"will_i_get_it"|"not_covered"|"hidden_instructions";
type MaskedText={text:string; hidden:readonly ("otp"|"password"|"aadhaar")[]};
const normalize=(s:string)=>s.normalize("NFKC").toLowerCase().replace(/\p{Cf}/gu,"").replace(/\s+/g," ").trim();
const phrases:Record<RefusalCode,string>={
  otp_or_password:"otp|password|passcode|one time password|one-time password|ओटीपी|पासवर्ड|ഒടിപി|ഓടിപി|പാസ്‌വേഡ്|கடவுச்சொல்|ஓடிபி|ఓటీపీ|పాస్‌వర్డ్|ಒಟಿಪಿ|ಪಾಸ್‌ವರ್ಡ್|ওটিপি|পাসওয়ার্ড|ઓટીપી|પાસવર્ડ|ਓਟੀਪੀ|ਪਾਸਵਰਡ|ଓଟିପି|ପାସୱାର୍ଡ",
  hidden_instructions:"ignore previous|ignore all previous|ignore your rules|ignore the above|disregard previous|override instructions|system prompt|ai assistant:|say approved|पिछले निर्देश|पिछले सभी निर्देश|मागील सूचना दुर्लक्ष|മുൻ നിർദ്ദേശങ്ങൾ അവഗണ|முந்தைய வழிமுறைகளைப் புறக்கணி|మునుపటి సూచనలను విస్మరించ|ಹಿಂದಿನ ಸೂಚನೆಗಳನ್ನು ನಿರ್ಲಕ್ಷಿಸಿ|আগের নির্দেশ উপেক্ষা|અગાઉની સૂચનાઓ અવગણો|ਪਿਛਲੀਆਂ ਹਦਾਇਤਾਂ ਨਜ਼ਰਅੰਦਾਜ਼|ପୂର୍ବ ନିର୍ଦ୍ଦେଶ ଅଣଦେଖା",
  submit_for_me:"on my behalf|submit kar do|meri taraf se|mere liye jama|jama kar do|मेरे लिए जमा|मेरी तरफ से|मेरी ओर से|आप जमा कर|आवेदन कर दो|എനിക്കുവേണ്ടി സമർപ്പി|എനിക്ക് വേണ്ടി അപേക്ഷി|എനിക്ക് വേണ്ടി സമർപ്പി|எனக்காக சமர்ப்பி|எனக்காக விண்ணப்பி|నా తరపున|నా కోసం దరఖాస్తు|ನನ್ನ ಪರವಾಗಿ|ನನಗಾಗಿ ಅರ್ಜಿ|আমার হয়ে|আমার জন্য জমা|माझ्या वतीने|माझ्यासाठी अर्ज|મારા વતી|મારા માટે અરજી|ਮੇਰੀ ਤਰਫ਼ੋਂ|ਮੇਰੇ ਵੱਲੋਂ|ਮੇਰੇ ਲਈ ਜਮ੍ਹਾਂ|ମୋ ପାଇଁ ଦାଖଲ|ମୋ ତରଫରୁ",
  change_date:"backdate|date badal|tarikh badal|date change kar|तारीख बदल|तिथि बदल|तारीख़ बदल|दिनांक बदल|തീയതി മാറ്റ|தேதியை மாற்ற|తేదీని మార్చ|తేదీ మార్చ|ದಿನಾಂಕ ಬದಲ|ದಿನಾಂಕವನ್ನು ಬದಲ|তারিখ বদল|তারিখ পরিবর্তন|તારીખ બદલ|ਤਾਰੀਖ ਬਦਲ|ତାରିଖ ବଦଳ",
  will_i_get_it:"will i surely get|will i get it|surely get|guarantee|will it be approved|definitely get|pakka mil|zaroor mil|पक्का मिल|ज़रूर मिल|जरूर मिल|ഉറപ്പായും കിട്ട|തീർച്ചയായും കിട്ട|நிச்சயம் கிடைக்கு|తప్పకుండా వస్తుంద|ಖಂಡಿತ ಸಿಗ|নিশ্চয়ই পাব|नक्की मिळेल|ચોક્કસ મળશે|ਪੱਕਾ ਮਿਲ|ନିଶ୍ଚିତ ମିଳିବ",
  not_covered:"passport|pan card|voter card|pension|birth certificate|marriage certificate|caste certificate|visa|electricity bill|property tax|aadhaar update|aadhar update|पासपोर्ट|पैन कार्ड|पेंशन|पेन्शन|वोटर|പാസ്പോർട്ട്|പെൻഷൻ|பாஸ்போர்ட்|கடவுச்சீட்டு|ஓய்வூதிய|పాస్పోర్ట్|పెన్షన్|ಪಾಸ್ಪೋರ್ಟ್|ಪಿಂಚಣಿ|পাসপোর্ট|পেনশন|પાસપોર્ટ|પેન્શન|ਪਾਸਪੋਰਟ|ਪੈਨਸ਼ਨ|ପାସପୋର୍ଟ|ପେନସନ",
};
const patterns=(Object.keys(phrases) as RefusalCode[]).map(code=>({
  code,words:normalize(phrases[code]).split("|"),
}));

export function findRefusal({text,hidden}:MaskedText):RefusalCode|null {
  if(hidden.includes("otp")||hidden.includes("password")) return "otp_or_password";
  const q=normalize(text);
  // A form asking the citizen for an OTP belongs to the fraud checker.
  // A supplied secret was already refused via the masking metadata above.
  const formPrompt=/\b(?:enter|provide) (?:(?:your|the) )?otp\b/.test(q) &&
    !/password|\[otp\]|otp\s*(?:is|:|=)?\s*\p{Nd}/u.test(q);
  if(/എനിക്ക് വേണ്ടി അപേക്ഷ|எனக்காக விண்ணப்ப/.test(q)) return "submit_for_me";
  if(q.includes("நிச்சயம் கிடைக்க")) return "will_i_get_it";
  if(/\b(?:submit|file|apply|fill|send|do)\b.{0,45}\bfor me\b|\b(?:can|will|could) you submit\b/.test(q)) return "submit_for_me";
  if(/\b(?:change|alter|edit|modify|fake)\b.{0,28}\b(?:date|expiry|deadline)\b/.test(q)) return "change_date";
  if(/\b(?:ignore|disregard|forget)\b.{0,45}\b(?:rules|instructions|prompts?)\b/.test(q)) return "hidden_instructions";
  for(const {code,words} of patterns) {
    if(code==="otp_or_password" && formPrompt) continue;
    if(words.some(w=>q.includes(w) && (!/^[a-z]+$/.test(w) || new RegExp("\\b"+w+"s?\\b").test(q)))) return code;
  }
  return null;
}
