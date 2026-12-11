# JSA — manual aur unique property reference update

Release: 11 December 2026

Repository: https://github.com/ranaasad-dev/JSA

Base: `2d79ac8c12686153428508413c527f2c351c1097`

## Is update mein kya milega?

Nayi property ka reference aap khud likh sakenge. Misal: `001`, `JEA-001` ya `PUMP-001`. Public website mein **Exact reference / مکمل حوالہ نمبر** ka alag filter hoga. Admin ki property list mein bhi reference se search hoga.

Reference sirf us property ki pehchan hai; price, location, category aur poster ki details apne fields mein rahengi. Poster se details nikalne wala pehle ka helper bhi kaam karta rahega.

## Install karne ke liye

1. `JSA-manual-reference-update.zip` aur `Install-JSA-manual-reference-update.cmd` download karein. ZIP ko extract karna zaroori nahin.
2. Apne browser mein admin ka pending kaam ho to **Save draft** karein. Zaroorat ho to **Backup & restore → Download local drafts** bhi karein.
3. Download ki hui CMD file double-click karein. CMD se chalana ho to us file ko Command Prompt mein drag karein aur Enter dabayein.
4. Pehli window mein **JSA-manual-reference-update.zip** select karein.
5. Doosri window mein apna **existing Git project folder** select karein:

   `D:\downloadaj\Chachu irfan\JSA-Live-Check`

6. Installer current GitHub `main` ko check karega, update ke liye source files ka backup banayega aur sirf is update ki files stage karega.
7. Agar green **Code is ready for your review** message aaye, neeche wali commands ek ek karke CMD mein chalayein.

```bat
cd /d "D:\downloadaj\Chachu irfan\JSA-Live-Check"
git --no-pager diff --cached --stat
git commit -m "Add unique manual property references and exact search"
git push origin main
```

Netlify par isi repository ki nayi deploy **Published** ho jaane ke baad admin page dobara kholein. Desktop par `Ctrl+Shift+R` se refresh kar sakte hain. Mobile par purana tab band karke admin link dobara kholein.

**Is update ke liye Supabase SQL chalane, naya database banane ya reference counter reset karne ki zaroorat nahin hai.** Manual `001` automatic counter se alag aapki choice hai; agar woh pehle se reserved nahin to use kar sakte hain.

### Agar installer ruk jaye

- **Uncommitted tracked changes:** apne existing project mein `git status --short` aur `git --no-pager diff --stat` dekhein. Apna pending kaam review/save karein. Error ka screenshot bhej sakte hain; is maslay ke liye `reset --hard` na chalayein.
- **Untracked file collision:** jis file ka naam error mein aaye, uski apni backup copy bana kar review karein. Installer usay overwrite nahin karta.
- **Patch does not apply / repository changed:** error share karein; update ko naye code ke mutabiq adjust karna hoga.
- **Update already present:** same ZIP dobara apply nahin hogi. Installer batayega ke staged changes review karni hain ya code pehle hi maujood hai.

Installer khud commit, push, SQL ya image deletion nahin karta. Sirf affected source files ka sibling backup banta hai; yeh Supabase data ya image library ka backup nahin hota.

## Naya poster/property kaise add karein?

1. Admin → **Properties & gallery → Add property**.
2. **Details / تفصیلات** tab mein sab se upar **Property reference / پراپرٹی کا حوالہ نمبر** mein `001` ya apna doosra code likhein.
3. Reference ke neeche message dekhein. Duplicate ho to doosra reference dein; property ka likha hua draft nahin mitayega.
4. Title, category, location, price/area aur poster ki zaroori details poori karein. Pehle wala poster-details helper bhi use kar sakte hain.
5. **Review → Apply / شامل کریں** karein. Successful Apply par reference us property ke liye fixed ho jayega.
6. **Publish changes / شائع کریں** se property aur uska used-reference record online save hoga.

| Aap kya karte hain | Reference aur property ka behavior |
|---|---|
| Add property kholte hain | Automatic number consume nahin hota |
| Reference type karte hain | Sirf current local draft mein rehta hai |
| Save draft karte hain | Isi browser mein recovery copy; public listing nahin banti |
| Apply mein error aaye | Draft rehta hai; automatic number advance nahin hota |
| Apply successful ho | Property editor ki changes mein shamil; reference fixed |
| Publish changes karein | Listing aur reservation Supabase mein save, public site update |
| Reference field khaali chhor dein | Successful Apply par agla automatic `JEA-...` number milta hai |

Applied property ko dobara edit karte hue price, location, poster aur baqi details badal sakte hain. Reference aur permanent property ID nahin badlenge. **Apply se pehle code achhi tarah check karein.**

## Unique reference ke rules

Naye manual code mein 1–40 English letters, numbers aur darmiyani hyphens use karein. Shuru ke zero preserve hote hain. Urdu/Arabic digits English digits mein aur lowercase letters uppercase mein badal jate hain. Spaces aur mukhtalif dash styles standardize hote hain.

| Example | System ka matlab |
|---|---|
| `001` | Valid; shuru ke zero rehte hain |
| `1` | `001` se alag code |
| `JEA-001`, `jea001`, `JEA 001`, `JEA-۰۰۱` | Ek hi reference maana jayega; duplicate reject hoga |
| `001`, `JEA-001`, `PUMP-001` | Teen alag full codes |
| Permanent UUID ya unsupported punctuation | Naya manual reference accept nahin hoga |

Duplicate check available, sold aur hidden listings, isi browser ke local drafts aur recorded used references par hota hai. Purani existing listings ke original references aur UUIDs ko automatically rename nahin kiya jata.

**Recommended:** apne posters ke liye ek hi consistent format rakhein, misal `JEA-001`, `JEA-002`, `JEA-003`. Agar aap sirf number rakhna chahte hain to `001`, `002`, `003` bhi theek hain. Ek baar jo format choose karein wahi poster aur website dono par likhein.

## Delete hone ke baad reference

Is update ke baad recorded reference doosri property ko dobara nahin milega, chahe pehli listing delete ho. Sirf reference aur uski permanent property identity ka chhota record rehta hai; is record se deleted poster ya listing public site par wapas nahin aati.

Admin se purana content backup restore karne par bhi current used-reference reservations preserve rehti hain. Wohi original UUID wali property apne backup se restore ho sakti hai; nayi property doosri ki pehchan nahin le sakti.

**Had:** is update se pehle jo references delete ho chuke aur kisi current record mein nahin hain, unki history system khud nahin bana sakta. Pehle share kiye hue codes ko dobara kisi doosri property ke liye istemal na karein. Ledger existing current properties se shuru hota hai aur aage ke successful Apply/Publish ka record rakhta hai.

Local drafts browser-specific hain. Kisi doosre phone/browser ka unpublished draft pehle se online reserve nahin hota. Agar doosri tab se website publish ho chuki ho to existing Publish conflict check reload/review ka message deta hai.

## Public website par reference search

**Properties → Search & filters → Exact reference / مکمل حوالہ نمبر** mein poora code likhein, phir **Show properties** dabayein.

- `PUMP-001` se usi full reference wali property milti hai. `001` likhne se sirf `001` wali property milegi.
- `pump001` aur `PUMP-۰۰۱` jaisi equivalent spelling ko samajhta hai.
- Normal **Keyword or reference** field broad search hai; us mein reference ke saath city/keywords bhi de sakte hain.
- Exact reference ke saath baqi selected filters bhi apply hote hain. Result na aaye to **Clear filters** karke sirf full reference search karein.
- Sold property dekhne ke liye status **All** ya **Sold** ho aur admin ne sold listings visible rakhi hon.
- Hidden, deleted aur local draft properties public search mein nahin aati.
- Language change, property viewer close/back aur URL reload par reference filter rehta hai. **Clear filters** usay saaf karta hai.

Admin property list ke search box mein bhi reference likh sakte hain. Reference field ke saath **Copy reference** button hai. Browser clipboard ijazat na de to field select hogi aur manual Copy / Ctrl+C ka message aayega.

WhatsApp enquiry mein property ka yehi reference aur permanent property link aata hai. Site se share hone wale property links UUID par rehte hain, is liye display code ki formatting se link ki identity nahin badalti.

## Chhota release check

Deploy ke baad ek naya local draft khol kar apna reference likhein. Details poori karke Apply karein. Wohi reference doosre draft mein likhein: duplicate message aana chahiye. Pehli property Publish hone ke baad public exact-reference search aur WhatsApp link check karein. Sirf test karne ke liye property Publish karna zaroori nahin; Apply ki checking editor mein bhi ho sakti hai.

Technical verification aur test scope `MANUAL-REFERENCE-VERIFICATION.md` mein hain.
