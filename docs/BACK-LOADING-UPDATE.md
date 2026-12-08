# JSA — Back navigation aur loading update

Yeh chhota update existing **ranaasad-dev/JSA** website ke liye hai. Base commit:
`241a5a43c8f668f6fde653a6c8cb7336443e0b82`.

**Is update ke liye Supabase mein koi SQL dobara nahi chalani.**

## Back button kis tarah kaam karega?

- **Admin:** Back selected editor/list/section ke mutabiq wapas le jata hai.
  Overview ka shortcut seedha admin ke main view par le jata hai.
- **Property editor:** Details, Location, Price, Poster aur Review ke darmiyan
  navigation mein filled values aur local draft ko bachaya jata hai. All properties
  wala button list par lautne ke liye hai.
- **Public website:** Back pehle khula poster, menu ya dialog close karta hai.
  Page level par pehle ki known website screen par lautne ka rasta use hota hai.
- **WhatsApp se direct property link:** Back property list par le jata hai;
  website ka Back button andazay se aapko kisi bahar ki website par nahi bhejta.
- **Home / Overview:** Home par pichhla internal view na ho to Back chhupa rahega.
  Admin ke pehle Overview par Back disabled rahega. Native browser Back apna
  normal exit behaviour rakhta hai.
- **404 page:** Back to Home ka clear link hai.
- **Sign-in / password reset:** Website ya sign-in par lautne ka clear link hai.

**← Back** pichhle view ke liye hai. Existing **↑** button page ke top par scroll
karne ke liye hi rahega.

Admin mein navigation khud se Publish nahi karti. Public changes ke liye apna
kaam review karke Publish changes dabayein. Upload/save chal raha ho to pehle us
ka result aane dein. Private enquiry note mein likha hua text pehle Save karein
ya Cancel se editor band karein; us ke baad doosre section mein jayein.

Property ki bhari hui values existing local drafts mein rehti hain. Feedback
dialog band karne se usi page par likhi hui raye khatam nahi hoti. Kisi doosre
page par jane se pehle browser unsaved feedback ke liye confirmation dikha sakta
hai. Back se koi feedback khud submit nahi hota.

## Loading screen mein kya badla?

Pehle aik external preferences script loader ka HTML banne se pehle browser ko
rok sakti thi. Slow script ya stylesheet ki surat mein sirf background nazar aa
sakta tha. Ab chhota loading interface aur uski zaroori styling page ke shuru
mein hi hain, taa-ke woh network wali scripts/styles ka intezar na karein.

- Clear loading message aur readable light/dark presentation.
- Slow connection ya dependency failure par useful status aur Retry.
- Purana bundled business data dikhakar phir current data se badalne ka tareeqa
  istemal nahi hota.
- Actual content/styles ready hote hi page show hota hai; koi zabardasti ka extra
  loading delay nahi.
- Back/Forward se page kholne par current-data checks aur loading state sambhalte
  hain.

Loading panel system fonts use karta hai, is liye poster pictures ya external
font download hone tak khali screen par intezar nahi karna parta. Asal content
ke liye published data aur zaroori page styles ka ready hona lazmi hai.

Admin mein bhi session/workspace loading panel, Retry aur Back to website ka
rasta hai. Zaroori CSS ya script rukne par blank screen ke bajaye yahi panel
status dikhata hai. Kisi shared poster ki file load na ho to error screen ka
Retry button poster ke neeche dab nahi jata.

Network ya Supabase ki response speed phir bhi waqt le sakti hai. Yeh update blank
screen aur unclear loading ko theek karta hai; har connection ke liye fixed load
time ka wada nahi.

## CMD se update lagana

1. **JSA-back-loading-update.zip** aur **Install-JSA-back-loading-update.cmd**
   download karein.
2. CMD file ko chalayen. ZIP picker mein nayi back/loading ZIP select karein.
3. Folder picker mein existing Git repository select karein:
   `D:\downloadaj\Chachu irfan\JSA-Live-Check`
4. Installer purani affected code files ka backup banayega aur sirf update files
   apply/stage karega. Pending tracked changes ya conflicting files hon to
   overwrite karne ke bajaye rukega.

CMD file jis folder mein download hui hai, us folder ki File Explorer address
bar mein `cmd` likh kar Enter karein. Phir:

```cmd
call Install-JSA-back-loading-update.cmd
```

**Back and loading update applied** aane par:

```cmd
cd /d "D:\downloadaj\Chachu irfan\JSA-Live-Check"
git diff --cached --stat
git commit -m "Add back navigation and improve loading screens"
git push origin main
```

Commands aik aik karke chalayein. Agar `git diff` ka pager khul jaye to `q`
daba kar bahar aa sakte hain.

Existing Netlify deployment Published hone ke baad public website aur admin
refresh karein. Har poster ya property ko dobara upload karne ki zaroorat nahi.

## Update ke baad chhoti jaanch

1. Admin mein aik property kholein, kuch fields bhar kar steps badlein aur Back
   karein. Values aur draft check karein; phir list aur Overview par wapas aayein.
2. Public property search mein filters lagayein, poster kholein, Back karein aur
   results/scroll position check karein.
3. Direct shared property/ad/profile link se viewer khol kar Back karein.
4. Mobile aur desktop par Urdu/English, dark/light, menu, dialogs aur phone/browser
   Back/Forward check karein.
5. Slow connection par loading message aur error/Retry state dekhein.

Installer khud commit/push/deploy nahi karta. Finished package ki verification
details `BACK-LOADING-VERIFICATION.md` mein hain.
