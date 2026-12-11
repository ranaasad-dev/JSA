# JSA — Poster ki details se admin form bharna

Date: 11 December 2026. Existing project: `ranaasad-dev/JSA`.
Base checked: `9dbfb4af15b2a251edcf574496ea874bbd6a608a`.

## Is update mein kya hai?

Properties & gallery ke **Add property → Details** mein **Paste property details / پراپرٹی کی تفصیلات پیسٹ کریں** ka option hai. Aap aik property ka asal, verified text paste karte hain. System pehchani hui details ka preview dikhata hai. Aap chuni hui details **usi local draft** mein shamil karte hain.

Yeh text ki madad se form bharne ki sahulat hai. Yeh image OCR nahin hai. Poster ki tasveer se khud numbers ya text nahin parhta. Tasveer pehle ki tarah **Poster** tab se upload hoti hai. Is update ke liye naya account, API key, paid AI service, SQL ya database migration nahin chahiye.

## Sab se asaan rozana tareeqa

1. Poster banwate waqt us ki asal details ka text bhi sambhal kar rakhein.
2. Admin mein **Properties & gallery → Add property** kholein.
3. **Paste property details** kholein aur aik property ka text paste karein.
4. **Find details / تفصیلات تلاش کریں** dabayein.
5. Har suggestion ka source aur pehle se bhari hui value dekhein. Jo chahiye, us ka checkbox select karein.
6. **Use selected details in this draft** dabayein.
7. Title, Location, Price & area aur category ke relevant fields dekh lein. Jo detail identify nahin hui, woh apne field mein khud likhein.
8. **Poster** tab mein poster upload karein. AI artwork ho to Details mein us ka visual type bhi sahi select karein.
9. **Review** par current availability aur baqi details check karein. **Apply to website changes** ke baad **Publish changes** karein.

Preview ya details merge karne se JEA number consume nahin hota. Naye draft ko official reference successful Apply par milta hai. Publish us listing ko website par bhejta hai. Aik hi draft mein dobara text analyze karne se doosri property nahin banti.

## Likhnay ka namoona

Har baat alag line mein likhne se suggestions samajhna aur verify karna asaan hota hai. Neeche user ke diye petrol pump poster ki information ka example hai; publication se pehle current details tasdeeq karein:

```text
Title: Petrol pump in Pattoki
Category: Petrol pump
For sale
Location: Pattoki
Demand: 6 Cr
Land: 62 Marla
Brand: Vital
Tyre shop: yes
Tuck shop: yes
```

Is example ka `6 Cr` = PKR `60,000,000`, aur `62 Marla` = `landArea: 62`, `landUnit: marla` hai. Marla ke square feet ka standard is text se tay nahin hota; woh alag verify karein.

Us poster par Petrol 1800 aur Diesel 600 tha, lekin unit wazeh nahin thi. Sirf yeh numbers dekh kar litres/day na maan lein. Unit aur period confirm hon to likhein, misal ke taur par `Petrol: 1800 litres/day`. Unit maloom na ho to field khali chhorein aur pehle tasdeeq karein.

Urdu example:

```text
عنوان: پتوکی میں پٹرول پمپ
قسم: پٹرول پمپ
برائے فروخت
شہر: پتوکی
قیمت: ۶ کروڑ
رقبہ: ۶۲ مرلہ
برانڈ: Vital
```

English aur Urdu labels, Urdu/Arabic digits aur kuch aam Roman Urdu spellings supported hain. Har spelling, jumla ya design brief ko samajhne ka dawa nahin hai. Text ke format ka namoona admin mein bhi maujood hai.

## Mukhtalif property types

Category website ki enabled category list se match hoti hai. Ghar, plot, farmhouse, zaraai zameen, petrol pump aur baqi configured categories isi editor mein rehti hain. Selected category ke known fields hi suggest hote hain. Custom fields mein exact configured label aur wazeh value likhna behtar hai.

Ghar ke liye bedrooms/bathrooms; farmhouse ke liye boundary wall ya sheds ki confirmed tadaad; petrol pump ke liye brand, confirmed daily quantities aur shops jaise relevant fields use ho sakte hain. `Kamray tayyar hain` se kamron ki tadaad ya `Sheds tayyar hain` se sheds ki tadaad invent nahin hoti. Unstructured description aap khud Description mein add kar sakte hain.

## Purani details badalne par kya hoga?

- Pehle se bhari hui conflicting value default se replace nahin hoti. Preview mein current value dikhayegi; us row ko select karne par replacement hoga.
- Price, rate aur price basis aik group mein badalte hain. Aik naya per-acre rate purani total demand ke saath ghalat mix nahin kiya jata.
- Area number aur area unit saath merge hote hain.
- Monthly/yearly rent ka rate select karne se pehle Rent ya Lease transaction compatible honi chahiye.
- Category badalne par purani category ke extra fields hon to unhein clear karne ki checkbox confirmation chahiye. Phir selected new-category fields add honge.
- City badalne par purana locality/address ho to pehle clear karne ki confirmation chahiye. Is se naya city aur purana ghair-mutaliq address mix nahin hota.
- Agar preview ke baad source text ya draft change ho, preview dobara banayein.

## Kin baaton ka faisla admin karega?

System current availability, real/photo vs AI illustration, marla standard, business WhatsApp/call number, property reference ya publishing status import nahin karta. `For sale` ka matlab transaction hai; aaj property available hai ya sold, yeh admin confirm karega.

Unknown price/area, multiple sizes, unclear rates, conflicting locations, missing units aur similar cases mein suggestion omit ya warning di jati hai. Har number ko form mein bharna zaroori nahin; sirf verified detail likhein. Search ke numeric filters ke liye verified numeric price/area hi kaam aayega.

Property location ke liye explicit `Location:` ya `City:` use karein. Footer par office address property ka address nahin maana jata. Aik general advertisement mein kai plots ke sizes hon to use aik single property mein mix na karein; relevant separate listings ya existing Advertisements section use karein.

## Draft aur privacy

Original pasted text `draft.intake.source` mein rehta hai, property record mein nahin. Local recovery/backup is text ko rakh sakti hai. Apply ke waqt source public description ya published content mein copy nahin hota. Existing browser-local drafts ka scope wahi hai: doosre phone/browser par yeh source tab tak nahin hoga jab tak aap apna recovery backup istemal na karein.

Helper kholna, parse karna, suggestions select karna aur merge karna database publish nahin karte. Existing Apply/Publish validation aur admin permissions waise hi use hote hain.

## Install aur GitHub

1. Supplied ZIP aur **Install-JSA-poster-details-update.cmd** download karein.
2. CMD file run karein. Pehle downloaded ZIP choose karein; us ke naam mein `(1)` ho to bhi picker se sahi file choose ho sakti hai.
3. Folder picker mein apna existing Git repository choose karein:
   `D:\downloadaj\Chachu irfan\JSA-Live-Check`
4. Installer origin/branch/checks karta hai, latest `main` fast-forward karta hai, affected source files ka sibling backup banata hai aur sirf listed changes stage karta hai.
5. Success ke baad CMD mein:

```bat
cd /d "D:\downloadaj\Chachu irfan\JSA-Live-Check"
git --no-pager diff --cached --stat
git commit -m "Add reviewed property details intake for admin"
git push origin main
```

Existing Netlify Git deployment successful hone ke baad admin page refresh karein. Agar purana interface cache mein ho to desktop par `Ctrl+Shift+R` karein. Code push assistant ne nahin kiya; yeh commands aap ke clone se run hongi.

Uncommitted tracked changes, patch conflict, ghalat repository, branch ya new-file collision par installer rukta hai. Existing work delete/reset/force-push na karein; error ka screenshot share karein. Installer khud commit, push, database migration ya image deletion nahin karta.

## Update ke baad chhota sa check

- Aik naya draft khol kar sample details analyze karein. Current public site badalni nahin chahiye.
- Preview check karke details merge karein; draft ki tadaad same rahe aur reference Apply se pehle pending rahe.
- Poster upload aur manual review ke baad hi Apply karein. Actual listing tayyar ho tab Publish karein.
- English/Urdu aur mobile par helper close/open karke Save, Apply aur Back dekhein.

Technical verification: `docs/POSTER-DETAILS-VERIFICATION.md`.
