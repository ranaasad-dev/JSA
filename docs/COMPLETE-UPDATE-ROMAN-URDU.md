# JSA complete update — istemal aur installation

**Tareekh: 8 December 2026**

Yeh update aapki maujooda **ranaasad-dev/JSA** repository aur usi Supabase project
ke liye hai. Website ka address **https://jsa-properties.netlify.app/** hai.
Maujooda business content, admin account aur uploaded branding ko nayi example
properties se replace nahi kiya gaya. Test posters sirf local tests mein hain.

## 1. Pehle yeh samajh lein

Website par do alag kaam hain:

- **Code update:** naya feature lagane ke liye yeh package apply karke GitHub push
  karein. Aapki existing Netlify Git integration us commit ko deploy karegi.
- **Roz ka business kaam:** property/poster, price, status, logo, profile aur
  settings admin se manage karein. Har poster, Like ya review ke liye GitHub push
  karna zaroori nahi.

Yeh package tested code hai. Assistant ne live database mein SQL run, GitHub push
ya live deployment nahi ki. Neeche diye gaye installation steps abhi karne hain.

## 2. Installation — aik martaba

### A. Backup aur database setup

1. Maujooda admin se current content ka **Backup** download kar lein. Original
   photos/posters bhi apne paas rakhein. Installer ka source backup sirf changed
   code files ka hai; woh database/image backup nahi.
2. Supabase mein **wahi existing project** kholein jo abhi website chala raha hai.
3. **SQL Editor → New query** mein supplied
   **SUPABASE-COMPLETE-UPDATE.sql** ki poori file paste karke **Run** karein.
4. Agar SQL error aaye, us error ko resolve karein. Sirf aadhi query copy na karein.
   Yeh setup aik transaction mein hai, aur dobara chalane par pehle se jama Likes,
   reviews aur reports ko reset nahi karta.

**Is update ke liye ADMIN-SETUP.sql dobara nahi chalani.**
FEEDBACK-SETUP.sql aur ENGAGEMENT-SETUP.sql reference ke liye hain; combined file
chalane ke baad teeno files ko alag alag chalana zaroori nahi.

### B. ZIP ki location ki pareshani ke baghair update lagayein

1. **JSA-complete-update.zip** aur **Install-JSA-complete-update.cmd** download
   karein. Inka aik hi folder mein hona zaroori nahi.
2. CMD file ko open karein. File picker mein downloaded
   **JSA-complete-update.zip** select karein.
3. Agle folder picker mein apna existing Git folder select karein:

   `D:\downloadaj\Chachu irfan\JSA-Live-Check`

4. Installer GitHub origin aur `main` branch check karega, current changes check
   karega, `origin/main` se fast-forward update lega, patch check karega, affected
   purani files ka sibling folder mein backup banayega, phir sirf update files
   apply aur stage karega.
5. **Complete update applied** aane par neeche ki commands chalayein.

Installer khud commit, push, database setup ya media deletion nahi karta. Local
tracked changes, conflicting new files ya patch mismatch ho to rukta hai. Aisi
surat mein `git reset --hard` ya force-push na karein; pehle error aur apni changes
review karein.

CMD ke andar se launcher chalana ho to `call ` likhein, phir downloaded CMD file
ka quoted full path dein. Misal, agar Windows Downloads mein hai:

```cmd
call "%USERPROFILE%\Downloads\Install-JSA-complete-update.cmd"
```

File kahin aur download hui ho to usi jagah ka path dein. Launcher ka ZIP picker
khud asal ZIP select karwata hai; purani tarah ghalat folder mein `Expand-Archive`
dobara chalane ki zaroorat nahi.

Alternative: ZIP extract karke us ke **JSA-complete-update** folder ke andar
**INSTALL.cmd** chala sakte hain. Yeh bhi existing Git folder select karwata hai.

### C. Review, commit aur push

Installer successful hone ke baad CMD mein, aik command aik martaba:

```cmd
cd /d "D:\downloadaj\Chachu irfan\JSA-Live-Check"
```

```cmd
git diff --cached --stat
```

```cmd
git commit -m "Improve property catalogue, posters and customer experience"
```

```cmd
git push origin main
```

Push successful hone par Netlify mein isi commit ka **Published** deploy check
karein. Public website aur admin dobara open karein. Agar browser mein purane
code ka page abhi khula hai to aik baar refresh karein.

## 3. Admin mein property/poster add karna

**Properties & gallery → Add property** kholein. Ab poori lambi list ke saare
forms aik saath khulne ke bajaye selected property ka editor khulta hai.

| Hissa | Kya bharna hai |
| --- | --- |
| Title / details | Samajh aane wala title, category, Available ya Sold, Sale/Rent/Lease |
| Location | Punjab city ki suggestion, phir locality/area; zaroorat par apna naam |
| Price | PKR, Lakh ya Crore; poori price ya per-acre/per-marla/month/year ki basis |
| Area | Raqba aur unit; Marla/Kanal conversion ke liye us property ki marla convention |
| Poster/photos | Asal uploaded poster, cover photo aur zaroorat ke mutabiq extra images |
| Category details | Sirf is category se mutalliq fields, jaise rooms, frontage, fuel sales |

**Price aur raqba structured fields mein lazmi likhein agar aap chahte hain ke
numeric search mein woh match hon.** Poster par likhi hui price ko website
automatically parh kar database mein nahi dalti. Poster ki details aur form ke
facts milane ki zimmedari admin ki hai.

Misaal: petrol pump ka demand **6 Crore** ho to price mein `6`, unit mein `Crore`
select karein. Website usay `60,000,000 PKR` ke taur par compare karegi. Raqba
`62` aur unit `Marla` ho sakta hai. Daily petrol sale `1800` likhne ke saath uski
**asal unit confirm karein**; litres ya koi aur unit poster se andaza laga kar
save na karein.

Farmhouse ke liye category **Farmhouse**, area **80 Marla**, boundary wall,
rooms/sheds aur city/locality alag fields mein rakhein. Exact price maloom na ho
to khali chhorein. Zero ya andazan price na likhein; unknown price budget filter
ka numeric match nahi banti.

**Apply** property ko current admin content mein lagata hai. Public ko dikhane
ke liye upar **Publish changes** karein. Adhoori entry local draft rehti hai aur
Publish ke saath public list mein nahi chali jati. Browser/device ka local draft
cloud backup nahi; zaroori entry complete karke Apply/Publish karein.

## 4. Categories aur dropdowns

16 starter templates hain: Plots, Houses, Shops, Agricultural land, Farmhouse,
Petrol pump, Flats/Apartments, Portions, Commercial plots, Offices,
Plazas/Buildings, Warehouses, Factories, Workshops, Dairy/Poultry aur Other.

**Property categories** mein admin naam, order, availability aur optional fields
manage kar sakta hai. Nayi category aur uske fields bhi add ho sakte hain.
Checkbox, number, selection, text aur unit-wali quantity alag input types hain.
Har field ko zabardasti dropdown nahi banaya gaya: exact price/raqba number hain,
jabke city/category/status/unit searchable list ya selection hain.

City suggestions mein **277 Punjab/service-area entries** shamil hain. Changa
Manga aur aapke qareebi service areas ko tarjeeh milti hai. Yeh har gaon/gali ki
mukammal directory nahi; missing locality admin apni entry se add kar sakta hai.
GeoNames-derived city data ka source aur licence `assets/data/LOCATION-SOURCES.md`
mein diya hai.

Category ko choices se disable karne se uski pehle se saved properties delete ya
hide nahi hotin. Kisi property ko public se hatana ho to uski visibility/status
aur relevant Website controls use karein. Category edit/delete checks linked
properties aur local drafts ko bhi dekhte hain.

## 5. Public search aur mobile poster display

- Phone par **aik row mein aik property card**. Poster apne original ratio mein
  hota hai: landscape chhota, portrait lamba. Har phone par poore posters ki aik
  fixed tadaad ka wada nahi; screen height aur poster shape ke mutabiq farq hoga.
- Poster stretch/crop karke uska text nahi kaata jata. Open/zoom se bara dekha ja
  sakta hai. Cards par title, location, price, raqba aur status art ke bahar bhi
  readable rehte hain.
- **Search** button se filters khulte hain. City/locality, category, status,
  transaction, budget, area aur category-specific options apply ho sakte hain.
- Sort aur compact controls available hain. Viewer se wapas aane par search,
  loaded results aur scroll position bachti hai.
- Property ka WhatsApp button reference, title, location aur link ke saath message
  banata hai. Call click phone dialler kholta hai; website call ke andar ki baat
  nahi dekh sakti.
- Mobile Call lower-left, WhatsApp lower-right ke badge se upar. Urdu/English
  badalne se yeh physical positions palatti nahi. Netlify badge chhupaya nahi gaya.

## 6. Advertisements aur profile albums

**Advertisements** alag page hai: general business posters, announcements aur
promotional art yahan add karein. Zaroorat par ad ko existing property se link
karein. Linked property hidden/delete ho ya uski enquiry off ho to ad usay bypass
karke enquiry nahi karwata. Ads ka text search hota hai; unhein property price/area
search ka substitute na samjhein.

**Profile albums** mein Family, Achievements aur Other highlights ke posters aur
photos add karein. Album, cover, order aur visibility admin se control hoti hai.
Yeh public profile ki galleries hain; visible entries public visitors dekh sakte
hain. Kisi public image ko sirf toggle off karna private-storage permission nahi
banata. Private family material public gallery mein upload na karein.

## 7. Like, feedback aur reports

**Likes:** visitor Like/Unlike kar sakta hai. Same browser token se aik active
Like count hota hai. Yeh verified logon ki ginti nahi; browser reset/dusra device
alag token bana sakta hai. Display count ko admin alag toggle se band kar sakta hai.

**Reviews & feedback:** nayi raye Pending aati hai. Admin approve karega tab public
review nazar aayega, aur public-display consent bhi chahiye. Reject/delete ka
control admin ke paas hai. Login credentials ya visitor phone mangna is feature
ka hissa nahi.

**Reports:** 7/30/90 din ki estimated browser sessions, page views, searches,
zero-result searches, property opens aur WhatsApp/Call clicks. Pakistan time use
hota hai. Data setup ke baad jama hona shuru hoga; purane visits reconstruct nahi
hote. WhatsApp click ka matlab message send hone ki tasdeeq nahi. Ad blockers,
Do Not Track aur offline use se kuch activity count nahi hogi.

## 8. Toggles, themes aur freshness

Naye pages, Like counts, feedback, reports, galleries aur viewers **Website
controls** ke existing toggle system mein hain. Parent page/site off ho to uske
child public controls bhi off rehte hain. Off karne se saved content delete nahi
hota; on karne par preferences rehti hain.

Existing public palettes, dark/light, Urdu/English aur admin navigation barqarar
hain. Text/button contrast ke automated tests aur actual mobile screenshots check
kiye gaye hain. Custom poster ke andar likhe text ka contrast us original image
par depend karta hai; website poster ke colours khud nahi badalti.

Public page pehli load par current server content confirm karke show karta hai.
Visible page background mein takreeban har minute sirf version check karta hai;
badla ho to naya record leta hai. Publish doosre visitor ko foran har millisecond
push nahi hota. Network fail ho to last confirmed page ke saath freshness/retry
notice aata hai. Background failure se poori website blank nahi ki jati.

## 9. Images aur backup

Naye uploads poster/thumbnail sizes mein process hote hain. Media reference scan
properties, ads aur profile galleries ko bhi cover karta hai. Shared image ko
sirf aik jagah se remove karne par uski doosri use ko nazarandaz nahi kiya jata.
Purani `assets/images` files folder mein hone se sab automatically download nahi
hotin; page jis image ko use karega wahi request hoti hai. Referenced files ko
andazay se delete na karein.

Admin backup tools mein **Content + images ZIP** current public-content editor aur
referenced pictures export karta hai. Unfinished local drafts, private feedback,
visitor reports aur separate memorial counters is ZIP ka hissa nahi. Restore
pehle images validate/upload karta hai, phir editor mein content deta hai; review
aur Publish aap karte hain. Existing images khud delete nahi hotin.

Bohat bari library ke liye optional desktop command:

```cmd
py scripts\backup-site.py --help
```

Browser archive ke liye 160 MiB ki had rakhi hai. Desktop script bari image library
ka ZIP bana sakti hai. Supabase ke storage/bandwidth limits phir bhi lagu rahenge;
yeh update unlimited free hosting ka wada nahi.

## 10. WhatsApp share-preview image

Admin mein share image/title/description change karke content publish karna site
ke andar update karta hai. Static social crawlers ke liye exported SEO file ke
saath code metadata bhi update karein:

```cmd
py apply-seo.py jsa-seo.json . --base-url https://jsa-properties.netlify.app/
```

Phir generated HTML, sitemap aur robots changes review/commit/push karein. Is
script mein six public pages shamil hain. Individual property link sahi property
kholega, lekin har property ka alag server-generated social preview is static
update mein nahi. WhatsApp ka cached preview turant badalne ki guarantee nahi.

## 11. Launch ke baad chhoti jaanch

1. Admin login, existing logo/profile/contact aur existing toggles dekhein.
2. Aik asal property ki complete entry, preview, Apply aur Publish karein.
3. Mobile par city/budget/area se usay search karein; detail aur back button check
   karein. WhatsApp mein usi property ka reference aur location dekhein.
4. Like/Unlike karein; test review Pending check karke approve karein; public
   review aur Reports mein nayi activity check karein.
5. Urdu/English, dark/light, menu close aur contact buttons check karein.

Details aur permissions ke liye `docs/LIKES-REVIEWS-REPORTS.md` dekhein. Developer
tests aur unki exact results supplied `VERIFICATION.md` mein hain. Local browser
tests mock auth/uploads use karte hain; production ki final jaanch deployment aur
SQL setup ke baad hi hogi.
