# JSA — admin link preview aur Add property ki wazeh rehnumai

11 December 2026 · Existing repository: `ranaasad-dev/JSA`

## Is update mein kya hai

Admin mein **Link preview & SEO** kholein. Website link ke liye poster upload/replace karein, preview dekhein, phir **Publish changes** dabayein. Har poster badalne par GitHub mein code badalne ki zaroorat nahin hogi, jab yeh one-time update Netlify par deploy ho jaye.

Yeh poori website ke link ka sharing poster hai. Har property ke liye alag automatic social preview is update ka hissa nahin hai. Existing property poster, unique reference, search aur WhatsApp enquiry apna kaam karte rahenge.

## Pehli baar install aur publish

1. `JSA-share-preview-update.zip` aur `Install-JSA-share-preview-update.cmd` download karein.
2. Installer CMD open karein. File picker mein downloaded ZIP select karein. Folder picker mein **existing** `D:\downloadaj\Chachu irfan\JSA-Live-Check` select karein.
3. Installer current files check karega, GitHub main se fast-forward karega, affected code ka backup banayega aur sirf update files stage karega.
4. Agar manual-reference update pehle install hai to sirf naya update lagega. Agar woh abhi install nahin hai, compatible purane code par manual-reference aur naya update ek saath lagega. Uncommitted tracked changes par installer rukega; unhein andha-dhund delete/reset na karein.
5. Success ke baad CMD mein:

```bat
cd /d "D:\downloadaj\Chachu irfan\JSA-Live-Check"
git --no-pager diff --cached --stat
git commit -m "Manage sharing preview from admin and explain draft recovery"
git push origin main
```

6. Connected Netlify deployment **Published** hone dein. Admin ko ek baar `Ctrl + F5` se reload karein. Mobile par tab dobara kholein.

Is update ke liye Supabase SQL chalana, naya database banana ya reference counter reset karna zaroori nahin. Installer khud commit, push ya database mein tabdeeli nahin karta.

## Har dafa sharing poster badalne ka tareeqa

1. Admin login karein → menu/search se **Link preview & SEO** kholein.
2. **Upload / replace poster** se JPG, PNG ya WebP select karein. File 20 MB se kam aur decoded image 32 megapixels tak ho. Badi image export ko chhota karke dobara upload karein.
3. Website poora poster 1200 × 630 JPEG mein fit karegi. Portrait ya square poster ki sides par khaali jagah aa sakti hai; likha hua text crop nahin kiya jata. Mobile sharing ke liye saada, bara title zyada parhne layak hoga.
4. Zaroorat ho to **Title & description** khol kar English/Urdu lafz edit karein.
5. Sticky **Publish changes** dabayein. Sirf upload karne se live setting nahin badalti.
6. **Check published preview** dabayein. Yeh public page ke server HTML se saved poster check karta hai. Purana code, fallback response ya different saved image mile to error dikhata hai; jhooti success nahin dikhata.
7. **Copy website link** se link copy karke share karein.

Naya upload alag file URL leta hai. Purana poster successful Publish ke baad existing media reference checks ke mutabiq remove hota hai: agar kisi aur current field/draft mein use ho raha ho to usay delete nahin kiya jata. Upload ya Publish fail ho to purani live setting rehti hai. Purani WhatsApp/Facebook chats ke cards apne cache se aa sakte hain; unhein website force se refresh nahin kar sakti. Facebook par [Sharing Debugger](https://developers.facebook.com/tools/debug/) se dobara scrape karwa sakte hain. Admin check ka pass hona server output ki tasdeeq hai, purani chat ki refresh ki guarantee nahin.

## Add property kab rukta tha — aur ab kya hoga

Aap ne confirm kiya ke **Restore draft** dabane se Add property chal gaya. Wajah yeh thi ke browser mein purana unsaved local draft tha. Editor usay bachane ke liye locked tha, magar Add button active jaisa dikh raha tha.

Ab pending recovery mein Add button wazeh disabled hoga. Sticky action bar mein wajah aur **Review saved draft / محفوظ مسودہ دیکھیں** hoga. Isay dabane par asal recovery options saamne aayenge:

- **Restore draft:** pehle wala kaam wapas lein; apne aap public nahin hota.
- **Download draft:** backup rakh lein.
- **Discard saved recovery:** sirf jab us draft ki zaroorat na ho; confirmation ke baad local recovery hatti hai, published property nahin.
- Agar website kisi aur tab/device se badal chuki ho to **Recover individual drafts only** use hota hai; purani website settings nayi settings par overwrite nahin hotin.

Upload/save ke dauran Add temporarily disabled hoga aur wait message rahega. Operation mukammal hone par button phir khul jayega. Review ka button locked editor ke bahar hai, is liye usay click kiya ja sakta hai. Browser cache/storage clear karna routine hal nahin: local drafts kho sakte hain.

## Netlify aur verification

`netlify/edge-functions/share-preview.js` sirf preview/crawler requests aur explicit admin check ke liye published sharing settings parhta hai. Ordinary visitor ke liye is function ki koi extra database read nahin. Read fail/timeout ho to static fallback HTML rehta hai. Function mein koi write ya admin secret nahin. Existing Supabase public configuration use hoti hai.

Netlify ki Git deployment se function site ke saath deploy hota hai. GitHub Pages par Edge Function nahin chalta; wahan existing static SEO export workflow available hai. Aap ke current Netlify/Supabase accounts ke usage limits apply rahenge; yeh unlimited hosting ka waada nahin.

Deploy ke baad yeh chaar kaam check karein: admin startup, Add/Restore, poster Publish, aur **Check published preview**. Missing-deployment/fallback message aaye to uski screenshot aur Netlify deploy result dekhein; us halat mein preview active samajh kar ignore na karein.

Technical sources: [Netlify Edge Functions](https://docs.netlify.com/build/edge-functions/get-started/), [declarations](https://docs.netlify.com/build/edge-functions/declarations/), [Meta sharing markup and debugger](https://developers.facebook.com/documentation/sharing/webmasters).
