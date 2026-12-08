# JSA — Admin editor aur reference numbers ki guide

Update: 8 December 2026

Repository: https://github.com/ranaasad-dev/JSA

Admin: https://jsa-properties.netlify.app/admin/index.html

## 1. Is update mein kya theek hua?

- Add Property / Add poster par editor ko header ke neeche munasib jagah khola jata hai. Form ke upar lambi list reh kar buttons ko door nahi dhakelti.
- Property, advertisement aur profile poster edit karte waqt Save draft, Apply aur Publish changes aik hi sticky action bar mein milte hain.
- Back aur Overview bar mein rehte hain. All properties / All posters se list par wapas aa sakte hain.
- Editor ki action bar mein `...` khol kar Reload aur Backup milte hain.
- Naya local property draft Add karne par official JEA number istemal nahi hota. Number complete details successfully Apply karne par milta hai.
- Local drafts, Ready to publish aur Published alag nazar aate hain.
- Purana saved recovery message ho to us par faisla karne tak editing aur Publish rukte hain. Is se purana saved kaam bachate hue naya unsaved kaam kho jane wala raasta band hota hai.

## 2. Pehle JEA-001 se JEA-009 tak numbers kyun barh gaye?

Purana code Add Property dabate hi agla reference reserve karta tha. Us waqt property complete ya public hona zaroori nahi tha.

Is liye JEA-009 dekhne ka matlab yeh nahi ke 9 properties publish ho chuki hain. Kuch local drafts ho sakte hain; kuch numbers pehle reserve ho kar unke drafts hata diye gaye hon. Har skipped number ka alag live database record zaroori nahi hai.

Browser mein asal mein kitne drafts bache hain, woh Local drafts / saved recovery mein dekhna hoga. Update unhein automatically delete ya purani properties ko dobara number nahi deta.

## 3. Naya flow

| Aap kya karte hain | Kya hota hai | Public website par? |
|---|---|---|
| Add Property | Isi browser mein naya local draft khulta hai; official reference abhi nahi milta | Nahi |
| Details bharte hain | Local draft recovery background mein save hoti hai; storage error aaye to usay resolve karein | Nahi |
| Save draft | Isi browser ke draft ki recovery foran save hoti hai | Nahi |
| Apply incomplete / invalid ho | Missing details batayi jaati hain; draft aur reference counter barqarar rehte hain | Nahi |
| Complete property successfully Apply ho | Agla JEA reference assign hota hai; listing Ready to publish banti hai | Abhi nahi |
| Publish changes successful ho | Applied listing online content mein save hoti hai; status Published banta hai | Public visibility ON ho to haan |

Apply current property ko pending website changes mein shamil karta hai. Publish tamam applied website changes ko bhejta hai. Doosre adhoore local drafts us mein shamil nahi hote.

Purana JEA-009 local draft restore ho to uska number wahi rahega. Agar saved counter JEA-010 tak pahunch chuka hai to nayi complete property JEA-010 se aage chalegi. Gaps ko zero karna ya pehle se istemal references ko doosri properties ko dena is update ka hissa nahi hai.

## 4. Purane drafts kahan milenge?

Wohi device, browser profile aur website address kholein jahan kaam kiya tha. Laptop aur phone ke local drafts aapas mein automatic sync nahi hote. Netlify ka address aur GitHub Pages ka address bhi browser storage ke liye alag hain.

### Agar “A saved draft is available” nazar aaye

1. Pehle isi message ka **Download draft** dabayein. Yeh saved recovery ki copy hai.
2. Agar **Restore draft** mile to us se purana kaam editor mein wapas laayein.
3. Agar website us ke baad update ho chuki ho to **Recover individual drafts only** milega. Yeh property/poster drafts laata hai; purani website settings ko current settings par nahi likhta.
4. Phir **Properties & gallery → Local drafts (number)** kholein.
5. Apna draft khol kar continue karein. Har baar naya Add Property dabana zaroori nahi.

Jab tak recovery ka faisla na ho, editor aur Publish temporarily disabled rehte hain. Message ke Restore / Download / Discard buttons kaam karte hain; menu, language aur theme bhi accessible rehte hain.

**Discard saved recovery** sirf tab use karein jab saved local kaam waqai nahi chahiye. Pehle download kar lena behtar hai. Yeh public website ka delete button nahi hai.

### Agar recovery message nahi hai

**Properties & gallery → Local drafts (number)** kholein. Yeh list ke text/category filters clear karke adhoore drafts dikhata hai.

Draft ka title aur saved time dekh kar sahi entry kholein. Ghalti se banaye hue blank draft ko khol kar **Discard draft** se sirf woh entry hata sakte hain. Public property ko delete karne ka kaam alag hai.

Agar browser storage clear ho chuki ho, draft kisi aur browser mein bana ho ya recovery save fail hui ho, to is browser mein woh draft lazmi nahi milega. Available recovery file se hi wapas laaya ja sakta hai. Is update ke liye browser ka site data clear na karein.

## 5. Kaun si cheez kahan store hoti hai?

| Cheez | Jagah |
|---|---|
| Adhoori property/poster details aur pending edits ki recovery | Isi browser ka local storage |
| Upload ki hui poster/image file | Existing Supabase Storage; listing abhi local draft ho tab bhi image upload ho sakti hai |
| Successfully published properties, settings aur reference counter | Existing Supabase online content |
| Website ka HTML, CSS, JavaScript | Existing GitHub JSA repository aur Netlify deployment |

Local draft ko discard karna uploaded image bytes ko automatically delete nahi karta. Image library mein unused media ka apna existing review/delete flow hai. Purani images ko bina usage check ke delete na karein.

Recovery restore karne ke baad **Backup & restore → Download local drafts** se tamam current local drafts ki restore-able JSON file le sakte hain. Top bar ka simple Backup content backup hai; usay local draft backup na samjhein.

## 6. Aik nayi property post karna

1. **Properties & gallery → Add Property**.
2. Details mein title, category, transaction aur availability bharein. AI artwork ho to **AI / illustrative visuals** select karein.
3. **Location** mein pehle city, phir locality/mauza bharein.
4. **Price & area** mein confirmed price, denomination, raqba aur unit bharein. Applicable marla size verify karein.
5. **Poster → Upload poster or photos** se JPG/PNG/WebP upload karein. Upload mukammal hone dein.
6. **Review** mein details check karein.
7. Upar **Apply** dabayein. Successful Apply ke baad reference aur Ready to publish nazar aayega.
8. **Publish changes** dabayein. Success message ka intezar karein.
9. Public website par listing, search aur us property ke WhatsApp message ko check karein.

Sirf image ka text upload karna city/price/area filters ke liye kaafi nahi. Yeh values apne fields mein bhi honi chahiye.

## 7. Windows CMD se update lagana

### Pehle apne browser drafts ki copy lein

Saved recovery message ho to us ka **Download draft** use karein. Warna **Backup & restore → Download local drafts** use karein. Browser data clear na karein.

### Dono downloaded files chahiye

- `JSA-editor-reference-update.zip`
- `Install-JSA-editor-reference-update.cmd`

In dono ko download karein. CMD installer ZIP ko khud file picker se select karwata hai, is liye ZIP ko kisi guessed path se extract karne ki command ki zaroorat nahi.

1. Dono files wale folder ko File Explorer mein kholein.
2. Address bar mein `cmd` likhein aur Enter dabayein.
3. Yeh command chalayein:

```cmd
call Install-JSA-editor-reference-update.cmd
```

4. Pehle downloaded ZIP select karein. Agar browser ne `(1)` naam add kiya ho to bhi sahi ZIP select kar sakte hain.
5. Phir apna EXISTING repository folder select karein:

```text
D:\downloadaj\Chachu irfan\JSA-Live-Check
```

Installer repository aur main branch check karega, GitHub se fast-forward update lega, affected code ka sibling-folder backup banayega aur sirf is update ke files stage karega.

### “Code is ready for your review” ke baad

CMD mein aik aik command chalayein:

```cmd
cd /d "D:\downloadaj\Chachu irfan\JSA-Live-Check"
git --no-pager diff --cached --stat
git commit -m "Fix admin editor scrolling and property reference drafts"
git push origin main
```

Push ke baad existing Netlify deployment complete hone dein. Admin reload karein. Agar saved recovery aaye to upar wala recovery flow use karein.

**Is update ke liye SQL ya naya Supabase project zaroori nahi.** Installer commit, push, database migration, browser draft clearing ya automatic image deletion nahi karta.

### Agar installer ruk jaye

Uncommitted changes ka message aaye to sirf yeh commands chala kar output dekhein:

```cmd
git status --short
git --no-pager diff --stat
git --no-pager diff --cached --stat
```

Apni changes ko review/save kiye baghair reset, force-push ya delete commands na chalayein. Error ka screenshot share karein. Re-running the installer detects an already-applied update without applying it twice.

## 8. Update ke baad chhota check

- Laptop aur phone par Add Property / Add poster khol kar Save draft, Apply, Publish aur Back check karein.
- English aur Urdu dono mein wahi controls readable aur clickable hon.
- Aik adhoora draft bana kar list par wapas aayein; Local drafts se dobara kholein. Reference abhi assign nahi hona chahiye.
- Incomplete Apply par error aaye aur draft rahe; number advance na ho.
- Complete Apply par aik reference mile; Publish se pehle public site par na aaye.
- Publish ke baad public site par real data check karein. Existing listing edit karne par uska reference na badle.

Reference number identity hai, live property count nahi. Status aur list counts se pata chalega kya local draft hai, kya publish hone ke liye tayyar hai aur kya online save ho chuka hai.
